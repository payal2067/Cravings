import mongoose from "mongoose";
import Rider from "../models/rider.model.js";
import Order from "../models/order.model.js";
import {
  uploadMultipleImages,
  deleteMultipleImages,
  uploadSingleImage,
  deleteSingleImage,
} from "../utils/image.service.js";

const RIDER_ORDER_STATUSES = [
  "pickedUp",
  "onTheWay",
  "outForDelivery",
  "delivered",
  "undeliverable",
];

const AVAILABLE_ORDER_STATUSES = ["accepted", "preparing", "ready"];

const TERMINAL_ORDER_STATUSES = [
  "delivered",
  "cancelled",
  "failed",
  "rejected",
  "undeliverable",
];

const getOrCreateRiderDoc = async (userId) => {
  let riderDoc = await Rider.findOne({ riderId: userId });
  if (!riderDoc) {
    riderDoc = await Rider.create({
      riderId: userId,
      isAvailable: false,
      status: "inactive",
    });
  }
  return riderDoc;
};

export const RiderGetData = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const riderUserId = req.query.id;

    if (riderUserId && currentUser._id.toString() !== riderUserId) {
      const error = new Error("Unauthorized Access");
      error.statusCode = 403;
      return next(error);
    }

    const riderData = await Rider.findOne({ riderId: currentUser._id });

    return res.status(200).json({
      message: riderData
        ? "Rider fetched successfully"
        : "No rider data found",
      data: riderData || {},
    });
  } catch (error) {
    console.log("RiderGetData error:", error.message);
    next(error);
  }
};

export const RiderUpdateVehicleInfo = async (req, res, next) => {
  try {
    const { vehicleType, vehicleNumber, vehicleModel, vehicleColor } = req.body;

    if (
      !vehicleType?.trim() ||
      !vehicleNumber?.trim() ||
      !vehicleModel?.trim() ||
      !vehicleColor?.trim()
    ) {
      const error = new Error("All vehicle fields are required");
      error.statusCode = 400;
      return next(error);
    }

    const riderDoc = await getOrCreateRiderDoc(req.user._id);
    const isNew = !riderDoc.vehicleDetails?.vehicleNumber;

    riderDoc.vehicleDetails = {
      vehicleType: vehicleType.trim(),
      vehicleNumber: vehicleNumber.trim().toUpperCase(),
      vehicleModel: vehicleModel.trim(),
      vehicleColor: vehicleColor.trim(),
    };

    await riderDoc.save();

    return res.status(isNew ? 201 : 200).json({
      message: isNew
        ? "Vehicle details added successfully"
        : "Vehicle details updated successfully",
      data: riderDoc,
    });
  } catch (error) {
    console.log("RiderUpdateVehicleInfo error:", error.message);
    next(error);
  }
};

export const RiderUpdateAvailability = async (req, res, next) => {
  try {
    const rawStatus = req.params.availableStatus;
    if (rawStatus !== "true" && rawStatus !== "false") {
      const error = new Error("Invalid availability status");
      error.statusCode = 400;
      return next(error);
    }

    const isAvailable = rawStatus === "true";
    const riderDoc = await getOrCreateRiderDoc(req.user._id);
    riderDoc.isAvailable = isAvailable;
    await riderDoc.save();

    return res.status(200).json({
      message: isAvailable
        ? "You are Online and ready for deliveries"
        : "You are Offline now",
      data: riderDoc,
    });
  } catch (error) {
    console.log("RiderUpdateAvailability error:", error.message);
    next(error);
  }
};

