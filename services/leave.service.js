const Employee = require("../models/Employee.model");
const LeaveRequest = require("../models/LeaveRequest.model");
const LeaveBalance = require("../models/LeaveBalance.model");
const Holiday = require("../models/Holiday.model");
const AppError = require("../utils/AppError");
const withTransaction = require("../utils/transaction");
const {
  isDateKey,
  toDate: keyToDate,
  todayKey,
  addDays,
  daysBetween,
  isWeekOff,
  monthKey,
  monthsBetween,
  istKeyOf,
} = require("../utils/dates");
const {
  MONTHLY_LEAVE_ACCRUAL,
  MAX_LEAVE_BACKDATE_DAYS,
  MAX_LEAVE_SPAN_DAYS,
} = require("../config/policy");

const LEAVE_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"];

const balanceView = (b) => ({
  totalLeaves: b.totalLeaves,
  usedLeaves: b.usedLeaves,
  availableLeaves: b.availableLeaves,
  negativeLeaves: b.negativeLeaves,
  lastAccruedMonth: b.lastAccruedMonth,
  adjustments: b.adjustments || [],
});

const employeePopulate = {
  path: "employee",
  select: "employeeId email role",
  populate: { path: "details", select: "name" },
};

/* ───────────────────────── working days ───────────────────────── */

// Working days between two date keys (inclusive): skips week-offs and holidays.
const countWorkingDays = async (fromKey, toKey) => {
  const holidays = await Holiday.find({ date: { $gte: fromKey, $lte: toKey } })
    .select("date")
    .lean();
  const holidaySet = new Set(holidays.map((h) => h.date));

  let days = 0;
  for (let key = fromKey; key <= toKey; key = addDays(key, 1)) {
    if (!isWeekOff(key) && !holidaySet.has(key)) days += 1;
  }
  return days;
};
exports.countWorkingDays = countWorkingDays;

/* ───────────────────────── balance & accrual ───────────────────────── */

const syncNegative = async (balance) => {
  const negative = Math.max(0, -balance.availableLeaves);
  if (balance.negativeLeaves !== negative) {
    await LeaveBalance.updateOne({ _id: balance._id }, { $set: { negativeLeaves: negative } });
    balance.negativeLeaves = negative;
  }
  return balance;
};

// Adds the monthly leaves for every month not yet credited, catching up on
// missed months. Safe to call any number of times, including concurrently.
const accrue = async (employeeObjectId) => {
  const currentMonth = monthKey(todayKey());
  let balance = await LeaveBalance.findOne({ employee: employeeObjectId }).lean();

  if (!balance) {
    const employee = await Employee.findById(employeeObjectId).select("joiningDate createdAt").lean();
    if (!employee) throw new AppError(404, "Employee not found");

    // Credit every month from the joining month up to this month
    const startMonth = monthKey(istKeyOf(employee.joiningDate || employee.createdAt));
    const months = Math.max(0, monthsBetween(startMonth, currentMonth) + 1);
    const credit = months * MONTHLY_LEAVE_ACCRUAL;

    try {
      const created = await LeaveBalance.create({
        employee: employeeObjectId,
        totalLeaves: credit,
        availableLeaves: credit,
        lastAccruedMonth: currentMonth,
      });
      return created.toObject();
    } catch (err) {
      if (err.code !== 11000) throw err; // another request created it first
      balance = await LeaveBalance.findOne({ employee: employeeObjectId }).lean();
    }
  }

  const last = balance.lastAccruedMonth;
  if (!last) {
    await LeaveBalance.updateOne({ _id: balance._id }, { $set: { lastAccruedMonth: currentMonth } });
    return syncNegative({ ...balance, lastAccruedMonth: currentMonth });
  }
  if (last >= currentMonth) return syncNegative(balance);

  const credit = monthsBetween(last, currentMonth) * MONTHLY_LEAVE_ACCRUAL;
  // The lastAccruedMonth condition makes a second concurrent call a no-op
  const updated = await LeaveBalance.findOneAndUpdate(
    { _id: balance._id, lastAccruedMonth: last },
    {
      $inc: { totalLeaves: credit, availableLeaves: credit },
      $set: { lastAccruedMonth: currentMonth },
    },
    { returnDocument: "after" },
  ).lean();

  return syncNegative(updated || (await LeaveBalance.findById(balance._id).lean()));
};
exports.accrue = accrue;

