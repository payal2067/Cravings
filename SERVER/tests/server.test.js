import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import User from "../src/models/user.model.js";
import Order from "../src/models/order.model.js";
import { ROLE_COOKIE_MAP } from "../src/utils/auth.service.js";
import {
  isRazorpayConfigured,
  verifyRazorpaySignature,
} from "../src/config/razorpay.config.js";
import {
  parseAllowedOrigins,
  sanitizeMongoKeys,
} from "../src/middlewares/security.middleware.js";

test("User.toJSON strips password hash", () => {
  const user = new User({
    fullName: "Test User",
    email: "test@example.com",
    phone: "9999999999",
    password: "hashed_secret_value",
    photo: { url: "https://example.com/p.png" },
    userType: "customer",
  });

  const json = user.toJSON();
  assert.equal("password" in json, false);
  assert.equal(json.email, "test@example.com");
});

test("Order.toJSON strips razorpaySignature but keeps razorpayPaymentId", () => {
  const user = new User({
    fullName: "Test User",
    email: "order@example.com",
    phone: "9999999999",
    password: "hash",
    photo: { url: "https://example.com/p.png" },
  });

  const order = new Order({
    restaurantId: user._id,
    customerId: user._id,
    paymentDetails: {
      paymentMethod: "upi",
      paymentStatus: "completed",
      razorpayOrderId: "order_abc",
      razorpayPaymentId: "pay_xyz",
      razorpaySignature: "secret_sig",
    },
  });

  const json = order.toJSON();
  assert.equal("razorpaySignature" in json.paymentDetails, false);
  assert.equal(json.paymentDetails.razorpayPaymentId, "pay_xyz");
});

test("ROLE_COOKIE_MAP isolates all 4 roles", () => {
  const values = Object.values(ROLE_COOKIE_MAP);
  assert.equal(values.length, 4);
  assert.equal(new Set(values).size, 4);
  assert.equal(ROLE_COOKIE_MAP.customer, "Oreo_customer");
  assert.equal(ROLE_COOKIE_MAP.restaurant, "Oreo_restaurant");
  assert.equal(ROLE_COOKIE_MAP.rider, "Oreo_rider");
  assert.equal(ROLE_COOKIE_MAP.admin, "Oreo_admin");
});

test("verifyRazorpaySignature validates HMAC-SHA256 signatures correctly", () => {
  const prevId = process.env.RAZORPAY_KEY_ID;
  const prevSecret = process.env.RAZORPAY_KEY_SECRET;

  try {
    process.env.RAZORPAY_KEY_ID = "rzp_test_unit";
    process.env.RAZORPAY_KEY_SECRET = "unit_test_secret";

    assert.equal(isRazorpayConfigured(), true);

    const validSig = crypto
      .createHmac("sha256", "unit_test_secret")
      .update("order_100|pay_200")
      .digest("hex");

    assert.equal(
      verifyRazorpaySignature({
        razorpayOrderId: "order_100",
        razorpayPaymentId: "pay_200",
        razorpaySignature: validSig,
      }),
      true,
    );

    assert.equal(
      verifyRazorpaySignature({
        razorpayOrderId: "order_100",
        razorpayPaymentId: "pay_200",
        razorpaySignature: "invalid_signature",
      }),
      false,
    );
  } finally {
    if (prevId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevId;
    if (prevSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prevSecret;
  }
});

test("sanitizeMongoKeys strips operator, dotted, and prototype keys recursively", () => {
  const req = {
    body: {
      email: "user@example.com",
      $gt: "",
      "profile.role": "admin",
      nested: {
        ok: true,
        $ne: null,
        items: [{ $where: "evil", name: "Burger" }],
      },
    },
    params: { id: "123", $set: "bad" },
    query: { search: "pizza", $regex: ".*" },
  };
  let nextCalled = false;
  sanitizeMongoKeys(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.body, {
    email: "user@example.com",
    nested: { ok: true, items: [{ name: "Burger" }] },
  });
  assert.deepEqual(req.params, { id: "123" });
  assert.deepEqual(req.query, { search: "pizza" });
});

test("parseAllowedOrigins parses comma-separated CLIENT_URL with localhost default", () => {
  assert.deepEqual(parseAllowedOrigins(""), ["http://localhost:5173"]);
  assert.deepEqual(
    parseAllowedOrigins("https://app.example.com, https://admin.example.com "),
    ["https://app.example.com", "https://admin.example.com"],
  );
});
