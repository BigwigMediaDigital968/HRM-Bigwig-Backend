const mongoose = require("mongoose");

const AdjustmentSchema = new mongoose.Schema(
  {
    delta: { type: Number, required: true },
    reason: { type: String, required: true },
    by: { type: String, required: true }, // ADMIN employeeId
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const LeaveBalanceSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      unique: true,
    },
    totalLeaves: {
      type: Number,
      default: 0,
    },
    usedLeaves: {
      type: Number,
      default: 0,
    },
    availableLeaves: {
      type: Number,
      default: 0,
    },
    // Kept for older records where approvals pushed the balance below zero.
    negativeLeaves: {
      type: Number,
      default: 0,
    },
    lastAccruedMonth: {
      type: String, // "2026-02"
    },
    adjustments: { type: [AdjustmentSchema], default: [] },
  },
  { timestamps: true },
);

module.exports = mongoose.model("LeaveBalance", LeaveBalanceSchema);
