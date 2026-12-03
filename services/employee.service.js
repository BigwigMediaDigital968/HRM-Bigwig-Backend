const Employee = require("../models/Employee.model");
const EmployeeDetails = require("../models/EmployeeDetails.model");
const LeaveRequest = require("../models/LeaveRequest.model");
const AppError = require("../utils/AppError");
const generateEmployeeId = require("../utils/generateEmployeeId");
const generatePassword = require("../utils/generatePassword");
const { isDateKey, toDate } = require("../utils/dates");
const leaveService = require("./leave.service");

const managerPopulate = {
  path: "reportingManager",
  select: "employeeId email",
  populate: { path: "details", select: "name" },
};

const findByEmployeeId = async (employeeId) => {
  const employee = await Employee.findOne({ employeeId });
  if (!employee) throw new AppError(404, "Employee not found");
  return employee;
};

const checkJoiningDate = (key) => {
  if (!isDateKey(key)) throw new AppError(400, "Invalid joining date");
  return toDate(key);
};

const checkManager = async (managerId, employeeObjectId) => {
  if (!managerId) return null;
  if (employeeObjectId && String(managerId) === String(employeeObjectId)) {
    throw new AppError(400, "An employee cannot report to themselves");
  }
  const exists = await Employee.exists({ _id: managerId });
  if (!exists) throw new AppError(400, "Reporting manager not found");
  return managerId;
};

exports.create = async (body) => {
  if (await Employee.exists({ email: body.email })) {
    throw new AppError(400, "Employee already exists");
  }

  const reportingManager = await checkManager(body.reportingManager);
  const employeeId = await generateEmployeeId();
  const temporaryPassword = generatePassword();

  const employee = await Employee.create({
    employeeId,
    email: body.email,
    password: temporaryPassword, // stored as plain text for now (hashing disabled)
    role: body.role,
    designation: body.designation || null,
    department: body.department || null,
    reportingManager,
    joiningDate: checkJoiningDate(body.joiningDate),
    employmentType: body.employmentType,
  });

  return {
    employeeId: employee.employeeId,
    email: employee.email,
    role: employee.role,
    designation: employee.designation,
    department: employee.department,
    reportingManager: employee.reportingManager,
    joiningDate: employee.joiningDate,
    employmentType: employee.employmentType,
    password: temporaryPassword,
    temporaryPassword, // shown to the admin so they can share it
  };
};

exports.list = async () => {
  const employees = await Employee.find().select('+password')
    .populate("designation")
    .populate("department")
    .populate("reportingManager", "employeeId email")
    .lean();

  const details = await EmployeeDetails.find({
    employee: { $in: employees.map((e) => e._id) },
  }).lean();
  const detailsById = new Map(details.map((d) => [String(d.employee), d]));

  return employees.map((emp) => ({
    ...emp,
    employeeDetails: detailsById.get(String(emp._id)) || null,
  }));
};

exports.getByEmployeeId = async (employeeId) => {
  const employee = await Employee.findOne({ employeeId })
    .select("+password")
    .populate("details")
    .populate("designation")
    .populate("department")
    .populate(managerPopulate)
    .lean({ virtuals: true });
  if (!employee) throw new AppError(404, "Employee not found");

  const [leaveBalance, leaves] = await Promise.all([
    leaveService.getBalance(employee._id),
    LeaveRequest.find({ employee: employee._id }).sort({ createdAt: -1 }).lean(),
  ]);

  return { ...employee, leaveBalance, leaves };
};

exports.verify = async (employeeId, { status, remarks }, actor) => {
  const employee = await findByEmployeeId(employeeId);
  employee.verificationStatus = status;
  employee.verificationRemarks = remarks || "";
  employee.verifiedBy = actor.employeeId;
  employee.verifiedAt = new Date();
  await employee.save();

  return {
    employeeId: employee.employeeId,
    verificationStatus: employee.verificationStatus,
    verificationRemarks: employee.verificationRemarks,
  };
};

exports.toggleActive = async (employeeId, actor) => {
  const employee = await findByEmployeeId(employeeId);
  if (employee.role === "ADMIN") throw new AppError(403, "Admin account cannot be modified");
  if (employee.employeeId === actor.employeeId) {
    throw new AppError(400, "You cannot deactivate your own account");
  }

  employee.isActive = !employee.isActive;
  employee.updatedBy = actor.employeeId;
  if (!employee.isActive) {
    employee.deactivatedAt = new Date();
    employee.deactivatedBy = actor.employeeId;
  }
  await employee.save();

  return { employeeId: employee.employeeId, isActive: employee.isActive };
};

exports.updateAssignment = async (employeeId, body, actor) => {
  const employee = await findByEmployeeId(employeeId);

  if (body.role !== undefined) {
    if (employee.employeeId === actor.employeeId && body.role !== "ADMIN") {
      throw new AppError(400, "You cannot remove your own admin role");
    }
    employee.role = body.role;
  }
  if (body.designation !== undefined) employee.designation = body.designation || null;
  if (body.department !== undefined) employee.department = body.department || null;
  if (body.reportingManager !== undefined) {
    employee.reportingManager = await checkManager(body.reportingManager, employee._id);
  }
  if (body.joiningDate !== undefined) employee.joiningDate = checkJoiningDate(body.joiningDate);
  if (body.employmentType !== undefined) employee.employmentType = body.employmentType;

  employee.updatedBy = actor.employeeId;
  await employee.save();

  const data = employee.toObject();
  delete data.password;
  return data;
};
