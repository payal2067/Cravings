import mongoose from "mongoose";
import Admin from "../models/admin.model.js";
import User from "../models/user.model.js";
import Restaurant from "../models/restaurant.model.js";
import Rider from "../models/rider.model.js";
import Order from "../models/order.model.js";
import Contact from "../models/contact.model.js";

const ORDER_STATUSES = [
  "pending",
  "accepted",
  "preparing",
  "ready",
  "pickedUp",
  "onTheWay",
  "outForDelivery",
  "undeliverable",
  "delivered",
  "cancelled",
  "failed",
  "rejected",
];

const RESTAURANT_STATUSES = ["active", "inactive", "blocked"];
const ADDRESS_TYPES = ["home", "work", "other"];

const normalizeAddress = (body) => {
  const name = body?.name?.trim();
  const address = body?.address?.trim();
  const city = body?.city?.trim();
  const state = body?.state?.trim();
  const pinCode = String(body?.pinCode ?? "").trim();
  const country = body?.country?.trim();
  const addressType = body?.addressType || "work";
  const isDefault = Boolean(body?.isDefault);
  const lat = String(body?.geolocation?.lat ?? body?.geoLat ?? "").trim();
  const lon = String(body?.geolocation?.lon ?? body?.geoLon ?? "").trim();

  if (!name || !address || !city || !state || !pinCode || !country) {
    return { error: "All address fields are required" };
  }

  if (!ADDRESS_TYPES.includes(addressType)) {
    return { error: "Invalid address type" };
  }

  return {
    data: {
      name,
      address,
      city,
      state,
      pinCode,
      country,
      addressType,
      isDefault,
      geolocation: { lat, lon },
    },
  };
};

const getOrCreateAdminDoc = async (userId) => {
  let adminDoc = await Admin.findOne({ adminId: userId });
  if (!adminDoc) {
    adminDoc = await Admin.create({
      adminId: userId,
      addressBook: [],
      isActive: true,
      status: "verified",
    });
  }
  return adminDoc;
};

