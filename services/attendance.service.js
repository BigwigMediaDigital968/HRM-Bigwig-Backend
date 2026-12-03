const Attendance = require("../models/Attendance.model");
const AttendanceSettings = require("../models/AttendanceSettings.model");
const OfficeLocation = require("../models/OfficeLocation.model");
const AppError = require("../utils/AppError");
const { getDistanceInMeters } = require("../utils/calcDistance");
const {
  todayKey,
  toDate,
  isWeekOff,
  timeToMinutes,
  minutesToTime,
  istMinutesOf,
} = require("../utils/dates");
const { DEFAULT_ATTENDANCE_TIMINGS } = require("../config/policy");

/* ───────────────────────── timings ───────────────────────── */

const timingsView = (s) => ({
  startTime: s.startTime,
  endTime: s.endTime,
  graceMinutes: s.graceMinutes,
  minWorkMinutes: s.minWorkMinutes,
  // Check-in after this time is late
  lateAfter: minutesToTime(timeToMinutes(s.startTime) + s.graceMinutes),
  updatedBy: s.updatedBy || null,
  updatedAt: s.updatedAt || null,
});

const getTimings = async () => {
  const saved = await AttendanceSettings.findOne({ key: "default" }).lean();
  return timingsView(saved || DEFAULT_ATTENDANCE_TIMINGS);
};
exports.getTimings = getTimings;

exports.updateTimings = async ({ startTime, endTime, graceMinutes, minWorkMinutes }, actor) => {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (end <= start) throw new AppError(400, "Office end time must be after the start time");
  if (graceMinutes >= end - start) throw new AppError(400, "Buffer must be shorter than the office day");

  const saved = await AttendanceSettings.findOneAndUpdate(
    { key: "default" },
    { $set: { startTime, endTime, graceMinutes, minWorkMinutes, updatedBy: actor.employeeId } },
    { upsert: true, returnDocument: "after", runValidators: true },
  ).lean();
  return timingsView(saved);
};

/* ───────────────────────── helpers ───────────────────────── */

const formatMinutes = (mins) => `${Math.floor(mins / 60)}h ${mins % 60}m`;

const toCoordinate = (value) => {
  const n = Number(value);
  return value === undefined || value === null || value === "" || !Number.isFinite(n) ? null : n;
};

// Nearest active office the point is inside, or an error
const matchOffice = async (latitude, longitude, action) => {
  const lat = toCoordinate(latitude);
  const lng = toCoordinate(longitude);
  if (lat === null || lng === null) {
    throw new AppError(400, `Location is required for ${action} when working from office`);
  }

  const offices = await OfficeLocation.find({ isActive: { $ne: false } }).lean();
  if (!offices.length) throw new AppError(400, "No office locations configured");

  let best = null;
  for (const office of offices) {
    const distance = getDistanceInMeters(lat, lng, Number(office.latitude), Number(office.longitude));
    if (distance <= (office.radiusInMeters ?? 100) && (!best || distance < best.distance)) {
      best = { office, distance };
    }
  }
  if (!best) {
    throw new AppError(403, `You are outside the office location radius. ${action[0].toUpperCase()}${action.slice(1)} not allowed.`);
  }

  return {
    latitude: lat,
    longitude: lng,
    officeId: best.office._id,
    officeName: best.office.name,
    distanceFromOffice: Math.round(best.distance),
  };
};

/* ───────────────────────── employee ───────────────────────── */

// Everything the check-in card needs: today's date, timings and record
exports.getToday = async (employeeObjectId) => {
  const date = todayKey();
  const [timings, record] = await Promise.all([
    getTimings(),
    Attendance.findOne({ employee: employeeObjectId, date: toDate(date) }).lean(),
  ]);
  return {
    date,
    isWorkingDay: !isWeekOff(date),
    serverTime: new Date(),
    timings,
    record,
  };
};

