const mongoose = require("mongoose");

const LeaveRequestSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    fromDate: {
      type: Date,
      required: true,
    },
    toDate: {
      type: Date,
      required: true,
    },
    isHalfDay: { type: Boolean, default: false },
    // Working days only (week-offs and holidays excluded). 0.5 for a half day.
    totalDays: {
      type: Number,
      required: true,
    },
    // Set when approved: paid days come from the balance, the rest is unpaid.
    // Missing on leaves approved before this split existed.
    paidDays: { type: Number },
    unpaidDays: { type: Number },
    reason: {
      type: String,
      required: true,
    },
    cancellationStatus: {
      type: String,
      enum: ["NONE", "REQUESTED", "APPROVED", "REJECTED"],
      default: "NONE",
    },
    cancellationRemarks: String,
    cancelledAt: Date,
    cancelledBy: String,
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "CANCELLED"],
      default: "PENDING",
    },
    adminRemarks: String,
    actionBy: String,
    actionAt: Date,
  },
  { timestamps: true },
);

LeaveRequestSchema.index({ employee: 1, status: 1, fromDate: 1, toDate: 1 });

module.exports = mongoose.model("LeaveRequest", LeaveRequestSchema);
