const express = require("express");
const rateLimit = require("express-rate-limit");
const { login } = require("../controllers/auth.controller");
const { loginSchema } = require("../validations/auth.validation");
const validate = require("../middleware/validate.middleware");

const router = express.Router();

// 10 failed attempts per IP per 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many login attempts. Try again in 15 minutes." },
});

router.post("/login", loginLimiter, validate(loginSchema), login);

module.exports = router;
