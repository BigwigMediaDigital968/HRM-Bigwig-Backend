const salaryService = require("../services/salary.service");

exports.listCurrent = async (req, res) => {
  const data = await salaryService.listCurrent();
  res.json({ success: true, data });
};

exports.getHistory = async (req, res) => {
  const data = await salaryService.getHistory(req.params.employeeId);
  res.json({ success: true, data });
};

exports.addRevision = async (req, res) => {
  const data = await salaryService.addRevision(req.params.employeeId, req.body, req.user);
  res.status(201).json({ success: true, message: "Salary saved", data });
};

exports.deleteRevision = async (req, res) => {
  await salaryService.deleteLatestRevision(req.params.employeeId, req.params.salaryId);
  res.json({ success: true, message: "Salary revision deleted" });
};
