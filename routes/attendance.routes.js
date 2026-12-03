const express = require("express");
const router = express.Router();

const {
  getTimings,
  updateTimings,
  getToday,
  markAttendance,
  checkOut,
  getAllAttendanceAdmin,
  approveOrRejectDelay,
  approveOrRejectEarlyCheckout,
  getMyAttendance,
  getMyMonthlySummary,
  getMonthlySummaryAdmin,
  previewAttendance,
} = require("../controllers/attendance.controller.js");
const { protect, adminOnly } = require("../middleware/auth.middleware.js");
const validate = require("../middleware/validate.middleware");
const {
  checkInSchema,
  checkOutSchema,
  timingsSchema,
  delayDecisionSchema,
  earlyCheckoutDecisionSchema,
} = require("../validations/attendance.validation");

router.use(protect);

// Office timings: everyone can read, admin can change
router.get("/timings", getTimings);
router.put("/admin/timings", adminOnly, validate(timingsSchema), updateTimings);

// Employee
router.get("/today", getToday);
router.post("/mark", validate(checkInSchema), markAttendance);
router.post("/checkout", validate(checkOutSchema), checkOut);
router.get("/my-attendance", getMyAttendance);
router.get("/my-attendance/summary", getMyMonthlySummary);

// Admin
router.get("/admin/all", adminOnly, getAllAttendanceAdmin);
router.put(
  "/admin/:attendanceId/delay-action",
  adminOnly,
  validate(delayDecisionSchema),
  approveOrRejectDelay,
);
router.put(
  "/admin/:attendanceId/early-checkout-action",
  adminOnly,
  validate(earlyCheckoutDecisionSchema),
  approveOrRejectEarlyCheckout,
);
router.get("/admin/attnadance-summary", adminOnly, getMonthlySummaryAdmin);
router.get("/export/preview", adminOnly, previewAttendance);

module.exports = router;
