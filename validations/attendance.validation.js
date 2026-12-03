const Joi = require("joi");

const time = Joi.string()
  .pattern(/^([01]\d|2[0-3]):[0-5]\d$/)
  .messages({ "string.pattern.base": "Times must be in HH:mm format (24-hour)" });

const coordinate = Joi.number().allow(null);

exports.checkInSchema = Joi.object({
  workMode: Joi.string().valid("WFO", "WFH").required(),
  latitude: coordinate.min(-90).max(90),
  longitude: coordinate.min(-180).max(180),
  delayReason: Joi.string().trim().allow("").max(500),
  date: Joi.any(), // sent by older app versions; the server always uses today
});

exports.checkOutSchema = Joi.object({
  latitude: coordinate.min(-90).max(90),
  longitude: coordinate.min(-180).max(180),
  earlyCheckoutReason: Joi.string().trim().allow("").max(500),
});

exports.timingsSchema = Joi.object({
  startTime: time.required(),
  endTime: time.required(),
  graceMinutes: Joi.number().integer().min(0).max(240).required(),
  minWorkMinutes: Joi.number().integer().min(30).max(16 * 60).required(),
});

exports.delayDecisionSchema = Joi.object({
  status: Joi.string().valid("APPROVED", "REJECTED").required(),
  remarks: Joi.string().trim().allow("").max(500),
});

exports.earlyCheckoutDecisionSchema = Joi.object({
  status: Joi.string().valid("APPROVED", "REJECTED").required(),
  adminRemarks: Joi.string().trim().allow("").max(500),
});
