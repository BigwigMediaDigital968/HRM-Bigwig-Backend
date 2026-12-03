const authService = require("../services/auth.service");

exports.login = async (req, res) => {
  const data = await authService.login(req.body.employeeId, req.body.password);
  res.status(200).json({ success: true, data });
};

exports.updateEmployeePassword = async (req, res) => {
  await authService.setPassword(req.params.employeeId, req.body.password, req.user);
  res.status(200).json({ success: true, message: "Password updated successfully" });
};
