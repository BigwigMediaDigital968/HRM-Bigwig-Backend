const express = require("express");
const {
  listCurrent,
  getHistory,
  addRevision,
  deleteRevision,
} = require("../controllers/salary.controller");
const { salaryRevisionSchema } = require("../validations/salary.validation");
const validate = require("../middleware/validate.middleware");
const { protect, adminOnly } = require("../middleware/auth.middleware");

const router = express.Router();

// Salary data is admin-only
router.use(protect, adminOnly);

router.get("/", listCurrent);
router.get("/:employeeId", getHistory);
router.post("/:employeeId", validate(salaryRevisionSchema), addRevision);
router.delete("/:employeeId/:salaryId", deleteRevision);

module.exports = router;