export const RiderUpdateDocuments = async (req, res, next) => {
  try {
    const {
      drivingLicense,
      vehicleRegistrationCertificate,
      insuranceCertificate,
      adharCard,
      panCard,
    } = req.body;

    if (
      !drivingLicense?.trim() ||
      !vehicleRegistrationCertificate?.trim() ||
      !insuranceCertificate?.trim() ||
      !adharCard?.trim() ||
      !panCard?.trim()
    ) {
      const error = new Error("All document fields are required");
      error.statusCode = 400;
      return next(error);
    }

    const riderDoc = await getOrCreateRiderDoc(req.user._id);

    riderDoc.documents = {
      drivingLicense: drivingLicense.trim().toUpperCase(),
      vehicleRegistrationCertificate: vehicleRegistrationCertificate
        .trim()
        .toUpperCase(),
      insuranceCertificate: insuranceCertificate.trim().toUpperCase(),
      adharCard: adharCard.trim(),
      panCard: panCard.trim().toUpperCase(),
    };

    await riderDoc.save();

    return res.status(200).json({
      message: "Rider documents updated successfully",
      data: riderDoc,
    });
  } catch (error) {
    console.log("RiderUpdateDocuments error:", error.message);
    next(error);
  }
};

export const RiderUpdateAddress = async (req, res, next) => {
  try {
    const { address, city, state, pinCode, country, geoLat, geoLon } = req.body;

    if (
      !address?.trim() ||
      !city?.trim() ||
      !state?.trim() ||
      !String(pinCode ?? "").trim() ||
      !country?.trim()
    ) {
      const error = new Error("All address fields are required");
      error.statusCode = 400;
      return next(error);
    }

    const riderDoc = await getOrCreateRiderDoc(req.user._id);

    riderDoc.currentAddress = {
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      pinCode: String(pinCode).trim(),
      country: country.trim(),
    };

    if (geoLat !== undefined || geoLon !== undefined) {
      riderDoc.currentLocation = {
        lat: String(geoLat ?? riderDoc.currentLocation?.lat ?? "").trim(),
        lon: String(geoLon ?? riderDoc.currentLocation?.lon ?? "").trim(),
      };
    }

    await riderDoc.save();

    return res.status(200).json({
      message: "Rider address updated successfully",
      data: riderDoc,
    });
  } catch (error) {
    console.log("RiderUpdateAddress error:", error.message);
    next(error);
  }
};

export const RiderUpdateBankingDetails = async (req, res, next) => {
  try {
    const { bankName, accountNumber, ifscCode } = req.body;

    if (
      !bankName?.trim() ||
      !String(accountNumber ?? "").trim() ||
      !ifscCode?.trim()
    ) {
      const error = new Error("All banking fields are required");
      error.statusCode = 400;
      return next(error);
    }

    const riderDoc = await getOrCreateRiderDoc(req.user._id);

    riderDoc.financialDetails = {
      bankName: bankName.trim(),
      accountNumber: String(accountNumber).trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
    };

    await riderDoc.save();

    return res.status(200).json({
      message: "Banking details updated successfully",
      data: riderDoc,
    });
  } catch (error) {
    console.log("RiderUpdateBankingDetails error:", error.message);
    next(error);
  }
};

export const RiderUpdateCoverPhoto = async (req, res, next) => {
  try {
    if (!req.file) {
      const error = new Error("Please upload a cover image");
      error.statusCode = 400;
      return next(error);
    }

    const riderDoc = await getOrCreateRiderDoc(req.user._id);

    if (riderDoc.coverImage?.publicId) {
      await deleteSingleImage(riderDoc.coverImage);
    }

    const coverImage = await uploadSingleImage(
      req.file,
      `Cravings678/rider/${req.user._id}/coverPhoto`,
    );

    riderDoc.coverImage = coverImage;
    await riderDoc.save();

    return res.status(200).json({
      message: "Cover photo updated successfully",
      data: riderDoc,
    });
  } catch (error) {
    console.log("RiderUpdateCoverPhoto error:", error.message);
    next(error);
  }
};

