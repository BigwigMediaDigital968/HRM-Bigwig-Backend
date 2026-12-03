const Joi = require("joi");

exports.loginSchema = Joi.object({
  employeeId: Joi.string().trim().max(100).required(),
  password: Joi.string().max(200).required(),
});
