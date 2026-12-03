const holidayService = require("../services/holiday.service");

exports.list = async (req, res) => {
  const data = await holidayService.list(req.query.year);
  res.json({ success: true, data });
};

exports.create = async (req, res) => {
  const data = await holidayService.create(req.body, req.user);
  res.status(201).json({ success: true, message: "Holiday added", data });
};

exports.remove = async (req, res) => {
  await holidayService.remove(req.params.id);
  res.json({ success: true, message: "Holiday deleted" });
};
