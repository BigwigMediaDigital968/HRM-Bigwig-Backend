const express = require("express");
const router = express.Router();

const {
  createEmployee,
  getAllEmployees,
  getEmployeeById,
  verifyOrRejectEmployee,
  toggleEmployeeStatus,
  updateEmployeeAssignment,
} = require("../controllers/admin.controller");
const { updateEmployeePassword } = require("../controllers/auth.controller");
const {
  createEmployeeSchema,
  updateAssignmentSchema,
  verifySchema,
  setPasswordSchema,
} = require("../validations/admin.validation");
const validate = require("../middleware/validate.middleware");
const { protect, adminOnly } = require("../middleware/auth.middleware");
const departmentRoutes = require("./department.routes");
const designationRoutes = require("./designation.routes");

// Everything under /api/admin is admin-only
router.use(protect, adminOnly);

router.use("/departments", departmentRoutes);
router.use("/designations", designationRoutes);

router.post("/create-employee", validate(createEmployeeSchema), createEmployee);
router.get("/employees", getAllEmployees);
router.get("/employee/:employeeId", getEmployeeById);
router.put("/employee/:employeeId/verify", validate(verifySchema), verifyOrRejectEmployee);
router.put("/employee/:employeeId/toggle-status", toggleEmployeeStatus);
router.put(
  "/employee/:employeeId/update-password",
  validate(setPasswordSchema),
  updateEmployeePassword,
);
router.put(
  "/employee/:employeeId/assignment",
  validate(updateAssignmentSchema),
  updateEmployeeAssignment,
);

module.exports = router;
