const mongoose = require("mongoose");

const HolidaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true }, // "YYYY-MM-DD"
    name: { type: String, required: true, trim: true },
    createdBy: { type: String }, // ADMIN employeeId
  },
  { timestamps: true },
);

module.exports = mongoose.model("Holiday", HolidaySchema);
