const Employee = require("../models/Employee.model");
const AppError = require("../utils/AppError");
const { generateToken } = require("../utils/jwt");

const MIN_PASSWORD_LENGTH = 8;

exports.login = async (loginId, password) => {
  const id = loginId.trim();
  const employee = await Employee.findOne({
    $or: [{ employeeId: id }, { email: id.toLowerCase() }],
  }).select("+password");

  const ok = employee && employee.isActive && (await employee.checkPassword(password));
  if (!ok) throw new AppError(401, "Invalid credentials");

  const token = generateToken({
    id: employee._id,
    role: employee.role,
    employeeId: employee.employeeId,
  });

  return {
    token,
    employee: {
      employeeId: employee.employeeId,
      email: employee.email,
      role: employee.role,
      verificationStatus: employee.verificationStatus,
      isActive: employee.isActive,
    },
  };
};

exports.setPassword = async (employeeId, password, actor) => {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
  }

  const employee = await Employee.findOne({ employeeId });
  if (!employee) throw new AppError(404, "Employee not found");

  employee.password = password; // hashed by the model on save
  employee.markModified("password");
  employee.updatedBy = actor.employeeId;
  await employee.save();
};
