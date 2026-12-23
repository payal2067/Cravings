import jwt from "jsonwebtoken";

export const ROLE_COOKIE_MAP = {
  customer: "Oreo_customer",
  restaurant: "Oreo_restaurant",
  rider: "Oreo_rider",
  admin: "Oreo_admin",
};

export const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

const getCookieNameForRole = (role) => ROLE_COOKIE_MAP[role] || "Oreo";

export const genToken = async (user, res) => {
  try {
    const payload = { id: user._id, role: user.userType };

    const token = await jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    const cookieName = getCookieNameForRole(user.userType);
    res.cookie(cookieName, token, {
      ...AUTH_COOKIE_OPTIONS,
      maxAge: 1000 * 60 * 60 * 24,
    });
  } catch (error) {
    throw error;
  }
};

export const genOTPToken = async (user, res) => {
  try {
    const payload = { id: user._id };

    const token = await jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: "10m",
    });

    res.cookie("kitkat", token, {
      ...AUTH_COOKIE_OPTIONS,
      maxAge: 1000 * 60 * 10,
    });
  } catch (error) {
    throw error;
  }
};
