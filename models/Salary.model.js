const mongoose = require("mongoose");

// One row per salary revision. Rows are never edited: a raise or correction
// adds a new row. The current salary is the latest row already in effect.
// All amounts are whole rupees per month.
const ComponentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ["EARNING", "DEDUCTION"], required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const SalarySchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
    effectiveFrom: { type: Date, required: true }, // UTC midnight of the calendar day
    components: { type: [ComponentSchema], required: true },

    // Totals, calculated by the service from components
    monthlyGross: { type: Number, required: true },
    totalDeductions: { type: Number, required: true },
    netPay: { type: Number, required: true },

    note: { type: String, trim: true, default: "" },
    createdBy: { type: String, required: true }, // ADMIN employeeId
  },
  { timestamps: true },
);

SalarySchema.index({ employee: 1, effectiveFrom: -1 }, { unique: true });

module.exports = mongoose.model("Salary", SalarySchema);
