const express = require("express");
const Joi = require("joi");
const { list, create, remove } = require("../controllers/holiday.controller");
const validate = require("../middleware/validate.middleware");
const { protect, adminOnly } = require("../middleware/auth.middleware");

const router = express.Router();

const holidaySchema = Joi.object({
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required()
    .messages({ "string.pattern.base": "Date must be in YYYY-MM-DD format" }),
  name: Joi.string().trim().min(2).max(100).required(),
});

router.use(protect);

// Any logged-in user can see holidays (employees need them when applying for leave)
router.get("/", list);
router.post("/", adminOnly, validate(holidaySchema), create);
router.delete("/:id", adminOnly, remove);

module.exports = router;