exports.checkIn = async (employeeObjectId, { workMode, latitude, longitude, delayReason }) => {
  const date = todayKey();
  if (isWeekOff(date)) throw new AppError(400, "Today is not a working day");

  if (await Attendance.exists({ employee: employeeObjectId, date: toDate(date) })) {
    throw new AppError(409, "You have already checked in today");
  }

  const location = workMode === "WFO" ? await matchOffice(latitude, longitude, "check-in") : undefined;

  const timings = await getTimings();
  const now = new Date();
  const nowMinutes = istMinutesOf(now);
  const startMinutes = timeToMinutes(timings.startTime);
  const late = nowMinutes > startMinutes + timings.graceMinutes;
  const reason = (delayReason || "").trim();

  if (late && !reason) {
    throw new AppError(400, `You are checking in after ${timings.lateAfter}. Please give a reason.`);
  }

  try {
    return await Attendance.create({
      employee: employeeObjectId,
      date: toDate(date),
      checkInTime: now,
      status: "PRESENT",
      workMode,
      location,
      timings: {
        startTime: timings.startTime,
        endTime: timings.endTime,
        graceMinutes: timings.graceMinutes,
        minWorkMinutes: timings.minWorkMinutes,
      },
      markedLate: late,
      lateByMinutes: late ? nowMinutes - startMinutes : 0,
      delayReason: late ? reason : "",
      delayStatus: late ? "PENDING" : "APPROVED",
    });
  } catch (err) {
    if (err.code === 11000) throw new AppError(409, "You have already checked in today");
    throw err;
  }
};

exports.checkOut = async (employeeObjectId, { latitude, longitude, earlyCheckoutReason }) => {
  const date = toDate(todayKey());
  const record = await Attendance.findOne({ employee: employeeObjectId, date }).lean();
  if (!record) throw new AppError(404, "No check-in found for today");
  if (record.checkOutTime) throw new AppError(400, "Already checked out");

  const checkOutLocation =
    record.workMode === "WFO" ? await matchOffice(latitude, longitude, "checkout") : undefined;

  const now = new Date();
  const workedMinutes = Math.max(0, Math.round((now - new Date(record.checkInTime)) / 60000));
  const minWorkMinutes = record.timings?.minWorkMinutes ?? (await getTimings()).minWorkMinutes;
  const early = workedMinutes < minWorkMinutes;
  const reason = (earlyCheckoutReason || "").trim();

  if (early && !reason) {
    const err = new AppError(
      400,
      `Reason is required for early checkout (less than ${formatMinutes(minWorkMinutes)} worked)`,
    );
    err.details = { isEarlyCheckout: true, workingMinutes: workedMinutes, requiredMinutes: minWorkMinutes };
    throw err;
  }

  // checkOutTime: null in the filter stops a double checkout from two tabs
  const updated = await Attendance.findOneAndUpdate(
    { _id: record._id, checkOutTime: null },
    {
      $set: {
        checkOutTime: now,
        checkOutLocation,
        workingHours: workedMinutes,
        isEarlyCheckout: early,
        earlyByMinutes: early ? minWorkMinutes - workedMinutes : 0,
        earlyCheckoutReason: early ? reason : "",
        earlyCheckoutStatus: early ? "PENDING" : "NOT_APPLICABLE",
      },
    },
    { returnDocument: "after" },
  ).lean();
  if (!updated) throw new AppError(409, "Already checked out");

  return {
    record: updated,
    isEarlyCheckout: early,
    workingHours: { minutes: workedMinutes, formatted: formatMinutes(workedMinutes) },
    requiredHours: formatMinutes(minWorkMinutes),
  };
};

/* ───────────────────────── admin ───────────────────────── */

exports.decideDelay = async (attendanceId, { status, remarks }, actor) => {
  const updated = await Attendance.findOneAndUpdate(
    { _id: attendanceId, markedLate: true, delayStatus: "PENDING" },
    {
      $set: {
        delayStatus: status,
        adminRemarks: remarks || "",
        approvedBy: actor.employeeId,
        approvedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  ).lean();
  if (updated) return updated;

  const exists = await Attendance.findById(attendanceId).select("markedLate").lean();
  if (!exists) throw new AppError(404, "Attendance not found");
  if (!exists.markedLate) throw new AppError(400, "This attendance is not marked late");
  throw new AppError(400, "This late check-in has already been reviewed");
};

exports.decideEarlyCheckout = async (attendanceId, { status, adminRemarks }, actor) => {
  const updated = await Attendance.findOneAndUpdate(
    { _id: attendanceId, isEarlyCheckout: true, earlyCheckoutStatus: "PENDING" },
    {
      $set: {
        earlyCheckoutStatus: status,
        earlyCheckoutRemarks: adminRemarks || "",
        earlyCheckoutApprovedBy: actor.employeeId,
        earlyCheckoutApprovedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  ).lean();
  if (updated) return updated;

  const exists = await Attendance.findById(attendanceId).select("isEarlyCheckout").lean();
  if (!exists) throw new AppError(404, "Attendance not found");
  if (!exists.isEarlyCheckout) {
    throw new AppError(400, "This attendance does not have an early checkout request");
  }
  throw new AppError(400, "This early checkout has already been reviewed");
};
