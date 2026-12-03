const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { EMPLOYMENT_TYPES } = require("../config/policy");

const BCRYPT_ROUNDS = 12;
const isBcryptHash = (value) => typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);

const EmployeeSchema = new mongoose.Schema(
  {
    employeeId: { type: String, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Never returned by queries unless asked for with .select("+password")
    password: { type: String, required: true, select: false },

    role: {
      type: String,
      enum: ["EMPLOYEE", "HR", "MANAGER", "ADMIN"],
      default: "EMPLOYEE",
    },

    verificationStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
    },

    isActive: { type: Boolean, default: true },

    deactivatedAt: {
      type: Date,
    },

    deactivatedBy: {
      type: String, // ADMIN employeeId
    },

    verificationRemarks: {
      type: String,
      default: "",
    },
    verifiedBy: {
      type: String, // ADMIN employeeId
    },
    verifiedAt: {
      type: Date,
    },
    designation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Designation",
    },
    reportingManager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
    },

    // Payroll basics
    joiningDate: { type: Date }, // UTC midnight of the calendar day
    employmentType: {
      type: String,
      enum: EMPLOYMENT_TYPES,
      default: "FULL_TIME",
    },

    updatedBy: { type: String }, // ADMIN employeeId
  },
  { timestamps: true },
);

// TEMPORARY: passwords are stored as plain text so the admin can view and share them.
// TODO: re-enable hashing (the commented code below) and stop exposing passwords.
// Requires the document to be loaded with .select("+password").
EmployeeSchema.methods.checkPassword = async function (candidate) {
  if (!this.password || typeof candidate !== "string") return false;
  // Accounts created while hashing was on still hold a bcrypt hash.
  if (isBcryptHash(this.password)) return bcrypt.compare(candidate, this.password);
  return candidate === this.password;
};

// Hash the password whenever it is set or changed.
// EmployeeSchema.pre("save", async function () {
//   if (!this.isModified("password") || isBcryptHash(this.password)) return;
//   this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
// });

// // Requires the document to be loaded with .select("+password").
// // Accounts created before hashing still hold plain text: those are matched
// // once and re-hashed by the login service.
// EmployeeSchema.methods.checkPassword = async function (candidate) {
//   if (!this.password || typeof candidate !== "string") return false;
//   if (isBcryptHash(this.password)) return bcrypt.compare(candidate, this.password);
//   return candidate === this.password;
// };

// EmployeeSchema.methods.hasLegacyPassword = function () {
//   return !isBcryptHash(this.password);
// };

EmployeeSchema.virtual("details", {
  ref: "EmployeeDetails",
  localField: "_id",
  foreignField: "employee",
  justOne: true,
});

module.exports = mongoose.model("Employee", EmployeeSchema);
