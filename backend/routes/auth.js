
const express = require("express");

const router = express.Router();

const {
  register,
  login,
  verifyOtp,
  logout,
  sendOtp,
  verifyEmail,
  verifyPhone,
} = require("../controllers/auth");

router.post("/register", register);
router.post("/login", login);
router.post("/send-otp", sendOtp);
router.post("/verify-otp", verifyOtp);
router.post("/verify-email", verifyEmail);
router.post("/verify-phone", verifyPhone);
router.post("/logout", logout);

module.exports = router;
