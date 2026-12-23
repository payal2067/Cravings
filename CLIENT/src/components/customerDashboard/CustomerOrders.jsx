import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaSearch, FaSyncAlt } from "react-icons/fa";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../Loader";
import NoDataFound from "../NoDataFound";
import OrderTrackingTimeline from "../common/OrderTrackingTimeline";
import {
  StarRatingInput,
  FeedbackSummaryCard,
} from "../common/RatingWidgets";

const STATUS_BADGE = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-sky-100 text-sky-800",
  preparing: "bg-indigo-100 text-indigo-800",
  ready: "bg-cyan-100 text-cyan-800",
  pickedUp: "bg-blue-100 text-blue-800",
  onTheWay: "bg-blue-100 text-blue-800",
  outForDelivery: "bg-purple-100 text-purple-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
  failed: "bg-red-100 text-red-800",
  rejected: "bg-red-100 text-red-800",
  undeliverable: "bg-gray-200 text-gray-800",
};

const STATUS_LABELS = {
  all: "All Statuses",
  pending: "Pending",
  accepted: "Accepted",
  preparing: "Preparing",
  ready: "Ready",
  pickedUp: "Picked Up",
  onTheWay: "On the Way",
  outForDelivery: "Out for Delivery",
  delivered: "Delivered",
  rejected: "Rejected",
  cancelled: "Cancelled",
  failed: "Failed",
  undeliverable: "Undeliverable",
};

const FILTER_OPTIONS = [
  "all",
  "pending",
  "accepted",
  "preparing",
  "ready",
  "pickedUp",
  "outForDelivery",
  "delivered",
  "rejected",
  "cancelled",
];

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatDate = (dateStr) =>
  dateStr
    ? new Date(dateStr).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

