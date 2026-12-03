const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Employee = require("../models/Employee.model");

// Verifies the token and re-reads the account, so deactivated users and
// role changes take effect immediately instead of when the token expires.
exports.protect = async (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ message: "Unauthorized - No token provided" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }

  if (!mongoose.isValidObjectId(decoded.id)) {
    return res.status(401).json({ message: "Session expired, please log in again" });
  }

  const employee = await Employee.findById(decoded.id).select("role employeeId isActive").lean();
  if (!employee || !employee.isActive) {
    return res.status(401).json({ message: "Account is inactive or no longer exists" });
  }

  req.user = {
    id: String(employee._id),
    role: employee.role,
    employeeId: employee.employeeId,
  };
  next();
};

exports.adminOnly = (req, res, next) => {
  if (req.user.role !== "ADMIN") {
    return res.status(403).json({ message: "Admin access only" });
  }
  next();
};
