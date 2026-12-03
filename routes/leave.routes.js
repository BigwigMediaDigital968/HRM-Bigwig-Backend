const express = require("express");
const router = express.Router();

const {
  requestLeave,
  getMyLeaves,
  getLeaveBalance,
  requestLeaveCancellation,
  getAllLeaveRequests,
  approveOrRejectLeave,
  approveLeaveCancellation,
  rejectLeaveCancellation,
  getAllBalances,
  adjustBalance,
} = require("../controllers/leave.controller");
const {
  requestLeaveSchema,
  decideSchema,
  remarksSchema,
  adjustBalanceSchema,
} = require("../validations/leave.validation");
const validate = require("../middleware/validate.middleware");
const { protect, adminOnly } = require("../middleware/auth.middleware");

router.use(protect);

// Employee
router.post("/request", validate(requestLeaveSchema), requestLeave);
router.get("/my", getMyLeaves);
router.get("/balance", getLeaveBalance);
router.put("/:leaveId/cancel-request", requestLeaveCancellation);

// Admin
router.get("/admin/all", adminOnly, getAllLeaveRequests);
router.put("/admin/:leaveId/action", adminOnly, validate(decideSchema), approveOrRejectLeave);
router.put("/admin/:leaveId/cancel-approve", adminOnly, validate(remarksSchema), approveLeaveCancellation);
router.put("/admin/:leaveId/cancel-reject", adminOnly, validate(remarksSchema), rejectLeaveCancellation);
router.get("/admin/balances", adminOnly, getAllBalances);
router.post("/admin/balances/:employeeId/adjust", adminOnly, validate(adjustBalanceSchema), adjustBalance);

module.exports = router;
