// Express 5 forwards errors thrown in async handlers here.
module.exports = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err.status && err.status < 500) {
    // details: extra fields a screen needs to react (e.g. early checkout info)
    return res.status(err.status).json({ ...(err.details || {}), success: false, message: err.message });
  }

  if (err.code === 11000) {
    return res.status(409).json({ success: false, message: "Record already exists" });
  }

  if (err.name === "CastError") {
    return res.status(400).json({ success: false, message: "Invalid id" });
  }

  if (err.name === "ValidationError") {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Invalid JSON body" });
  }

  console.error(`[${req.method} ${req.originalUrl}]`, err);
  return res.status(500).json({ success: false, message: "Server error" });
};