exports.getBalance = async (employeeObjectId) => balanceView(await accrue(employeeObjectId));

/* ───────────────────────── employee actions ───────────────────────── */

exports.requestLeave = async (employeeObjectId, { fromDate, toDate, reason, isHalfDay }) => {
  if (!isDateKey(fromDate) || !isDateKey(toDate)) throw new AppError(400, "Invalid date");
  if (fromDate > toDate) throw new AppError(400, "From date must be on or before to date");
  if (isHalfDay && fromDate !== toDate) {
    throw new AppError(400, "A half-day leave must be for a single date");
  }
  if (daysBetween(fromDate, todayKey()) > MAX_LEAVE_BACKDATE_DAYS) {
    throw new AppError(400, `Leave cannot start more than ${MAX_LEAVE_BACKDATE_DAYS} days in the past`);
  }
  if (daysBetween(fromDate, toDate) + 1 > MAX_LEAVE_SPAN_DAYS) {
    throw new AppError(400, `A single leave request cannot be longer than ${MAX_LEAVE_SPAN_DAYS} days`);
  }

  const employee = await Employee.findById(employeeObjectId).select("joiningDate").lean();
  if (!employee) throw new AppError(404, "Employee not found");
  if (employee.joiningDate && fromDate < istKeyOf(employee.joiningDate)) {
    throw new AppError(400, "Leave cannot start before your joining date");
  }

  const workingDays = await countWorkingDays(fromDate, toDate);
  if (workingDays === 0) {
    throw new AppError(400, "The selected dates are all week-offs or holidays");
  }

  const overlapping = await LeaveRequest.exists({
    employee: employeeObjectId,
    status: { $in: ["PENDING", "APPROVED"] },
    fromDate: { $lte: keyToDate(toDate) },
    toDate: { $gte: keyToDate(fromDate) },
  });
  if (overlapping) {
    throw new AppError(409, "You already have a pending or approved leave on these dates");
  }

  await accrue(employeeObjectId);

  return LeaveRequest.create({
    employee: employeeObjectId,
    fromDate: keyToDate(fromDate),
    toDate: keyToDate(toDate),
    isHalfDay: Boolean(isHalfDay),
    totalDays: isHalfDay ? 0.5 : workingDays,
    reason,
  });
};

exports.getMyLeaves = (employeeObjectId) =>
  LeaveRequest.find({ employee: employeeObjectId }).sort({ createdAt: -1 }).lean();

// Pending leave: withdrawn immediately. Approved leave: admin must approve.
exports.cancelByEmployee = async (leaveId, actor) => {
  const leave = await LeaveRequest.findById(leaveId);
  if (!leave || String(leave.employee) !== actor.id) throw new AppError(404, "Leave not found");

  if (leave.status === "PENDING") {
    const withdrawn = await LeaveRequest.findOneAndUpdate(
      { _id: leaveId, status: "PENDING" },
      { $set: { status: "CANCELLED", cancelledAt: new Date(), cancelledBy: actor.employeeId } },
      { returnDocument: "after" },
    );
    if (!withdrawn) throw new AppError(409, "This leave was just processed. Refresh and try again.");
    return { leave: withdrawn, message: "Leave request withdrawn" };
  }

  if (leave.status !== "APPROVED") {
    throw new AppError(400, "Only pending or approved leaves can be cancelled");
  }
  if (leave.cancellationStatus === "REQUESTED") {
    throw new AppError(400, "Cancellation already requested");
  }

  leave.cancellationStatus = "REQUESTED";
  leave.cancellationRemarks = "";
  await leave.save();
  return { leave, message: "Cancellation requested. Waiting for admin approval." };
};

/* ───────────────────────── admin actions ───────────────────────── */

exports.listAll = async ({ status, cancellation } = {}) => {
  const filter = {};
  if (LEAVE_STATUSES.includes(status)) filter.status = status;
  if (cancellation === "REQUESTED") filter.cancellationStatus = "REQUESTED";

  const leaves = await LeaveRequest.find(filter)
    .populate(employeePopulate)
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

  // Current balance per employee, so the admin sees the paid/unpaid split
  const employeeIds = [...new Set(leaves.filter((l) => l.employee).map((l) => String(l.employee._id)))];
  const balances = await Promise.all(employeeIds.map((id) => accrue(id)));
  const availableById = new Map(employeeIds.map((id, i) => [id, balances[i].availableLeaves]));

  return leaves.map((l) => ({
    ...l,
    employeeName: l.employee?.details?.name || null,
    availableLeaves: l.employee ? availableById.get(String(l.employee._id)) : null,
  }));
};

