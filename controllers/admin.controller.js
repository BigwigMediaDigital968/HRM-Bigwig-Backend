const employeeService = require("../services/employee.service");

exports.createEmployee = async (req, res) => {
  const data = await employeeService.create(req.body);
  res.status(201).json({ success: true, data });
};

exports.getAllEmployees = async (req, res) => {
  const data = await employeeService.list();
  res.status(200).json({ success: true, count: data.length, data });
};

exports.getEmployeeById = async (req, res) => {
  const data = await employeeService.getByEmployeeId(req.params.employeeId);
  res.status(200).json({ success: true, data });
};

exports.verifyOrRejectEmployee = async (req, res) => {
  const data = await employeeService.verify(req.params.employeeId, req.body, req.user);
  res.status(200).json({
    success: true,
    message: `Employee ${data.verificationStatus.toLowerCase()} successfully`,
    data,
  });
};

exports.toggleEmployeeStatus = async (req, res) => {
  const data = await employeeService.toggleActive(req.params.employeeId, req.user);
  res.status(200).json({
    success: true,
    message: `Employee ${data.isActive ? "activated" : "deactivated"} successfully`,
    data,
  });
};

exports.updateEmployeeAssignment = async (req, res) => {
  const data = await employeeService.updateAssignment(req.params.employeeId, req.body, req.user);
  res.status(200).json({ success: true, message: "Employee updated successfully", data });
};
