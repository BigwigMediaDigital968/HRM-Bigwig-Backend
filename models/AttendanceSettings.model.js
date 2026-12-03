const mongoose = require("mongoose");

// Office timings. There is a single document (key "default").
const AttendanceSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    startTime: { type: String, required: true }, // "HH:mm" IST
    endTime: { type: String, required: true }, // "HH:mm" IST
    graceMinutes: { type: Number, required: true, min: 0 },
    minWorkMinutes: { type: Number, required: true, min: 1 },
    updatedBy: String,
  },
  { timestamps: true },
);

module.exports = mongoose.model("AttendanceSettings", AttendanceSettingsSchema);
