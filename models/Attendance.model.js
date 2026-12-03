const mongoose = require("mongoose");

const PointSchema = new mongoose.Schema(
  {
    latitude: Number,
    longitude: Number,
    officeId: { type: mongoose.Schema.Types.ObjectId, ref: "OfficeLocation" },
    officeName: String,
    distanceFromOffice: Number, // metres
  },
  { _id: false },
);

const AttendanceSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },

    // UTC midnight of the calendar day in India
    date: {
      type: Date,
      required: true,
    },

    checkInTime: Date,
    checkOutTime: Date,

    status: {
      type: String,
      enum: ["PRESENT", "ABSENT"],
      default: "PRESENT",
    },

    workMode: {
      type: String,
      enum: ["WFO", "WFH"],
    },

    // Check-in location (WFO). Kept under this name for older records.
    location: PointSchema,
    checkOutLocation: PointSchema,

    // Timings in force that day, so changing them later doesn't change history
    timings: {
      startTime: String,
      endTime: String,
      graceMinutes: Number,
      minWorkMinutes: Number,
    },

    // Late check-in
    markedLate: { type: Boolean, default: false },
    lateByMinutes: { type: Number, default: 0 },
    delayReason: String,
    delayStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
    },
    approvedBy: String,
    approvedAt: Date,
    adminRemarks: String,

    // Checkout
    workingHours: Number, // minutes worked (name kept for older records)
    isEarlyCheckout: { type: Boolean, default: false },
    earlyByMinutes: { type: Number, default: 0 },
    earlyCheckoutReason: String,
    earlyCheckoutStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "NOT_APPLICABLE"],
      default: "NOT_APPLICABLE",
    },
    earlyCheckoutRemarks: String,
    earlyCheckoutApprovedBy: String,
    earlyCheckoutApprovedAt: Date,
    earlyCheckoutAdminRemarks: String, // older records
  },
  { timestamps: true },
);

// One record per employee per day
AttendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", AttendanceSchema);
