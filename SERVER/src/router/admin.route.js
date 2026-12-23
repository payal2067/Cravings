import express from "express";
import {
  AdminGetData,
  AdminUpdateProfile,
  AdminAddAddress,
  AdminUpdateAddress,
  AdminDeleteAddress,
  AdminGetDashboardStats,
  AdminGetAllOrders,
  AdminUpdateOrderStatus,
  AdminUpdateRestaurantStatus,
  AdminGetAllUsers,
  AdminGetContacts,
} from "../controller/admin.controller.js";
import { AdminAuthProtect } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.get("/get-admin-data", AdminAuthProtect, AdminGetData);
router.post("/update-profile", AdminAuthProtect, AdminUpdateProfile);
router.patch("/update-profile", AdminAuthProtect, AdminUpdateProfile);

router.post("/addresses", AdminAuthProtect, AdminAddAddress);
router.put("/addresses/:addressId", AdminAuthProtect, AdminUpdateAddress);
router.delete("/addresses/:addressId", AdminAuthProtect, AdminDeleteAddress);

router.get("/dashboard-stats", AdminAuthProtect, AdminGetDashboardStats);
router.get("/orders", AdminAuthProtect, AdminGetAllOrders);
router.patch(
  "/orders/:orderId/status",
  AdminAuthProtect,
  AdminUpdateOrderStatus,
);
router.patch(
  "/restaurants/:restaurantId/status",
  AdminAuthProtect,
  AdminUpdateRestaurantStatus,
);
router.get("/users", AdminAuthProtect, AdminGetAllUsers);
router.get("/contacts", AdminAuthProtect, AdminGetContacts);

export default router;
