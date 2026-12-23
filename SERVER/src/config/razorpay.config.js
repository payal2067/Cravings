import crypto from "node:crypto";
import dotenv from "dotenv";
dotenv.config();

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";

export const getRazorpayKeyId = () => process.env.RAZORPAY_KEY_ID?.trim() || "";
const getRazorpayKeySecret = () =>
  process.env.RAZORPAY_KEY_SECRET?.trim() || "";

export const isRazorpayConfigured = () =>
  Boolean(getRazorpayKeyId() && getRazorpayKeySecret());

const getAuthHeader = () => {
  const credentials = `${getRazorpayKeyId()}:${getRazorpayKeySecret()}`;
  return `Basic ${Buffer.from(credentials).toString("base64")}`;
};

export const createRazorpayOrder = async ({
  amountInPaise,
  currency = "INR",
  receipt,
  notes = {},
}) => {
  if (!isRazorpayConfigured()) {
    const error = new Error(
      "Razorpay is not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in SERVER/.env",
    );
    error.statusCode = 503;
    throw error;
  }

  const response = await fetch(`${RAZORPAY_API_BASE}/orders`, {
    method: "POST",
    headers: {
      Authorization: getAuthHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountInPaise,
      currency,
      receipt,
      notes,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    const error = new Error(
      data?.error?.description || "Failed to create Razorpay order",
    );
    error.statusCode = response.status >= 400 ? response.status : 502;
    throw error;
  }

  return data;
};

export const fetchRazorpayPayment = async (paymentId) => {
  if (!isRazorpayConfigured()) {
    const error = new Error(
      "Razorpay is not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in SERVER/.env",
    );
    error.statusCode = 503;
    throw error;
  }

  const response = await fetch(
    `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(paymentId)}`,
    {
      method: "GET",
      headers: {
        Authorization: getAuthHeader(),
      },
    },
  );

  const data = await response.json();
  if (!response.ok) {
    const error = new Error(
      data?.error?.description || "Failed to verify payment with Razorpay",
    );
    error.statusCode = response.status >= 400 ? response.status : 502;
    throw error;
  }

  return data;
};

export const verifyRazorpaySignature = ({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) => {
  const secret = getRazorpayKeySecret();
  if (!secret || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const receivedBuf = Buffer.from(String(razorpaySignature), "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
};
