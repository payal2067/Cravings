import { rateLimit } from "express-rate-limit";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const sanitizeObjectInPlace = (value) => {
  if (Array.isArray(value)) {
    for (const item of value) {
      sanitizeObjectInPlace(item);
    }
    return value;
  }

  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (key.startsWith("$") || key.includes(".") || FORBIDDEN_KEYS.has(key)) {
        delete value[key];
      } else {
        sanitizeObjectInPlace(value[key]);
      }
    }
  }

  return value;
};

export const sanitizeMongoKeys = (req, res, next) => {
  if (req.body && typeof req.body === "object") {
    sanitizeObjectInPlace(req.body);
  }
  if (req.params && typeof req.params === "object") {
    sanitizeObjectInPlace(req.params);
  }
  // In Express 5, req.query is a read-only getter, so sanitize nested objects in place only
  if (req.query && typeof req.query === "object") {
    sanitizeObjectInPlace(req.query);
  }
  next();
};

export const parseAllowedOrigins = (raw = process.env.CLIENT_URL) => {
  if (!raw || !raw.trim()) {
    return ["http://localhost:5173"];
  }
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests. Please try again later." },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many authentication attempts. Please try again later.",
  },
});

export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many OTP requests. Please wait before trying again.",
  },
});
