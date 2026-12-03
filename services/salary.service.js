const Employee = require("../models/Employee.model");
const Salary = require("../models/Salary.model");
const AppError = require("../utils/AppError");
const { isDateKey, toDate, todayKey, istKeyOf } = require("../utils/dates");

const findEmployee = async (employeeId) => {
  const employee = await Employee.findOne({ employeeId })
    .select("employeeId email role isActive joiningDate employmentType department designation")
    .populate("details", "name")
    .populate("department", "name")
    .populate("designation", "title")
    .lean();
  if (!employee) throw new AppError(404, "Employee not found");
  return employee;
};

const employeeView = (e) => ({
  _id: e._id,
  employeeId: e.employeeId,
  email: e.email,
  name: e.details?.name || null,
  isActive: e.isActive,
  joiningDate: e.joiningDate || null,
  employmentType: e.employmentType,
  department: e.department?.name || null,
  designation: e.designation?.title || null,
});

// Revisions sorted newest first -> { current, upcoming }
const splitByToday = (revisions) => {
  const today = toDate(todayKey());
  const current = revisions.find((r) => r.effectiveFrom <= today) || null;
  const future = revisions.filter((r) => r.effectiveFrom > today);
  const upcoming = future.length ? future[future.length - 1] : null; // nearest future one
  return { current, upcoming };
};

const calculateTotals = (components) => {
  const sum = (type) =>
    components.filter((c) => c.type === type).reduce((total, c) => total + c.amount, 0);
  const monthlyGross = sum("EARNING");
  const totalDeductions = sum("DEDUCTION");
  return { monthlyGross, totalDeductions, netPay: monthlyGross - totalDeductions };
};

exports.listCurrent = async () => {
  const employees = await Employee.find({ role: { $ne: "ADMIN" } })
    .select("employeeId email isActive joiningDate employmentType department designation")
    .populate("details", "name")
    .populate("department", "name")
    .populate("designation", "title")
    .sort({ employeeId: 1 })
    .lean();

  const revisions = await Salary.find({ employee: { $in: employees.map((e) => e._id) } })
    .sort({ effectiveFrom: -1 })
    .lean();

  const byEmployee = new Map();
  for (const r of revisions) {
    const key = String(r.employee);
    if (!byEmployee.has(key)) byEmployee.set(key, []);
    byEmployee.get(key).push(r);
  }

  return employees.map((e) => ({
    employee: employeeView(e),
    ...splitByToday(byEmployee.get(String(e._id)) || []),
  }));
};

exports.getHistory = async (employeeId) => {
  const employee = await findEmployee(employeeId);
  const history = await Salary.find({ employee: employee._id }).sort({ effectiveFrom: -1 }).lean();
  return { employee: employeeView(employee), ...splitByToday(history), history };
};

exports.addRevision = async (employeeId, { effectiveFrom, components, note }, actor) => {
  const employee = await findEmployee(employeeId);
  if (employee.role === "ADMIN") throw new AppError(400, "Salary cannot be set for the admin account");

  if (!isDateKey(effectiveFrom)) throw new AppError(400, "Invalid effective date");
  if (employee.joiningDate && effectiveFrom < istKeyOf(employee.joiningDate)) {
    throw new AppError(400, "Effective date cannot be before the joining date");
  }

  const names = new Set();
  for (const c of components) {
    const key = c.name.toLowerCase();
    if (names.has(key)) throw new AppError(400, `Component "${c.name}" is listed twice`);
    names.add(key);
  }
  if (!components.some((c) => c.type === "EARNING" && c.amount > 0)) {
    throw new AppError(400, "Add at least one earning with an amount above 0");
  }

  const totals = calculateTotals(components);
  if (totals.netPay < 0) throw new AppError(400, "Deductions cannot be more than gross pay");

  const effectiveDate = toDate(effectiveFrom);
  if (await Salary.exists({ employee: employee._id, effectiveFrom: effectiveDate })) {
    throw new AppError(
      409,
      "A revision already exists for this date. Delete it first or pick another date.",
    );
  }

  return Salary.create({
    employee: employee._id,
    effectiveFrom: effectiveDate,
    components,
    ...totals,
    note: note || "",
    createdBy: actor.employeeId,
  });
};

// Only the newest revision can be removed (to fix a mistake). Older ones are history.
exports.deleteLatestRevision = async (employeeId, salaryId) => {
  const employee = await findEmployee(employeeId);
  const latest = await Salary.findOne({ employee: employee._id }).sort({ effectiveFrom: -1 }).lean();
  if (!latest || String(latest._id) !== String(salaryId)) {
    throw new AppError(400, "Only the latest salary revision can be deleted");
  }
  await Salary.deleteOne({ _id: latest._id });
};
