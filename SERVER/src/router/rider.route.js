import express from "express";
import multer from "multer";
import {
  RiderGetData,
  RiderUpdateVehicleInfo,
  RiderUpdateAvailability,
  RiderUpdateDocuments,
  RiderUpdateAddress,
  RiderUpdateBankingDetails,
  RiderUpdateCoverPhoto,
  RiderUpdateRiderImages,
  RiderGetDashboardStats,
  RiderGetOrders,
  RiderAcceptOrder,
  RiderUpdateOrderStatus,
} from "../controller/rider.controller.js";
import { RiderAuthProtect } from "../middlewares/auth.middleware.js";

const upload = multer();
const router = express.Router();

// Rider Data & Availability Routes
router.get("/get-rider-data", RiderAuthProtect, RiderGetData);
router.patch(
  "/change-availability/:availableStatus",
  RiderAuthProtect,
  RiderUpdateAvailability,
);

// Information Routes
router.put(
  "/update-vehicle-info",
  RiderAuthProtect,
  RiderUpdateVehicleInfo,
);
router.put("/update-documents", RiderAuthProtect, RiderUpdateDocuments);

// Core Details Routes
router.put("/update-address", RiderAuthProtect, RiderUpdateAddress);
router.put(
  "/update-banking-details",
  RiderAuthProtect,
  RiderUpdateBankingDetails,
);

// Photo Routes (Cloudinary via utils/image.service.js)
router.put(
  "/update-cover-photo",
  RiderAuthProtect,
  upload.single("coverImage"),
  RiderUpdateCoverPhoto,
);
router.put(
  "/update-rider-images",
  RiderAuthProtect,
  upload.array("riderImages", 8),
  RiderUpdateRiderImages,
);

// Dashboard & Delivery Orders Routes
router.get("/dashboard-stats", RiderAuthProtect, RiderGetDashboardStats);
router.get("/orders", RiderAuthProtect, RiderGetOrders);
router.patch("/orders/:orderId/accept", RiderAuthProtect, RiderAcceptOrder);
router.patch(
  "/orders/:orderId/status",
  RiderAuthProtect,
  RiderUpdateOrderStatus,
);

export default router;
