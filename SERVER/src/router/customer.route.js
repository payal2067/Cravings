import express from "express";
import {
  CustomerGetData,
  CustomerUpdateProfile,
  CustomerAddAddress,
  CustomerUpdateAddress,
  CustomerDeleteAddress,
  CustomerGetOrders,
  CustomerGetDashboardStats,
  CustomerPlaceOrder,
  CustomerGetRazorpayConfig,
  CustomerCreateRazorpayOrder,
  CustomerVerifyRazorpayPayment,
  CustomerCancelOrder,
  CustomerSubmitOrderFeedback,
} from "../controller/customer.controller.js";
import { CustomerAuthProtect } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.get("/get-customer-data", CustomerAuthProtect, CustomerGetData);
router.post("/update-profile", CustomerAuthProtect, CustomerUpdateProfile);
router.patch("/update-profile", CustomerAuthProtect, CustomerUpdateProfile);

router.post("/addresses", CustomerAuthProtect, CustomerAddAddress);
router.put("/addresses/:addressId", CustomerAuthProtect, CustomerUpdateAddress);
router.delete(
  "/addresses/:addressId",
  CustomerAuthProtect,
  CustomerDeleteAddress,
);

router.get("/orders", CustomerAuthProtect, CustomerGetOrders);
router.post("/place-order", CustomerAuthProtect, CustomerPlaceOrder);
router.patch(
  "/orders/:orderId/cancel",
  CustomerAuthProtect,
  CustomerCancelOrder,
);
router.post(
  "/orders/:orderId/feedback",
  CustomerAuthProtect,
  CustomerSubmitOrderFeedback,
);
router.get(
  "/razorpay/config",
  CustomerAuthProtect,
  CustomerGetRazorpayConfig,
);
router.post(
  "/razorpay/create-order",
  CustomerAuthProtect,
  CustomerCreateRazorpayOrder,
);
router.post(
  "/razorpay/verify-payment",
  CustomerAuthProtect,
  CustomerVerifyRazorpayPayment,
);
router.get(
  "/dashboard-stats",
  CustomerAuthProtect,
  CustomerGetDashboardStats,
);

export default router;
