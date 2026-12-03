const Holiday = require("../models/Holiday.model");
const AppError = require("../utils/AppError");
const { isDateKey } = require("../utils/dates");

exports.list = async (year) => {
  const filter = /^\d{4}$/.test(String(year || ""))
    ? { date: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } }
    : {};
  return Holiday.find(filter).sort({ date: 1 }).lean();
};

exports.create = async ({ date, name }, actor) => {
  if (!isDateKey(date)) throw new AppError(400, "Invalid date");
  if (await Holiday.exists({ date })) throw new AppError(409, "A holiday already exists on this date");
  return Holiday.create({ date, name, createdBy: actor.employeeId });
};

exports.remove = async (id) => {
  const deleted = await Holiday.findByIdAndDelete(id);
  if (!deleted) throw new AppError(404, "Holiday not found");
};
