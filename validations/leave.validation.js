const Joi = require("joi");

const dateKey = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).messages({
  "string.pattern.base": "Dates must be in YYYY-MM-DD format",
});

exports.requestLeaveSchema = Joi.object({
  fromDate: dateKey.required(),
  toDate: dateKey.required(),
  reason: Joi.string().trim().min(3).max(500).required(),
  isHalfDay: Joi.boolean().default(false),
});

exports.decideSchema = Joi.object({
  status: Joi.string().valid("APPROVED", "REJECTED").required(),
  remarks: Joi.string().trim().allow("").max(500),
});

exports.remarksSchema = Joi.object({
  remarks: Joi.string().trim().allow("").max(500),
});

exports.adjustBalanceSchema = Joi.object({
  // Whole or half days, positive to add, negative to deduct
  delta: Joi.number()
    .min(-365)
    .max(365)
    .invalid(0)
    .custom((value, helpers) => (Number.isInteger(value * 2) ? value : helpers.error("number.half")))
    .messages({
      "number.half": "Adjustment must be in steps of 0.5 days",
      "any.invalid": "Adjustment cannot be 0",
    })
    .required(),
  reason: Joi.string().trim().min(3).max(300).required(),
});
