const Joi = require("joi");
const { EMPLOYMENT_TYPES } = require("../config/policy");

const objectId = Joi.string().hex().length(24);
// "" from a cleared dropdown means "remove"
const optionalRef = Joi.alternatives().try(objectId, Joi.valid("", null));
const dateKey = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).messages({
  "string.pattern.base": "Date must be in YYYY-MM-DD format",
});

exports.createEmployeeSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().max(200).required(),
  role: Joi.string().valid("EMPLOYEE", "HR", "MANAGER").required(),
  designation: optionalRef,
  department: optionalRef,
  reportingManager: optionalRef,
  joiningDate: dateKey.required(),
  employmentType: Joi.string().valid(...EMPLOYMENT_TYPES).default("FULL_TIME"),
});

exports.updateAssignmentSchema = Joi.object({
  role: Joi.string().valid("EMPLOYEE", "HR", "MANAGER", "ADMIN"),
  designation: optionalRef,
  department: optionalRef,
  reportingManager: optionalRef,
  joiningDate: dateKey,
  employmentType: Joi.string().valid(...EMPLOYMENT_TYPES),
});

exports.verifySchema = Joi.object({
  status: Joi.string().valid("APPROVED", "REJECTED").required(),
  remarks: Joi.string().trim().allow("").max(500),
});

exports.setPasswordSchema = Joi.object({
  password: Joi.string().min(8).max(200).required(),
});