export const AdminGetData = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const requestedId = req.query.id;

    if (requestedId && currentUser._id.toString() !== requestedId) {
      const error = new Error("Unauthorized Access");
      error.statusCode = 403;
      return next(error);
    }

    const adminData = await getOrCreateAdminDoc(currentUser._id);

    res.status(200).json({
      message: "Admin fetched successfully",
      data: adminData,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminUpdateProfile = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const adminDoc = await getOrCreateAdminDoc(currentUser._id);

    if (typeof req.body?.isActive === "boolean") {
      adminDoc.isActive = req.body.isActive;
    }

    if (Array.isArray(req.body?.addressBook)) {
      const normalized = [];
      for (const item of req.body.addressBook) {
        const result = normalizeAddress(item);
        if (result.error) {
          const error = new Error(result.error);
          error.statusCode = 400;
          return next(error);
        }
        normalized.push(result.data);
      }
      adminDoc.addressBook = normalized;
    }

    await adminDoc.save();

    res.status(200).json({
      message: "Admin profile updated successfully",
      data: adminDoc,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminAddAddress = async (req, res, next) => {
  try {
    const result = normalizeAddress(req.body);
    if (result.error) {
      const error = new Error(result.error);
      error.statusCode = 400;
      return next(error);
    }

    const adminDoc = await getOrCreateAdminDoc(req.user._id);

    if (result.data.isDefault || adminDoc.addressBook.length === 0) {
      adminDoc.addressBook.forEach((addr) => {
        addr.isDefault = false;
      });
      result.data.isDefault = true;
    }

    adminDoc.addressBook.push(result.data);
    await adminDoc.save();

    res.status(201).json({
      message: "Address added successfully",
      data: adminDoc,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminUpdateAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;
    const result = normalizeAddress(req.body);
    if (result.error) {
      const error = new Error(result.error);
      error.statusCode = 400;
      return next(error);
    }

    const adminDoc = await getOrCreateAdminDoc(req.user._id);
    const targetAddress = adminDoc.addressBook.id(addressId);
    if (!targetAddress) {
      const error = new Error("Address not found");
      error.statusCode = 404;
      return next(error);
    }

    if (result.data.isDefault) {
      adminDoc.addressBook.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    targetAddress.set(result.data);
    await adminDoc.save();

    res.status(200).json({
      message: "Address updated successfully",
      data: adminDoc,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminDeleteAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;
    const adminDoc = await getOrCreateAdminDoc(req.user._id);
    const targetAddress = adminDoc.addressBook.id(addressId);
    if (!targetAddress) {
      const error = new Error("Address not found");
      error.statusCode = 404;
      return next(error);
    }

    const wasDefault = targetAddress.isDefault;
    targetAddress.deleteOne();

    if (wasDefault && adminDoc.addressBook.length > 0) {
      adminDoc.addressBook[0].isDefault = true;
    }

    await adminDoc.save();

    res.status(200).json({
      message: "Address deleted successfully",
      data: adminDoc,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminGetDashboardStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalCustomers,
      totalRestaurants,
      totalRiders,
      totalOrders,
      pendingOrders,
      deliveredOrders,
      revenueResult,
      recentOrders,
      restaurants,
      recentContacts,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ userType: "customer" }),
      Restaurant.countDocuments(),
      Rider.countDocuments(),
      Order.countDocuments(),
      Order.countDocuments({ orderStatus: "pending" }),
      Order.countDocuments({ orderStatus: "delivered" }),
      Order.aggregate([
        { $match: { orderStatus: { $nin: ["cancelled", "failed", "rejected"] } } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: { $ifNull: ["$billDetails.finalAmount", 0] } },
          },
        },
      ]),
      Order.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("restaurantId", "restaurantName city")
        .populate({
          path: "customerId",
          select: "customerId",
          populate: { path: "customerId", select: "fullName email" },
        }),
      Restaurant.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("managerId", "fullName email phone"),
      Contact.find().sort({ createdAt: -1 }).limit(5),
    ]);

    res.status(200).json({
      message: "Admin dashboard stats fetched successfully",
      data: {
        totalUsers,
        totalCustomers,
        totalRestaurants,
        totalRiders,
        totalOrders,
        pendingOrders,
        deliveredOrders,
        totalRevenue: revenueResult[0]?.totalRevenue || 0,
        recentOrders,
        restaurants,
        recentContacts,
      },
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminGetAllOrders = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};

    if (status && status !== "all") {
      if (!ORDER_STATUSES.includes(status)) {
        const error = new Error("Invalid order status filter");
        error.statusCode = 400;
        return next(error);
      }
      filter.orderStatus = status;
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate("restaurantId", "restaurantName city")
      .populate({
        path: "customerId",
        select: "customerId",
        populate: { path: "customerId", select: "fullName email phone" },
      })
      .populate({
        path: "riderId",
        select: "riderId",
        populate: { path: "riderId", select: "fullName phone" },
      });

    res.status(200).json({
      message: "Orders fetched successfully",
      data: orders,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminUpdateOrderStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { orderStatus } = req.body;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      const error = new Error("Invalid order ID");
      error.statusCode = 400;
      return next(error);
    }

    if (!ORDER_STATUSES.includes(orderStatus)) {
      const error = new Error("Invalid order status");
      error.statusCode = 400;
      return next(error);
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      orderId,
      { orderStatus },
      { new: true },
    )
      .populate("restaurantId", "restaurantName city")
      .populate({
        path: "customerId",
        select: "customerId",
        populate: { path: "customerId", select: "fullName email phone" },
      });

    if (!updatedOrder) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({
      message: "Order status updated successfully",
      data: updatedOrder,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminUpdateRestaurantStatus = async (req, res, next) => {
  try {
    const { restaurantId } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
      const error = new Error("Invalid restaurant ID");
      error.statusCode = 400;
      return next(error);
    }

    if (!RESTAURANT_STATUSES.includes(status)) {
      const error = new Error("Invalid restaurant status");
      error.statusCode = 400;
      return next(error);
    }

    const restaurant = await Restaurant.findByIdAndUpdate(
      restaurantId,
      { status },
      { new: true },
    ).populate("managerId", "fullName email phone");

    if (!restaurant) {
      const error = new Error("Restaurant not found");
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({
      message: "Restaurant status updated successfully",
      data: restaurant,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminGetAllUsers = async (req, res, next) => {
  try {
    const users = await User.find()
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({
      message: "Users fetched successfully",
      data: users,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const AdminGetContacts = async (req, res, next) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 });

    res.status(200).json({
      message: "Contacts fetched successfully",
      data: contacts,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};