export const RiderUpdateRiderImages = async (req, res, next) => {
  try {
    const files = req.files;
    if (!files || files.length === 0) {
      const error = new Error("Please upload at least one image");
      error.statusCode = 400;
      return next(error);
    }

    const riderDoc = await getOrCreateRiderDoc(req.user._id);

    if (riderDoc.riderImage?.length > 0) {
      await deleteMultipleImages(riderDoc.riderImage);
    }

    const riderImage = await uploadMultipleImages(
      files,
      `Cravings678/rider/${req.user._id}/riderPhotos`,
    );

    riderDoc.riderImage = riderImage;
    await riderDoc.save();

    return res.status(200).json({
      message: "Rider images updated successfully",
      data: riderDoc,
    });
  } catch (error) {
    console.log("RiderUpdateRiderImages error:", error.message);
    next(error);
  }
};

export const RiderGetDashboardStats = async (req, res, next) => {
  try {
    const riderDoc = await getOrCreateRiderDoc(req.user._id);

    const [assignedOrders, availableCount] = await Promise.all([
      Order.find({ riderId: riderDoc._id })
        .sort({ createdAt: -1 })
        .populate("restaurantId", "restaurantName address city")
        .populate({
          path: "customerId",
          select: "customerId",
          populate: { path: "customerId", select: "fullName phone" },
        }),
      Order.countDocuments({
        $or: [{ riderId: null }, { riderId: { $exists: false } }],
        orderStatus: { $in: AVAILABLE_ORDER_STATUSES },
      }),
    ]);

    const totalAssigned = assignedOrders.length;
    const deliveredOrders = assignedOrders.filter(
      (o) => o.orderStatus === "delivered",
    ).length;
    const activeDeliveries = assignedOrders.filter(
      (o) => !TERMINAL_ORDER_STATUSES.includes(o.orderStatus),
    ).length;
    const totalEarnings = assignedOrders
      .filter((o) => o.orderStatus === "delivered")
      .reduce((sum, o) => sum + (o.billDetails?.deliveryCharge || 0), 0);

    const ratedOrders = assignedOrders.filter((o) => o.riderRating?.rating);
    const totalReviews = ratedOrders.length;
    const recentReviews = ratedOrders
      .sort(
        (a, b) =>
          new Date(b.riderRating?.submittedAt || b.updatedAt) -
          new Date(a.riderRating?.submittedAt || a.updatedAt),
      )
      .slice(0, 5)
      .map((o) => ({
        orderId: o._id,
        customerName: o.customerId?.customerId?.fullName || "Customer",
        rating: o.riderRating.rating,
        feedback: o.riderRating.feedback || "",
        submittedAt: o.riderRating.submittedAt || o.updatedAt,
      }));

    return res.status(200).json({
      message: "Rider dashboard stats fetched successfully",
      data: {
        totalAssigned,
        activeDeliveries,
        deliveredOrders,
        availableOrders: availableCount,
        totalEarnings,
        averageRating: riderDoc.averageRating || 0,
        totalReviews,
        recentReviews,
        isAvailable: riderDoc.isAvailable,
        accountStatus: riderDoc.status,
        recentOrders: assignedOrders.slice(0, 5),
      },
    });
  } catch (error) {
    console.log("RiderGetDashboardStats error:", error.message);
    next(error);
  }
};

