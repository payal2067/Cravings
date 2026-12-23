import mongoose from "mongoose";
import Customer from "../models/customer.model.js";
import Order from "../models/order.model.js";
import Restaurant from "../models/restaurant.model.js";
import Rider from "../models/rider.model.js";
import Menu from "../models/menu.model.js";
import {
  isRazorpayConfigured,
  getRazorpayKeyId,
  createRazorpayOrder,
  fetchRazorpayPayment,
  verifyRazorpaySignature,
} from "../config/razorpay.config.js";

const PAYMENT_METHODS = ["card", "upi", "cod"];
const PLATFORM_FEE = 5;
const CONVENIENCE_FEE = 0;
const DELIVERY_CHARGE = 30;
const FREE_DELIVERY_THRESHOLD = 499;
const TAX_RATE = 0.05;

const ADDRESS_TYPES = ["home", "work", "other"];
const TERMINAL_ORDER_STATUSES = [
  "delivered",
  "cancelled",
  "failed",
  "rejected",
  "undeliverable",
];

const normalizeAddress = (body) => {
  const name = body?.name?.trim();
  const address = body?.address?.trim();
  const city = body?.city?.trim();
  const state = body?.state?.trim();
  const pinCode = String(body?.pinCode ?? "").trim();
  const country = body?.country?.trim();
  const addressType = body?.addressType || "home";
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

const getOrCreateCustomerDoc = async (userId) => {
  let customerDoc = await Customer.findOne({ customerId: userId });
  if (!customerDoc) {
    customerDoc = await Customer.create({
      customerId: userId,
      addressBook: [],
      isActive: true,
      status: "verified",
    });
  }
  return customerDoc;
};

export const CustomerGetData = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const requestedId = req.query.id;

    if (requestedId && currentUser._id.toString() !== requestedId) {
      const error = new Error("Unauthorized Access");
      error.statusCode = 403;
      return next(error);
    }

    const customerData = await getOrCreateCustomerDoc(currentUser._id);

    res.status(200).json({
      message: "Customer fetched successfully",
      data: customerData,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const CustomerUpdateProfile = async (req, res, next) => {
  try {
    const customerDoc = await getOrCreateCustomerDoc(req.user._id);

    if (typeof req.body?.isActive === "boolean") {
      customerDoc.isActive = req.body.isActive;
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
      customerDoc.addressBook = normalized;
    }

    await customerDoc.save();

    res.status(200).json({
      message: "Customer profile updated successfully",
      data: customerDoc,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const CustomerAddAddress = async (req, res, next) => {
  try {
    const result = normalizeAddress(req.body);
    if (result.error) {
      const error = new Error(result.error);
      error.statusCode = 400;
      return next(error);
    }

    const customerDoc = await getOrCreateCustomerDoc(req.user._id);

    if (result.data.isDefault || customerDoc.addressBook.length === 0) {
      customerDoc.addressBook.forEach((addr) => {
        addr.isDefault = false;
      });
      result.data.isDefault = true;
    }

    customerDoc.addressBook.push(result.data);
    await customerDoc.save();

    res.status(201).json({
      message: "Address added successfully",
      data: customerDoc,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const CustomerUpdateAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;
    const result = normalizeAddress(req.body);
    if (result.error) {
      const error = new Error(result.error);
      error.statusCode = 400;
      return next(error);
    }

    const customerDoc = await getOrCreateCustomerDoc(req.user._id);
    const targetAddress = customerDoc.addressBook.id(addressId);
    if (!targetAddress) {
      const error = new Error("Address not found");
      error.statusCode = 404;
      return next(error);
    }

    if (result.data.isDefault) {
      customerDoc.addressBook.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    targetAddress.set(result.data);
    await customerDoc.save();

    res.status(200).json({
      message: "Address updated successfully",
      data: customerDoc,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const CustomerDeleteAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;
    const customerDoc = await getOrCreateCustomerDoc(req.user._id);
    const targetAddress = customerDoc.addressBook.id(addressId);
    if (!targetAddress) {
      const error = new Error("Address not found");
      error.statusCode = 404;
      return next(error);
    }

    const wasDefault = targetAddress.isDefault;
    targetAddress.deleteOne();

    if (wasDefault && customerDoc.addressBook.length > 0) {
      customerDoc.addressBook[0].isDefault = true;
    }

    await customerDoc.save();

    res.status(200).json({
      message: "Address deleted successfully",
      data: customerDoc,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const CustomerGetOrders = async (req, res, next) => {
  try {
    const customerDoc = await Customer.findOne({ customerId: req.user._id });
    if (!customerDoc) {
      return res.status(200).json({
        message: "Orders fetched successfully",
        data: [],
      });
    }

    const orders = await Order.find({ customerId: customerDoc._id })
      .sort({ createdAt: -1 })
      .populate("restaurantId", "restaurantName city coverImage")
      .populate({
        path: "riderId",
        select: "riderId vehicleDetails",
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

export const CustomerGetDashboardStats = async (req, res, next) => {
  try {
    const customerDoc = await getOrCreateCustomerDoc(req.user._id);
    const orders = await Order.find({ customerId: customerDoc._id })
      .sort({ createdAt: -1 })
      .populate("restaurantId", "restaurantName city coverImage")
      .populate({
        path: "riderId",
        select: "riderId vehicleDetails",
        populate: { path: "riderId", select: "fullName phone" },
      });

    const totalOrders = orders.length;
    const deliveredOrders = orders.filter(
      (o) => o.orderStatus === "delivered",
    ).length;
    const activeOrders = orders.filter(
      (o) => !TERMINAL_ORDER_STATUSES.includes(o.orderStatus),
    ).length;
    const totalSpent = orders
      .filter((o) => !["cancelled", "failed", "rejected"].includes(o.orderStatus))
      .reduce((sum, o) => sum + (o.billDetails?.finalAmount || 0), 0);

    res.status(200).json({
      message: "Customer dashboard stats fetched successfully",
      data: {
        totalOrders,
        activeOrders,
        deliveredOrders,
        totalSpent,
        savedAddresses: customerDoc.addressBook?.length || 0,
        accountStatus: customerDoc.status,
        recentOrders: orders.slice(0, 5),
      },
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

const prepareVerifiedOrderPayload = async (body) => {
  const {
    restaurantId,
    items,
    deliveryAddress,
    paymentMethod = "cod",
  } = body || {};

  if (!restaurantId || !mongoose.Types.ObjectId.isValid(restaurantId)) {
    const error = new Error("Valid restaurant is required");
    error.statusCode = 400;
    throw error;
  }

  if (!Array.isArray(items) || items.length === 0) {
    const error = new Error("Cart is empty. Add at least one item");
    error.statusCode = 400;
    throw error;
  }

  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    const error = new Error("Invalid payment method");
    error.statusCode = 400;
    throw error;
  }

  const addrName = deliveryAddress?.name?.trim();
  const addrLine = deliveryAddress?.address?.trim();
  const addrCity = deliveryAddress?.city?.trim();
  const addrState = deliveryAddress?.state?.trim();
  const addrPinCode = String(deliveryAddress?.pinCode ?? "").trim();
  const addrCountry = deliveryAddress?.country?.trim() || "India";

  if (!addrName || !addrLine || !addrCity || !addrState || !addrPinCode) {
    const error = new Error("Complete delivery address is required");
    error.statusCode = 400;
    throw error;
  }

  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant) {
    const error = new Error("Restaurant not found");
    error.statusCode = 404;
    throw error;
  }

  const menuDoc = await Menu.findOne({ restaurantId });
  if (!menuDoc) {
    const error = new Error("Menu not found for this restaurant");
    error.statusCode = 404;
    throw error;
  }

  const qtyByItemId = new Map();
  for (const rawItem of items) {
    const itemId = String(rawItem?.itemId ?? "");
    const quantity = Number(rawItem?.quantity);

    if (
      !mongoose.Types.ObjectId.isValid(itemId) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 50
    ) {
      const error = new Error("Invalid item or quantity in cart");
      error.statusCode = 400;
      throw error;
    }

    qtyByItemId.set(itemId, (qtyByItemId.get(itemId) || 0) + quantity);
  }

  let totalAmount = 0;
  const verifiedOrderItems = [];

  for (const [itemId, quantity] of qtyByItemId.entries()) {
    const menuItem = menuDoc.menuItems.id(itemId);
    if (!menuItem || menuItem.isDeleted) {
      const error = new Error("One or more items are no longer available");
      error.statusCode = 400;
      throw error;
    }
    if (menuItem.status !== "available") {
      const error = new Error(
        `'${menuItem.itemName}' is currently unavailable`,
      );
      error.statusCode = 400;
      throw error;
    }

    totalAmount += Number(menuItem.price) * quantity;
    verifiedOrderItems.push({ itemId: menuItem._id, quantity });
  }

  const roundedSubtotal = Number(totalAmount.toFixed(2));
  const deliveryCharge =
    roundedSubtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_CHARGE;
  const taxAmount = Number((roundedSubtotal * TAX_RATE).toFixed(2));
  const discountAmount = 0;
  const finalAmount = Number(
    (
      roundedSubtotal +
      PLATFORM_FEE +
      CONVENIENCE_FEE +
      taxAmount +
      deliveryCharge -
      discountAmount
    ).toFixed(2),
  );

  return {
    restaurant,
    verifiedOrderItems,
    paymentMethod,
    billDetails: {
      totalAmount: roundedSubtotal,
      platformFee: PLATFORM_FEE,
      convenienceFee: CONVENIENCE_FEE,
      taxAmount,
      deliveryCharge,
      discountAmount,
      finalAmount,
    },
    deliveryAddress: {
      name: addrName,
      address: addrLine,
      city: addrCity,
      state: addrState,
      pinCode: addrPinCode,
      country: addrCountry,
      geolocation: {
        lat: String(deliveryAddress?.geolocation?.lat ?? "").trim(),
        lon: String(deliveryAddress?.geolocation?.lon ?? "").trim(),
      },
    },
  };
};

export const CustomerPlaceOrder = async (req, res, next) => {
  try {
    const {
      restaurant,
      verifiedOrderItems,
      paymentMethod,
      billDetails,
      deliveryAddress,
    } = await prepareVerifiedOrderPayload(req.body);

    const customerDoc = await getOrCreateCustomerDoc(req.user._id);

    const newOrder = await Order.create({
      restaurantId: restaurant._id,
      customerId: customerDoc._id,
      orderItems: verifiedOrderItems,
      orderStatus: "pending",
      billDetails,
      deliveryAddress,
      paymentDetails: {
        paymentMethod,
        paymentStatus: "pending",
      },
      statusHistory: [
        {
          status: "pending",
          note:
            paymentMethod === "cod"
              ? "Order placed with Cash on Delivery"
              : "Order placed by customer",
          updatedBy: "customer",
          timestamp: new Date(),
        },
      ],
    });

    await newOrder.populate("restaurantId", "restaurantName city coverImage");

    return res.status(201).json({
      message: "Order placed successfully!",
      data: newOrder,
    });
  } catch (error) {
    console.log("CustomerPlaceOrder error:", error.message);
    next(error);
  }
};

export const CustomerGetRazorpayConfig = async (req, res, next) => {
  try {
    return res.status(200).json({
      data: {
        configured: isRazorpayConfigured(),
        keyId: isRazorpayConfigured() ? getRazorpayKeyId() : null,
      },
    });
  } catch (error) {
    console.log("CustomerGetRazorpayConfig error:", error.message);
    next(error);
  }
};

export const CustomerCreateRazorpayOrder = async (req, res, next) => {
  try {
    if (!isRazorpayConfigured()) {
      const error = new Error(
        "Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in SERVER/.env and restart the server.",
      );
      error.statusCode = 503;
      return next(error);
    }

    const { restaurant, billDetails, paymentMethod } =
      await prepareVerifiedOrderPayload({
        ...req.body,
        paymentMethod: req.body?.paymentMethod === "card" ? "card" : "upi",
      });

    const amountInPaise = Math.round(billDetails.finalAmount * 100);
    if (amountInPaise < 100) {
      const error = new Error("Order amount must be at least ₹1 for online payment");
      error.statusCode = 400;
      return next(error);
    }

    const razorpayOrder = await createRazorpayOrder({
      amountInPaise,
      currency: "INR",
      receipt: `crv_${Date.now()}`,
      notes: {
        restaurantId: restaurant._id.toString(),
        restaurantName: restaurant.restaurantName || "",
        userId: req.user._id.toString(),
        paymentMethod,
      },
    });

    return res.status(200).json({
      message: "Razorpay order created successfully",
      data: {
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: getRazorpayKeyId(),
        billDetails,
        restaurantName: restaurant.restaurantName || "Cravings",
      },
    });
  } catch (error) {
    console.log("CustomerCreateRazorpayOrder error:", error.message);
    next(error);
  }
};

export const CustomerVerifyRazorpayPayment = async (req, res, next) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      restaurantId,
      items,
      deliveryAddress,
      paymentMethod = "upi",
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      const error = new Error("Incomplete Razorpay payment response");
      error.statusCode = 400;
      return next(error);
    }

    const isSignatureValid = verifyRazorpaySignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!isSignatureValid) {
      const error = new Error("Payment signature verification failed");
      error.statusCode = 400;
      return next(error);
    }

    const existingOrder = await Order.findOne({
      "paymentDetails.razorpayPaymentId": razorpay_payment_id,
    }).populate("restaurantId", "restaurantName city coverImage");

    if (existingOrder) {
      return res.status(200).json({
        message: "Order already verified and placed",
        data: existingOrder,
      });
    }

    const { restaurant, verifiedOrderItems, billDetails, deliveryAddress: cleanAddress } =
      await prepareVerifiedOrderPayload({
        restaurantId,
        items,
        deliveryAddress,
        paymentMethod: paymentMethod === "card" ? "card" : "upi",
      });

    const payment = await fetchRazorpayPayment(razorpay_payment_id);
    const expectedAmount = Math.round(billDetails.finalAmount * 100);

    if (
      payment.order_id !== razorpay_order_id ||
      payment.currency !== "INR" ||
      Number(payment.amount) !== expectedAmount ||
      !["captured", "authorized"].includes(payment.status)
    ) {
      const error = new Error("Razorpay payment validation failed");
      error.statusCode = 400;
      return next(error);
    }

    const resolvedMethod =
      payment.method === "card" || payment.method === "upi"
        ? payment.method
        : paymentMethod === "card"
          ? "card"
          : "upi";

    const customerDoc = await getOrCreateCustomerDoc(req.user._id);
    const now = new Date();

    const newOrder = await Order.create({
      restaurantId: restaurant._id,
      customerId: customerDoc._id,
      orderItems: verifiedOrderItems,
      orderStatus: "pending",
      billDetails,
      deliveryAddress: cleanAddress,
      paymentDetails: {
        paymentMethod: resolvedMethod,
        paymentStatus: "completed",
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        paidAt: now,
      },
      statusHistory: [
        {
          status: "pending",
          note: `Order placed & paid via Razorpay (${resolvedMethod.toUpperCase()} - ${razorpay_payment_id})`,
          updatedBy: "customer",
          timestamp: now,
        },
      ],
    });

    await newOrder.populate("restaurantId", "restaurantName city coverImage");

    return res.status(201).json({
      message: "Payment verified and order placed successfully!",
      data: newOrder,
    });
  } catch (error) {
    console.log("CustomerVerifyRazorpayPayment error:", error.message);
    next(error);
  }
};

export const CustomerCancelOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      const error = new Error("Invalid order ID");
      error.statusCode = 400;
      return next(error);
    }

    const customerDoc = await Customer.findOne({ customerId: req.user._id });
    if (!customerDoc) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      return next(error);
    }

    const order = await Order.findOne({
      _id: orderId,
      customerId: customerDoc._id,
    });

    if (!order) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      return next(error);
    }

    if (!["pending", "accepted"].includes(order.orderStatus)) {
      const error = new Error(
        `Order cannot be cancelled once it is '${order.orderStatus}'`,
      );
      error.statusCode = 400;
      return next(error);
    }

    const isPaidOnline =
      order.paymentDetails?.paymentStatus === "completed" &&
      order.paymentDetails?.paymentMethod !== "cod";

    order.orderStatus = "cancelled";
    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({
      status: "cancelled",
      note: isPaidOnline
        ? "Order cancelled by customer (refund will be processed separately)"
        : "Order cancelled by customer",
      updatedBy: "customer",
      timestamp: new Date(),
    });

    await order.save();

    await order.populate([
      { path: "restaurantId", select: "restaurantName city coverImage" },
      {
        path: "riderId",
        select: "riderId vehicleDetails",
        populate: { path: "riderId", select: "fullName phone" },
      },
    ]);

    return res.status(200).json({
      message: isPaidOnline
        ? "Order cancelled. Refund will be processed separately."
        : "Order cancelled successfully",
      data: order,
    });
  } catch (error) {
    console.log("CustomerCancelOrder error:", error.message);
    next(error);
  }
};

const parseRatingValue = (raw) => {
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    return NaN;
  }
  return num;
};

export const CustomerSubmitOrderFeedback = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const {
      restaurantRating,
      restaurantFeedback = "",
      riderRating,
      riderFeedback = "",
    } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      const error = new Error("Invalid order ID");
      error.statusCode = 400;
      return next(error);
    }

    const customerDoc = await Customer.findOne({ customerId: req.user._id });
    if (!customerDoc) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      return next(error);
    }

    const order = await Order.findOne({
      _id: orderId,
      customerId: customerDoc._id,
    });
    if (!order) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      return next(error);
    }

    if (order.orderStatus !== "delivered") {
      const error = new Error(
        "Feedback can only be submitted after the order is delivered",
      );
      error.statusCode = 400;
      return next(error);
    }

    const parsedRestRating = parseRatingValue(restaurantRating);
    const parsedRiderRating = parseRatingValue(riderRating);

    if (Number.isNaN(parsedRestRating) || Number.isNaN(parsedRiderRating)) {
      const error = new Error("Ratings must be whole numbers between 1 and 5");
      error.statusCode = 400;
      return next(error);
    }

    const cleanRestFeedback = String(restaurantFeedback ?? "").trim();
    const cleanRiderFeedback = String(riderFeedback ?? "").trim();

    if (cleanRestFeedback.length > 500 || cleanRiderFeedback.length > 500) {
      const error = new Error("Feedback must be 500 characters or fewer");
      error.statusCode = 400;
      return next(error);
    }

    let updatedSomething = false;
    const now = new Date();

    if (parsedRestRating !== null) {
      if (order.restaurantRating?.rating) {
        const error = new Error(
          "Restaurant feedback has already been submitted for this order",
        );
        error.statusCode = 400;
        return next(error);
      }
      order.rating = parsedRestRating;
      order.restaurantRating = {
        rating: parsedRestRating,
        feedback: cleanRestFeedback,
        submittedAt: now,
      };
      updatedSomething = true;
    }

    if (parsedRiderRating !== null) {
      if (!order.riderId) {
        const error = new Error("No rider is assigned to this order");
        error.statusCode = 400;
        return next(error);
      }
      if (order.riderRating?.rating) {
        const error = new Error(
          "Rider feedback has already been submitted for this order",
        );
        error.statusCode = 400;
        return next(error);
      }
      order.riderRating = {
        rating: parsedRiderRating,
        feedback: cleanRiderFeedback,
        submittedAt: now,
      };
      updatedSomething = true;
    }

    if (!updatedSomething) {
      const error = new Error(
        "Please provide a rating for the restaurant or rider",
      );
      error.statusCode = 400;
      return next(error);
    }

    await order.save();

    if (parsedRestRating !== null && order.restaurantId) {
      const [agg] = await Order.aggregate([
        {
          $match: {
            restaurantId: order.restaurantId,
            "restaurantRating.rating": { $gte: 1, $lte: 5 },
          },
        },
        {
          $group: {
            _id: null,
            avg: { $avg: "$restaurantRating.rating" },
          },
        },
      ]);
      if (agg?.avg !== undefined) {
        await Restaurant.findByIdAndUpdate(order.restaurantId, {
          averageRating: Number(agg.avg.toFixed(1)),
        });
      }
    }

    if (parsedRiderRating !== null && order.riderId) {
      const [agg] = await Order.aggregate([
        {
          $match: {
            riderId: order.riderId,
            "riderRating.rating": { $gte: 1, $lte: 5 },
          },
        },
        {
          $group: {
            _id: null,
            avg: { $avg: "$riderRating.rating" },
          },
        },
      ]);
      if (agg?.avg !== undefined) {
        await Rider.findByIdAndUpdate(order.riderId, {
          averageRating: Number(agg.avg.toFixed(1)),
        });
      }
    }

    await order.populate([
      { path: "restaurantId", select: "restaurantName city coverImage" },
      {
        path: "riderId",
        select: "riderId vehicleDetails",
        populate: { path: "riderId", select: "fullName phone" },
      },
    ]);

    return res.status(200).json({
      message: "Thank you for your feedback!",
      data: order,
    });
  } catch (error) {
    console.log("CustomerSubmitOrderFeedback error:", error.message);
    next(error);
  }
};
