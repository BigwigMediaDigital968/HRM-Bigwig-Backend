// Creates the admin account, or resets its password if it already exists.
// Replaces the old hard-coded ADMIN001 login.
//
// Usage (from the backend folder):
//   ADMIN_EMAIL=admin@company.com ADMIN_PASSWORD='strong-password' npm run create-admin
// Optional: ADMIN_EMPLOYEE_ID (default ADMIN001)

require("dotenv").config();
const mongoose = require("mongoose");
const Employee = require("../models/Employee.model");

const run = async () => {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const employeeId = process.env.ADMIN_EMPLOYEE_ID?.trim() || "ADMIN001";

  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD");
  }
  if (password.length < 10) {
    throw new Error("ADMIN_PASSWORD must be at least 10 characters");
  }

  await mongoose.connect(process.env.MONGO_URI);

  let admin = await Employee.findOne({ employeeId });
  if (admin) {
    admin.password = password;
    admin.role = "ADMIN";
    admin.isActive = true;
    await admin.save();
    console.log(`Admin ${employeeId} updated (password reset).`);
  } else {
    admin = await Employee.create({
      employeeId,
      email,
      password,
      role: "ADMIN",
      verificationStatus: "APPROVED",
      isActive: true,
    });
    console.log(`Admin ${employeeId} created. Log in with ${employeeId} or ${email}.`);
  }
};

run()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
