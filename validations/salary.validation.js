const Joi = require("joi");

exports.salaryRevisionSchema = Joi.object({
  effectiveFrom: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required()
    .messages({ "string.pattern.base": "Effective date must be in YYYY-MM-DD format" }),
  components: Joi.array()
    .items(
      Joi.object({
        name: Joi.string().trim().min(1).max(50).required(),
        type: Joi.string().valid("EARNING", "DEDUCTION").required(),
        // Whole rupees per month
        amount: Joi.number().integer().min(0).max(100000000).required()
          .messages({ "number.integer": "Amounts must be whole rupees" }),
      }),
    )
    .min(1)
    .max(30)
    .required(),
  note: Joi.string().trim().allow("").max(300),
});