const CustomerOrders = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const [ratingOrderId, setRatingOrderId] = useState(null);
  const [submittingFeedbackId, setSubmittingFeedbackId] = useState(null);
  const [feedbackDraft, setFeedbackDraft] = useState({
    restaurantRating: 0,
    restaurantFeedback: "",
    riderRating: 0,
    riderFeedback: "",
  });

  const fetchOrders = useCallback(async ({ silent = false } = {}) => {
    try {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);
      const res = await api.get("/customer/orders");
      setOrders(res.data?.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to load orders";
      if (!silent) {
        setError(msg);
        toast.error(msg);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchOrders();
    });
    const timer = setInterval(() => {
      fetchOrders({ silent: true });
    }, 12000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [fetchOrders]);

  const handleCancelOrder = async (orderId) => {
    try {
      setCancellingOrderId(orderId);
      const res = await api.patch(`/customer/orders/${orderId}/cancel`);
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? res.data.data : o)),
      );
      toast.success(res.data?.message || "Order cancelled successfully");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to cancel order");
    } finally {
      setCancellingOrderId(null);
    }
  };

  const openRatingForm = (orderId) => {
    setRatingOrderId((prev) => (prev === orderId ? null : orderId));
    setFeedbackDraft({
      restaurantRating: 0,
      restaurantFeedback: "",
      riderRating: 0,
      riderFeedback: "",
    });
  };

  const handleSubmitFeedback = async (order) => {
    const canRateRestaurant = !order.restaurantRating?.rating;
    const canRateRider = Boolean(order.riderId) && !order.riderRating?.rating;

    const payload = {};
    if (canRateRestaurant && feedbackDraft.restaurantRating > 0) {
      payload.restaurantRating = feedbackDraft.restaurantRating;
      payload.restaurantFeedback = feedbackDraft.restaurantFeedback.trim();
    }
    if (canRateRider && feedbackDraft.riderRating > 0) {
      payload.riderRating = feedbackDraft.riderRating;
      payload.riderFeedback = feedbackDraft.riderFeedback.trim();
    }

    if (!payload.restaurantRating && !payload.riderRating) {
      toast.error("Please select at least one star rating before submitting");
      return;
    }

    try {
      setSubmittingFeedbackId(order._id);
      const res = await api.post(
        `/customer/orders/${order._id}/feedback`,
        payload,
      );
      setOrders((prev) =>
        prev.map((o) => (o._id === order._id ? res.data.data : o)),
      );
      toast.success(res.data?.message || "Thank you for your feedback!");
      setRatingOrderId(null);
      setFeedbackDraft({
        restaurantRating: 0,
        restaurantFeedback: "",
        riderRating: 0,
        riderFeedback: "",
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to submit feedback");
    } finally {
      setSubmittingFeedbackId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const statusMatch =
        statusFilter === "all" || order.orderStatus === statusFilter;
      if (!statusMatch) return false;
      if (!q) return true;
      const idMatch = order._id?.toLowerCase().includes(q);
      const restMatch = order.restaurantId?.restaurantName
        ?.toLowerCase()
        .includes(q);
      return idMatch || restMatch;
    });
  }, [orders, searchQuery, statusFilter]);

  return (
    <div className="overflow-y-auto h-full p-2 space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-(--color-base-content)">
              My Orders
            </h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">
              Live Auto-Refresh
            </span>
          </div>
          <p className="text-sm text-(--color-secondary)">
            Track restaurant preparation, rider assignment, and parcel delivery
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <FaSearch className="absolute left-3 top-2.5 text-(--color-secondary) text-xs" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order ID or restaurant..."
              className="pl-8 pr-3 py-1.5 rounded border border-(--color-base-300) bg-white text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded border border-(--color-base-300) bg-white text-sm capitalize focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
          >
            {FILTER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {STATUS_LABELS[opt] || opt}
              </option>
            ))}
          </select>

          <button
            onClick={() => fetchOrders()}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-(--color-primary) text-(--color-primary) text-sm hover:bg-(--color-primary) hover:text-(--color-primary-content) disabled:opacity-50"
          >
            <FaSyncAlt className={isRefreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {isLoading ? (
        <Loader height="260px" width="100%" />
      ) : error ? (
        <div className="bg-(--color-base-200) rounded-lg text-center py-10 space-y-3">
          <p className="text-(--color-error) font-semibold">{error}</p>
          <button
            onClick={() => fetchOrders()}
            className="px-4 py-1.5 rounded bg-(--color-primary) text-(--color-primary-content) text-sm"
          >
            Retry
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-(--color-base-200) rounded-lg p-6 border border-(--color-base-300) flex flex-col items-center gap-4">
          <NoDataFound height="200px" width="100%" text="No orders yet" />
          <button
            onClick={() => navigate("/order-now")}
            className="px-4 py-2 rounded bg-(--color-primary) text-(--color-primary-content) text-sm font-semibold hover:opacity-90"
          >
            Browse Restaurants
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <div
              key={order._id}
              className="bg-(--color-base-200) rounded-xl border border-(--color-base-300) p-4 space-y-3 shadow-sm"
            >
              <div className="flex flex-wrap justify-between items-start gap-3 border-b border-(--color-base-300) pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-(--color-base-content)">
                      #{order._id.slice(-6).toUpperCase()}
                    </span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                        STATUS_BADGE[order.orderStatus] ||
                        "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {STATUS_LABELS[order.orderStatus] || order.orderStatus}
                    </span>
                    <span className="text-xs text-(--color-secondary)">
                      {formatDate(order.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-(--color-base-content)">
                    {order.restaurantId?.restaurantName || "Restaurant"}
                    {order.restaurantId?.city
                      ? ` • ${order.restaurantId.city}`
                      : ""}
                  </p>
                  <p className="text-xs text-(--color-secondary)">
                    {order.orderItems?.reduce(
                      (sum, item) => sum + (item.quantity || 0),
                      0,
                    ) || 0}{" "}
                    item(s) • Payment:{" "}
                    <span className="capitalize">
                      {order.paymentDetails?.paymentMethod || "-"} /{" "}
                      {order.paymentDetails?.paymentStatus || "-"}
                    </span>
                    {order.paymentDetails?.razorpayPaymentId && (
                      <span className="block text-[11px] font-mono text-green-700 mt-0.5">
                        Ref: {order.paymentDetails.razorpayPaymentId}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <p className="text-base font-bold text-(--color-base-content)">
                    {formatCurrency(order.billDetails?.finalAmount)}
                  </p>
                  {["pending", "accepted"].includes(order.orderStatus) && (
                    <button
                      type="button"
                      disabled={cancellingOrderId === order._id}
                      onClick={() => handleCancelOrder(order._id)}
                      className="px-3 py-1 rounded-lg border border-red-400 text-red-600 text-xs font-semibold hover:bg-red-600 hover:text-white transition disabled:opacity-50"
                    >
                      {cancellingOrderId === order._id
                        ? "Cancelling..."
                        : "Cancel Order"}
                    </button>
                  )}
                </div>
              </div>

              <OrderTrackingTimeline order={order} role="customer" />

              {order.orderStatus === "delivered" && (
                <div className="border-t border-(--color-base-300) pt-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-(--color-neutral)">
                      Ratings & Feedback
                    </h4>
                    {(!order.restaurantRating?.rating ||
                      (order.riderId && !order.riderRating?.rating)) && (
                      <button
                        type="button"
                        onClick={() => openRatingForm(order._id)}
                        className="px-3 py-1 rounded-lg bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 transition"
                      >
                        {ratingOrderId === order._id
                          ? "Close Form"
                          : "Rate Restaurant / Rider"}
                      </button>
                    )}
                  </div>

                  {(order.restaurantRating?.rating ||
                    order.riderRating?.rating) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {order.restaurantRating?.rating && (
                        <FeedbackSummaryCard
                          title={`Restaurant: ${order.restaurantId?.restaurantName || "Restaurant"}`}
                          ratingData={order.restaurantRating}
                        />
                      )}
                      {order.riderId && order.riderRating?.rating && (
                        <FeedbackSummaryCard
                          title={`Rider: ${order.riderId?.riderId?.fullName || "Rider"}`}
                          ratingData={order.riderRating}
                        />
                      )}
                    </div>
                  )}

                  {ratingOrderId === order._id && (
                    <div className="rounded-xl border border-amber-200 bg-white p-3 space-y-3">
                      {!order.restaurantRating?.rating && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold text-(--color-base-content)">
                            Rate Restaurant (
                            {order.restaurantId?.restaurantName || "Restaurant"}
                            )
                          </p>
                          <StarRatingInput
                            label="Rate restaurant"
                            value={feedbackDraft.restaurantRating}
                            onChange={(val) =>
                              setFeedbackDraft((prev) => ({
                                ...prev,
                                restaurantRating: val,
                              }))
                            }
                          />
                          <textarea
                            rows={2}
                            maxLength={500}
                            value={feedbackDraft.restaurantFeedback}
                            onChange={(e) =>
                              setFeedbackDraft((prev) => ({
                                ...prev,
                                restaurantFeedback: e.target.value,
                              }))
                            }
                            placeholder="Share feedback about food quality, packaging, etc. (optional)"
                            className="w-full rounded-lg border border-(--color-base-300) px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                          />
                        </div>
                      )}

                      {order.riderId && !order.riderRating?.rating && (
                        <div className="space-y-1.5 pt-2 border-t border-(--color-base-200)">
                          <p className="text-xs font-semibold text-(--color-base-content)">
                            Rate Rider (
                            {order.riderId?.riderId?.fullName || "Rider"})
                          </p>
                          <StarRatingInput
                            label="Rate rider"
                            value={feedbackDraft.riderRating}
                            onChange={(val) =>
                              setFeedbackDraft((prev) => ({
                                ...prev,
                                riderRating: val,
                              }))
                            }
                          />
                          <textarea
                            rows={2}
                            maxLength={500}
                            value={feedbackDraft.riderFeedback}
                            onChange={(e) =>
                              setFeedbackDraft((prev) => ({
                                ...prev,
                                riderFeedback: e.target.value,
                              }))
                            }
                            placeholder="Share feedback about delivery experience (optional)"
                            className="w-full rounded-lg border border-(--color-base-300) px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                          />
                        </div>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setRatingOrderId(null)}
                          className="px-3 py-1.5 rounded-lg border border-(--color-base-300) text-xs font-semibold text-(--color-neutral)"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={submittingFeedbackId === order._id}
                          onClick={() => handleSubmitFeedback(order)}
                          className="px-4 py-1.5 rounded-lg bg-(--color-primary) text-(--color-primary-content) text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                        >
                          {submittingFeedbackId === order._id
                            ? "Submitting..."
                            : "Submit Feedback"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CustomerOrders;
