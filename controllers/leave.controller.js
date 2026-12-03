const leaveService = require("../services/leave.service");

/* ───────── employee ───────── */

exports.requestLeave = async (req, res) => {
  const data = await leaveService.requestLeave(req.user.id, req.body);
  res.status(201).json({
    success: true,
    message: "Leave request submitted for admin approval",
    data,
  });
};

exports.getMyLeaves = async (req, res) => {
  const data = await leaveService.getMyLeaves(req.user.id);
  res.json({ success: true, data });
};

exports.getLeaveBalance = async (req, res) => {
  const data = await leaveService.getBalance(req.user.id);
  res.json({ success: true, data });
};

exports.requestLeaveCancellation = async (req, res) => {
  const { leave, message } = await leaveService.cancelByEmployee(req.params.leaveId, req.user);
  res.json({ success: true, message, data: leave });
};

/* ───────── admin ───────── */

exports.getAllLeaveRequests = async (req, res) => {
  const data = await leaveService.listAll({
    status: req.query.status,
    cancellation: req.query.cancellation,
  });
  res.json({ success: true, data });
};

exports.approveOrRejectLeave = async (req, res) => {
  const data = await leaveService.decide(req.params.leaveId, req.body, req.user);
  res.json({ success: true, message: `Leave ${data.status.toLowerCase()} successfully`, data });
};

exports.approveLeaveCancellation = async (req, res) => {
  const data = await leaveService.decideCancellation(
    req.params.leaveId,
    { status: "APPROVED", remarks: req.body?.remarks },
    req.user,
  );
  res.json({ success: true, message: "Leave cancelled and balance restored", data });
};

exports.rejectLeaveCancellation = async (req, res) => {
  const data = await leaveService.decideCancellation(
    req.params.leaveId,
    { status: "REJECTED", remarks: req.body?.remarks },
    req.user,
  );
  res.json({ success: true, message: "Cancellation request rejected", data });
};

exports.getAllBalances = async (req, res) => {
  const data = await leaveService.listBalances();
  res.json({ success: true, data });
};

exports.adjustBalance = async (req, res) => {
  const data = await leaveService.adjustBalance(req.params.employeeId, req.body, req.user);
  res.json({ success: true, message: "Leave balance updated", data });
};
