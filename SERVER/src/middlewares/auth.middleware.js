import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { ROLE_COOKIE_MAP } from "../utils/auth.service.js";

const verifyTokenAndLoadUser = async (token, next) => {
  if (!token) {
    const error = new Error("Session Expired");
    error.statusCode = 401;
    next(error);
    return null;
  }

  let decode;
  try {
    decode = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    const error = new Error("Session Expired");
    error.statusCode = 401;
    next(error);
    return null;
  }

  if (!decode?.id) {
    const error = new Error("Session Expired");
    error.statusCode = 401;
    next(error);
    return null;
  }

  const verifiedUser = await User.findById(decode.id);
  if (!verifiedUser) {
    const error = new Error("Session Expired");
    error.statusCode = 401;
    next(error);
    return null;
  }

  return verifiedUser;
};

export const AuthProtect = async (req, res, next) => {
  try {
    const requestedRole = String(
      req.headers["x-user-role"] || req.query.role || "",
    )
      .trim()
      .toLowerCase();

    let token = null;
    if (ROLE_COOKIE_MAP[requestedRole]) {
      token = req.cookies[ROLE_COOKIE_MAP[requestedRole]];
      if (!token && req.cookies.Oreo) {
        token = req.cookies.Oreo;
      }
    } else {
      token =
        req.cookies.Oreo ||
        req.cookies.Oreo_customer ||
        req.cookies.Oreo_restaurant ||
        req.cookies.Oreo_rider ||
        req.cookies.Oreo_admin;
    }

    const verifiedUser = await verifyTokenAndLoadUser(token, next);
    if (!verifiedUser) return;

    if (
      ROLE_COOKIE_MAP[requestedRole] &&
      verifiedUser.userType !== requestedRole
    ) {
      const error = new Error("Session Expired");
      error.statusCode = 401;
      return next(error);
    }

    req.user = verifiedUser;
    next();
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const OTPAuthProtect = async (req, res, next) => {
  try {
    const token = req.cookies.kitkat;
    const verifiedUser = await verifyTokenAndLoadUser(token, next);
    if (!verifiedUser) return;

    req.user = verifiedUser;
    next();
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

const createRoleAuthProtect = (expectedRole) => async (req, res, next) => {
  try {
    const roleCookieName = ROLE_COOKIE_MAP[expectedRole];
    const token = req.cookies[roleCookieName] || req.cookies.Oreo;
    const verifiedUser = await verifyTokenAndLoadUser(token, next);
    if (!verifiedUser) return;

    if (verifiedUser.userType !== expectedRole) {
      const error = new Error(
        `Access denied: active session is '${verifiedUser.userType}'. Please log in as '${expectedRole}'.`,
      );
      error.statusCode = 403;
      return next(error);
    }

    req.user = verifiedUser;
    next();
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantAuthProtect = createRoleAuthProtect("restaurant");
export const CustomerAuthProtect = createRoleAuthProtect("customer");
export const AdminAuthProtect = createRoleAuthProtect("admin");
export const RiderAuthProtect = createRoleAuthProtect("rider");
