import dns from "node:dns";
import cloudinary from "./src/config/cloudinary.config.js";
import { isRazorpayConfigured } from "./src/config/razorpay.config.js";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch (e) {
  console.warn("Could not set DNS result order:", e.message);
}
import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import AuthRouter from "./src/router/auth.route.js";
import PublicRouter from "./src/router/public.route.js";
import CommonRouter from "./src/router/common.route.js";
import RestaurantRouter from "./src/router/restaurant.route.js";
import CustomerRouter from "./src/router/customer.route.js";
import AdminRouter from "./src/router/admin.route.js";
import RiderRouter from "./src/router/rider.route.js";
import connectDB from "./src/config/dbConnection.config.js";
import {
  apiLimiter,
  parseAllowedOrigins,
  sanitizeMongoKeys,
} from "./src/middlewares/security.middleware.js";
import morgan from "morgan";
import cors from "cors";
import cookieParser from "cookie-parser";

const app = express();
const allowedOrigins = parseAllowedOrigins();

app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error("Not allowed by CORS");
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use(sanitizeMongoKeys);

app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

app.get("/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? "ok" : "degraded",
    db: dbReady ? "connected" : "disconnected",
  });
});

app.use(apiLimiter);

app.use("/auth", AuthRouter);
app.use("/public", PublicRouter);
app.use("/common", CommonRouter);
app.use("/restaurant", RestaurantRouter);
app.use("/customer", CustomerRouter);
app.use("/admin", AdminRouter);
app.use("/rider", RiderRouter);

//Default API
app.get("/", (req, res) => {
  console.log("Default Get API Hit");
  res.json({ message: "Welcome to my Cravings Project" });
});

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

//Default Error Handler
app.use((err, req, res, _next) => {
  void _next;
  const errStatusCode = err.statusCode || 500;
  const isServerError = errStatusCode >= 500;

  if (isServerError) {
    console.error("Unhandled Server Error:", err.message);
  }

  const errMessage =
    isServerError && process.env.NODE_ENV === "production"
      ? "Internal Server Error"
      : err.message || "Internal Server Error";

  res.status(errStatusCode).json({ message: errMessage });
});

const port = process.env.PORT || 5000;

const startServer = async () => {
  if (!process.env.JWT_SECRET) {
    if (process.env.NODE_ENV === "production") {
      console.error("FATAL: JWT_SECRET is not set.");
      process.exit(1);
    }
    console.warn("WARNING: JWT_SECRET is not set in environment.");
  }

  await connectDB();

  try {
    const result = await cloudinary.api.ping();
    console.log("Cloudinary Connected:");
    console.log(result);
  } catch (error) {
    console.warn(
      "Cloudinary Ping Failed (continuing without Cloudinary health check):",
      error.message,
    );
  }

  app.listen(port, () => {
    console.log("Razorpay Configured:", isRazorpayConfigured());
    console.log("Server Started on port:", port);
  });
};

startServer();
