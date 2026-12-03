const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const adminRoutes = require("./routes/admin.routes");
const authRoutes = require("./routes/auth.routes");
const employeeRoutes = require("./routes/employee.routes");
const leaveRoutes = require("./routes/leave.routes.js");
const officeLocationRoutes = require("./routes/officeLocation.routes");
const markAttendanceRoutes = require("./routes/attendance.routes.js");
const holidayRoutes = require("./routes/holiday.routes");
const salaryRoutes = require("./routes/salary.routes");
const errorHandler = require("./middleware/error.middleware");

const app = express();

// Behind one proxy (hosting platform) so rate limiting sees the real client IP
app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "https://admin.bigwigmediadigital.com",
      "https://hrm-bigwig-frontend.vercel.app",
    ],
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use("/api/admin", adminRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/employee", employeeRoutes);
app.use("/api/leave", leaveRoutes);
app.use("/api/office-location", officeLocationRoutes);
app.use("/api/attendance", markAttendanceRoutes);
app.use("/api/holidays", holidayRoutes);
app.use("/api/salary", salaryRoutes);

app.get("/", (req, res) => {
  res.send("Server is Live");
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

app.use(errorHandler);

module.exports = app;

