import express from "express";
import {
  LoginUser,
  LogoutUser,
  RegisterUser,
  GetCurrentUser,
  SendOtp,
  verifyOtp,
  ResetPassword,
} from "../controller/auth.controller.js";
import { AuthProtect, OTPAuthProtect } from "../middlewares/auth.middleware.js";
import { authLimiter, otpLimiter } from "../middlewares/security.middleware.js";

const router = express.Router();

router.post("/login", authLimiter, LoginUser);
router.post("/register", authLimiter, RegisterUser);
router.get("/logout", LogoutUser);
router.get("/me", AuthProtect, GetCurrentUser);

router.post("/send-otp", otpLimiter, SendOtp);
router.post("/verify-otp", otpLimiter, verifyOtp);
router.post("/reset-password", authLimiter, OTPAuthProtect, ResetPassword);

export default router;
