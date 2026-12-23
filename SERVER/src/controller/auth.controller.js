import User from "../models/user.model.js";
import bcrypt from "bcrypt";
import OTP from "../models/otp.model.js";
import {
  genToken,
  genOTPToken,
  ROLE_COOKIE_MAP,
  AUTH_COOKIE_OPTIONS,
} from "../utils/auth.service.js";
import { sendOTPEmail } from "../utils/email.service.js";


export const RegisterUser = async (req, res, next) => {
  try {
    const { fullName, email, phone, password, userType } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!fullName || !normalizedEmail || !phone || !password || !userType) {
      const error = new Error("All fields Required");
      error.statusCode = 400;
      return next(error);
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      const error = new Error("Email already Registered");
      error.statusCode = 400;
      return next(error);
    }

    const photoURL = `https://placehold.co/600x400?text=${fullName.charAt(0).toUpperCase()}`;

    const photo = {
      url: photoURL,
      publicId: null,
    };

    const SALT = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, SALT);

    const newUser = await User.create({
      fullName,
      email: normalizedEmail,
      password: hashedPassword,
      phone,
      photo,
      userType,
    });

    res.status(201).json({ message: "User Created Successfully" });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const LoginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      const error = new Error("All fields Required");
      error.statusCode = 400;
      return next(error);
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (!existingUser) {
      const error = new Error("Email not Registered");
      error.statusCode = 404;
      return next(error);
    }

    const isVerified = await bcrypt.compare(password, existingUser.password);
    if (!isVerified) {
      const error = new Error("Incorrect Password");
      error.statusCode = 401;
      return next(error);
    }

    await genToken(existingUser, res);

    const safeUser = existingUser.toObject();
    delete safeUser.password;

    res.status(200).json({
      message: "Welcome Back",
      data: safeUser,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const LogoutUser = async (req, res, next) => {
  try {
    const requestedRole = String(
      req.headers["x-user-role"] || req.query.role || "",
    )
      .trim()
      .toLowerCase();

    if (ROLE_COOKIE_MAP[requestedRole]) {
      res.clearCookie(ROLE_COOKIE_MAP[requestedRole], AUTH_COOKIE_OPTIONS);
    } else {
      Object.values(ROLE_COOKIE_MAP).forEach((cookieName) => {
        res.clearCookie(cookieName, AUTH_COOKIE_OPTIONS);
      });
      res.clearCookie("Oreo", AUTH_COOKIE_OPTIONS);
    }

    res.status(200).json({ message: "Logout Successfully" });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const GetCurrentUser = async (req, res, next) => {
  try {
    const currentUser = req.user.toObject ? req.user.toObject() : req.user;
    delete currentUser.password;

    return res.status(200).json({
      message: "Current user fetched successfully",
      data: currentUser,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const SendOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail) {
      const error = new Error("Email is required");
      error.statusCode = 400;
      return next(error);
    }
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (!existingUser) {
      const error = new Error("Email not registered");
      error.statusCode = 404;
      return next(error);
    }

    //Generate and send OTP here
    const newOTP = (Math.floor(Math.random() * 1000000) + 100000)
      .toString()
      .slice(0, 6);

    //Send OTP via Email
    const hashedOTP = await bcrypt.hash(newOTP, 10);
    const existingOTP = await OTP.findOne({ email: normalizedEmail });
    if (existingOTP) {
      await existingOTP.deleteOne();
    }
    const saveOTP = await OTP.create({
      email: normalizedEmail,
      otp: hashedOTP,
    });
    await sendOTPEmail(normalizedEmail, newOTP);

    res.status(200).json({ message: `OTP sent on '${normalizedEmail}'` });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const verifyOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();
    const normalizedOtp = String(otp ?? "").trim();

    if (!normalizedEmail) {
      const error = new Error("Email is required");
      error.statusCode = 400;
      return next(error);
    }

    if (!normalizedOtp) {
      const error = new Error("OTP is required");
      error.statusCode = 400;
      return next(error);
    }

    const existingOTP = await OTP.findOne({ email: normalizedEmail });
    if (!existingOTP) {
      const error = new Error("OTP not found or expired. Please request a new OTP.");
      error.statusCode = 401;
      return next(error);
    }

    if (existingOTP.expiresAt && existingOTP.expiresAt < new Date()) {
      await existingOTP.deleteOne();
      const error = new Error("OTP expired. Please request a new OTP.");
      error.statusCode = 401;
      return next(error);
    }

    const isVerified = await bcrypt.compare(normalizedOtp, existingOTP.otp);
    if (!isVerified) {
      const error = new Error("Invalid OTP");
      error.statusCode = 401;
      return next(error);
    }

    await existingOTP.deleteOne();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (!existingUser) {
      const error = new Error("Email not registered");
      error.statusCode = 404;
      return next(error);
    }

    await genOTPToken(existingUser, res);
    res
      .status(200)
      .json({ message: "OTP verified. Create You New Password Now" });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const ResetPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;

    const currentUser = req.user;

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    currentUser.password = hashedPassword;

    await currentUser.save();

    res.status(200).json({ message: "Password Changed" });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};
