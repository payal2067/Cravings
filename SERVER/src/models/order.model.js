import mongoose from "mongoose";

const OrderSchema = mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "restaurant",
      required: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "customer",
      required: true,
    },
    riderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "rider",
      required: false,
    },
    orderItems: {
      type: [
        {
          itemId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "menuItem",
            required: true,
          },
          quantity: { type: Number, required: true },
        },
      ],
    },
    orderStatus: {
      type: String,
      enum: [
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
      ],
      default: "pending",
    },
    riderAcceptedAt: {
      type: Date,
    },
    handedOverToRiderAt: {
      type: Date,
    },
    deliveredAt: {
      type: Date,
    },
    statusHistory: {
      type: [
        {
          status: { type: String, required: true },
          note: { type: String, default: "" },
          updatedBy: {
            type: String,
            enum: ["customer", "restaurant", "rider", "admin", "system"],
            default: "system",
          },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
    },
    restaurantRating: {
      type: {
        rating: { type: Number, min: 1, max: 5 },
        feedback: { type: String, trim: true, maxlength: 500, default: "" },
        submittedAt: { type: Date },
      },
    },
    riderRating: {
      type: {
        rating: { type: Number, min: 1, max: 5 },
        feedback: { type: String, trim: true, maxlength: 500, default: "" },
        submittedAt: { type: Date },
      },
    },
    billDetails: {
      type: {
        totalAmount: { type: Number, required: true },
        platformFee: { type: Number, required: true },
        convenienceFee: { type: Number, required: true },
        taxAmount: { type: Number, required: true },
        deliveryCharge: { type: Number, required: true },
        discountAmount: { type: Number, required: true },
        finalAmount: { type: Number, required: true },
      },
    },
    deliveryAddress: {
      type: {
        name: { type: String, required: true },
        address: { type: String, required: true },
        city: { type: String, required: true },
        state: { type: String, required: true },
        pinCode: { type: String, required: true },
        country: { type: String, required: true },
        geolocation: {
          type: {
            lat: {
              type: String,
            },
            lon: {
              type: String,
            },
          },
        },
      },
    },
    paymentDetails: {
      type: {
        paymentMethod: {
          type: String,
          enum: ["card", "upi", "cod"],
          default: "cod",
        },
        paymentStatus: {
          type: String,
          enum: ["pending", "completed", "failed"],
          default: "pending",
        },
        razorpayOrderId: {
          type: String,
        },
        razorpayPaymentId: {
          type: String,
        },
        razorpaySignature: {
          type: String,
        },
        paidAt: {
          type: Date,
        },
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        if (ret.paymentDetails) {
          delete ret.paymentDetails.razorpaySignature;
        }
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        if (ret.paymentDetails) {
          delete ret.paymentDetails.razorpaySignature;
        }
        return ret;
      },
    },
  },
);
const Order = mongoose.model("order", OrderSchema);

export default Order;