export const RiderGetOrders = async (req, res, next) => {
  try {
    const { scope = "assigned", status } = req.query;
    const riderDoc = await getOrCreateRiderDoc(req.user._id);

    let filter;
    if (scope === "available") {
      filter = {
        $or: [{ riderId: null }, { riderId: { $exists: false } }],
        orderStatus: { $in: AVAILABLE_ORDER_STATUSES },
      };
    } else {
      filter = { riderId: riderDoc._id };
      if (status && status !== "all") {
        if (![...RIDER_ORDER_STATUSES, ...AVAILABLE_ORDER_STATUSES].includes(status)) {
          const error = new Error("Invalid order status filter");
          error.statusCode = 400;
          return next(error);
        }
        filter.orderStatus = status;
      }
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate("restaurantId", "restaurantName address city contactDetails")
      .populate({
        path: "customerId",
        select: "customerId",
        populate: { path: "customerId", select: "fullName phone email" },
      });

    return res.status(200).json({
      message: "Orders fetched successfully",
      data: orders,
    });
  } catch (error) {
    console.log("RiderGetOrders error:", error.message);
    next(error);
  }
};

export const RiderAcceptOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      const error = new Error("Invalid order ID");
      error.statusCode = 400;
      return next(error);
    }

    const riderDoc = await getOrCreateRiderDoc(req.user._id);

    const now = new Date();
    const existingOrder = await Order.findOneAndUpdate(
      {
        _id: orderId,
        $or: [{ riderId: null }, { riderId: { $exists: false } }],
        orderStatus: { $in: AVAILABLE_ORDER_STATUSES },
      },
      {
        $set: {
          riderId: riderDoc._id,
          riderAcceptedAt: now,
        },
        $push: {
          statusHistory: {
            status: "riderAssigned",
            note: `Rider ${req.user.fullName} accepted the delivery`,
            updatedBy: "rider",
            timestamp: now,
          },
        },
      },
      { new: true },
    )
      .populate("restaurantId", "restaurantName address city contactDetails")
      .populate({
        path: "customerId",
        select: "customerId",
        populate: { path: "customerId", select: "fullName phone email" },
      });

    if (!existingOrder) {
      const error = new Error("Order is no longer available");
      error.statusCode = 404;
      return next(error);
    }

    return res.status(200).json({
      message:
        existingOrder.orderStatus === "ready"
          ? "Delivery accepted! Parcel is ready for pickup"
          : "Delivery accepted! Waiting for restaurant to mark order ready",
      data: existingOrder,
    });
  } catch (error) {
    console.log("RiderAcceptOrder error:", error.message);
    next(error);
  }
};

export const RiderUpdateOrderStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { orderStatus } = req.body;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      const error = new Error("Invalid order ID");
      error.statusCode = 400;
      return next(error);
    }

    if (!RIDER_ORDER_STATUSES.includes(orderStatus)) {
      const error = new Error("Invalid delivery status");
      error.statusCode = 400;
      return next(error);
    }

    const riderDoc = await getOrCreateRiderDoc(req.user._id);
    const now = new Date();

    const order = await Order.findOne({ _id: orderId, riderId: riderDoc._id });
    if (!order) {
      const error = new Error("Order not found or not assigned to you");
      error.statusCode = 404;
      return next(error);
    }

    if (
      orderStatus === "pickedUp" &&
      !["ready", "pickedUp"].includes(order.orderStatus)
    ) {
      const error = new Error(
        "Order is not ready yet. Wait for the restaurant to mark it ready",
      );
      error.statusCode = 400;
      return next(error);
    }

    const RIDER_NOTES = {
      pickedUp: `Parcel picked up by rider ${req.user.fullName}`,
      onTheWay: "Rider is on the way to delivery location",
      outForDelivery: "Parcel is out for delivery",
      delivered: "Order delivered successfully to customer",
      undeliverable: "Order marked undeliverable by rider",
    };

    order.orderStatus = orderStatus;
    if (orderStatus === "pickedUp" && !order.handedOverToRiderAt) {
      order.handedOverToRiderAt = now;
    }
    if (orderStatus === "delivered") {
      order.deliveredAt = now;
      if (order.paymentDetails?.paymentMethod === "cod") {
        order.paymentDetails.paymentStatus = "completed";
      }
    }

    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({
      status: orderStatus,
      note: RIDER_NOTES[orderStatus] || "",
      updatedBy: "rider",
      timestamp: now,
    });

    await order.save();

    const updatedOrder = await order.populate([
      {
        path: "restaurantId",
        select: "restaurantName address city contactDetails",
      },
      {
        path: "customerId",
        select: "customerId",
        populate: { path: "customerId", select: "fullName phone email" },
      },
    ]);

    if (!updatedOrder) {
      const error = new Error("Order not found or not assigned to you");
      error.statusCode = 404;
      return next(error);
    }

    return res.status(200).json({
      message: "Delivery status updated successfully",
      data: updatedOrder,
    });
  } catch (error) {
    console.log("RiderUpdateOrderStatus error:", error.message);
    next(error);
  }
};