exports.decide = async (leaveId, { status, remarks }, actor) => {
  const existing = await LeaveRequest.findById(leaveId).select("employee status").lean();
  if (!existing) throw new AppError(404, "Leave not found");
  if (existing.status !== "PENDING") throw new AppError(400, "Leave already processed");

  if (status === "APPROVED") await accrue(existing.employee);

  return withTransaction(async (session) => {
    const leave = await LeaveRequest.findOne({ _id: leaveId, status: "PENDING" }).session(session);
    if (!leave) throw new AppError(409, "Leave already processed");

    if (status === "APPROVED") {
      const balance = await LeaveBalance.findOne({ employee: leave.employee }).session(session);
      if (!balance) throw new AppError(404, "Leave balance not found");

      // Paid from the balance as far as it goes; the rest is unpaid (LOP)
      const paid = Math.min(leave.totalDays, Math.max(0, balance.availableLeaves));
      const unpaid = leave.totalDays - paid;

      balance.usedLeaves += paid;
      balance.availableLeaves -= paid;
      balance.negativeLeaves = Math.max(0, -balance.availableLeaves);
      await balance.save({ session });

      leave.paidDays = paid;
      leave.unpaidDays = unpaid;
    }

    leave.status = status;
    leave.adminRemarks = remarks || "";
    leave.actionBy = actor.employeeId;
    leave.actionAt = new Date();
    await leave.save({ session });
    return leave.toObject();
  });
};

exports.decideCancellation = async (leaveId, { status, remarks }, actor) =>
  withTransaction(async (session) => {
    const leave = await LeaveRequest.findOne({
      _id: leaveId,
      status: "APPROVED",
      cancellationStatus: "REQUESTED",
    }).session(session);
    if (!leave) throw new AppError(400, "No pending cancellation request for this leave");

    leave.cancellationRemarks = remarks || "";

    if (status === "REJECTED") {
      leave.cancellationStatus = "REJECTED";
      await leave.save({ session });
      return leave.toObject();
    }

    const balance = await LeaveBalance.findOne({ employee: leave.employee }).session(session);
    if (!balance) throw new AppError(404, "Leave balance not found");

    // Leaves approved before the paid/unpaid split deducted the full totalDays
    const refund = leave.paidDays ?? leave.totalDays;
    balance.usedLeaves = Math.max(0, balance.usedLeaves - refund);
    balance.availableLeaves += refund;
    balance.negativeLeaves = Math.max(0, -balance.availableLeaves);
    await balance.save({ session });

    leave.status = "CANCELLED";
    leave.cancellationStatus = "APPROVED";
    leave.cancelledAt = new Date();
    leave.cancelledBy = actor.employeeId;
    await leave.save({ session });
    return leave.toObject();
  });

exports.listBalances = async () => {
  const employees = await Employee.find({ role: { $ne: "ADMIN" }, isActive: true })
    .select("employeeId email joiningDate")
    .populate("details", "name")
    .sort({ employeeId: 1 })
    .lean();

  const balances = await Promise.all(employees.map((e) => accrue(e._id)));

  return employees.map((e, i) => ({
    employee: {
      _id: e._id,
      employeeId: e.employeeId,
      email: e.email,
      name: e.details?.name || null,
      joiningDate: e.joiningDate || null,
    },
    ...balanceView(balances[i]),
  }));
};

exports.adjustBalance = async (employeeId, { delta, reason }, actor) => {
  const employee = await Employee.findOne({ employeeId }).select("_id").lean();
  if (!employee) throw new AppError(404, "Employee not found");

  const current = await accrue(employee._id);
  if (current.availableLeaves + delta < 0) {
    throw new AppError(400, `Only ${current.availableLeaves} leaves are available to deduct`);
  }

  const updated = await LeaveBalance.findOneAndUpdate(
    { employee: employee._id },
    {
      $inc: { totalLeaves: delta, availableLeaves: delta },
      $push: { adjustments: { delta, reason, by: actor.employeeId, at: new Date() } },
    },
    { returnDocument: "after" },
  ).lean();

  return balanceView(await syncNegative(updated));
};
