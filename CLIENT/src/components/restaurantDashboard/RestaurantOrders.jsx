import { useCallback, useEffect, useMemo, useState } from "react";
import { FaSearch, FaSyncAlt, FaChevronDown, FaChevronUp } from "react-icons/fa";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../Loader";
import NoDataFound from "../NoDataFound";
import OrderTrackingTimeline from "../common/OrderTrackingTimeline";
import { FeedbackSummaryCard } from "../common/RatingWidgets";

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "accepted", label: "Accepted" },
  { id: "preparing", label: "Preparing" },
  { id: "ready", label: "Ready" },
  { id: "pickedUp", label: "With Rider" },
  { id: "delivered", label: "Delivered" },
  { id: "rejected", label: "Rejected" },
];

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

const RestaurantOrders = () => {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [collapsedMap, setCollapsedMap] = useState({});

  const fetchOrders = useCallback(async ({ silent = false } = {}) => {
    try {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);
      const res = await api.get("/restaurant/orders");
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

  const handleStatusUpdate = async (orderId, orderStatus) => {
    try {
      setUpdatingOrderId(orderId);
      const res = await api.patch(`/restaurant/orders/${orderId}/status`, {
        orderStatus,
      });
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? res.data.data : o)),
      );
      toast.success(res.data?.message || "Order status updated");
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to update order status",
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const toggleTimeline = (orderId) => {
    setCollapsedMap((prev) => ({
      ...prev,
      [orderId]: !prev[orderId],
    }));
  };

  const countsByStatus = useMemo(() => {
    const counts = { all: orders.length };
    for (const order of orders) {
      const key = ["onTheWay", "outForDelivery"].includes(order.orderStatus)
        ? "pickedUp"
        : order.orderStatus;
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "pickedUp"
          ? ["pickedUp", "onTheWay", "outForDelivery"].includes(
              order.orderStatus,
            )
          : order.orderStatus === statusFilter);
      if (!matchesStatus) return false;
      if (!q) return true;
      const idMatch = order._id?.toLowerCase().includes(q);
      const custNameMatch = order.customerId?.customerId?.fullName
        ?.toLowerCase()
        .includes(q);
      const custPhoneMatch = order.customerId?.customerId?.phone
        ?.toLowerCase()
        .includes(q);
      const riderNameMatch = order.riderId?.riderId?.fullName
        ?.toLowerCase()
        .includes(q);
      const itemMatch = (order.orderItems || []).some((i) =>
        i.itemName?.toLowerCase().includes(q),
      );
      return (
        idMatch || custNameMatch || custPhoneMatch || riderNameMatch || itemMatch
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const renderActions = (order) => {
    const isBusy = updatingOrderId === order._id;
    const hasRider = Boolean(order.riderId);

    switch (order.orderStatus) {
      case "pending":
        return (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleStatusUpdate(order._id, "accepted")}
              className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 disabled:opacity-50"
            >
              {isBusy ? "Updating..." : "Accept Order"}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleStatusUpdate(order._id, "rejected")}
              className="px-3 py-1.5 rounded-lg border border-red-400 text-red-600 text-xs font-semibold hover:bg-red-600 hover:text-white disabled:opacity-50"
            >
              Reject
            </button>
          </div>
        );

      case "accepted":
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleStatusUpdate(order._id, "preparing")}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            {isBusy ? "Updating..." : "Start Preparing"}
          </button>
        );

      case "preparing":
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleStatusUpdate(order._id, "ready")}
            className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white text-xs font-semibold hover:bg-cyan-700 disabled:opacity-50"
          >
            {isBusy ? "Updating..." : "Mark Order Ready"}
          </button>
        );

      case "ready":
        return hasRider ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleStatusUpdate(order._id, "pickedUp")}
            className="px-3 py-1.5 rounded-lg bg-(--color-primary) text-(--color-primary-content) text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {isBusy ? "Handing over..." : "Hand Over Parcel to Rider"}
          </button>
        ) : (
          <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
            Waiting for Rider
          </span>
        );

      case "pickedUp":
      case "onTheWay":
      case "outForDelivery":
        return (
          <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-semibold">
            Parcel With Rider
          </span>
        );

      case "delivered":
        return (
          <span className="text-xs px-2.5 py-1 rounded-full bg-green-100 text-green-800 font-semibold">
            Completed
          </span>
        );

      default:
        return null;
    }
  };

  return (
    <div className="overflow-y-auto h-full p-2 space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-(--color-base-content)">
              Restaurant Orders
            </h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">
              Live Auto-Refresh
            </span>
          </div>
          <p className="text-sm text-(--color-secondary)">
            Accept orders, mark ready, assign & hand over parcel to rider, and
            track delivery
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <FaSearch className="absolute left-3 top-2.5 text-(--color-secondary) text-xs" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, customer, rider, dish..."
              className="pl-8 pr-3 py-1.5 rounded border border-(--color-base-300) bg-white text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
            />
          </div>

          <button
            onClick={() => fetchOrders({ silent: false })}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-(--color-primary) text-(--color-primary) text-sm hover:bg-(--color-primary) hover:text-(--color-primary-content) disabled:opacity-50"
          >
            <FaSyncAlt className={isRefreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter Tabs with Counts */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3 py-1 rounded-full text-xs font-semibold border transition flex items-center gap-1.5 ${
              statusFilter === tab.id
                ? "bg-(--color-primary) text-(--color-primary-content) border-(--color-primary)"
                : "bg-white text-(--color-neutral) border-(--color-base-300) hover:border-(--color-primary)"
            }`}
          >
            {tab.label}
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                statusFilter === tab.id
                  ? "bg-white/25 text-white"
                  : "bg-(--color-base-200) text-(--color-neutral)"
              }`}
            >
              {countsByStatus[tab.id] || 0}
            </span>
          </button>
        ))}
      </div>

      {/* Order Cards */}
      {isLoading ? (
        <Loader height="280px" width="100%" />
      ) : error ? (
        <div className="bg-(--color-base-200) rounded-lg p-10 text-center space-y-3">
          <p className="text-(--color-error) font-semibold">{error}</p>
          <button
            onClick={() => fetchOrders()}
            className="px-4 py-1.5 rounded bg-(--color-primary) text-(--color-primary-content) text-sm"
          >
            Retry
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-(--color-base-200) rounded-lg p-6 border border-(--color-base-300)">
          <NoDataFound height="220px" width="100%" text="No orders found" />
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isTerminal = ["delivered", "rejected", "cancelled", "failed"].includes(
              order.orderStatus,
            );
            const showTimeline =
              collapsedMap[order._id] !== undefined
                ? collapsedMap[order._id]
                : !isTerminal;

            return (
              <div
                key={order._id}
                className="bg-(--color-base-200) rounded-xl border border-(--color-base-300) p-4 space-y-3 shadow-sm"
              >
                {/* Header Row */}
                <div className="flex flex-wrap justify-between items-start gap-3 border-b border-(--color-base-300) pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-(--color-base-content)">
                        #{order._id.slice(-6).toUpperCase()}
                      </span>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-semibold capitalize ${
                          STATUS_BADGE[order.orderStatus] ||
                          "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {order.orderStatus}
                      </span>
                      <span className="text-xs text-(--color-secondary)">
                        {formatDate(order.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-(--color-neutral)">
                      <span className="font-semibold">Customer:</span>{" "}
                      {order.customerId?.customerId?.fullName || "Customer"}
                      {order.customerId?.customerId?.phone
                        ? ` • ${order.customerId.customerId.phone}`
                        : ""}
                    </p>
                    {order.deliveryAddress?.address && (
                      <p className="text-xs text-(--color-secondary)">
                        {order.deliveryAddress.address},{" "}
                        {order.deliveryAddress.city},{" "}
                        {order.deliveryAddress.state} -{" "}
                        {order.deliveryAddress.pinCode}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="text-right">
                      <p className="text-base font-bold text-(--color-base-content)">
                        {formatCurrency(order.billDetails?.finalAmount)}
                      </p>
                      <p className="text-[11px] text-(--color-secondary) capitalize">
                        Items: {formatCurrency(order.billDetails?.totalAmount)}{" "}
                        • {order.paymentDetails?.paymentMethod || "-"} (
                        {order.paymentDetails?.paymentStatus || "-"})
                      </p>
                      {order.paymentDetails?.razorpayPaymentId && (
                        <p className="text-[10px] font-mono text-green-700">
                          Txn: {order.paymentDetails.razorpayPaymentId}
                        </p>
                      )}
                    </div>
                    {renderActions(order)}
                  </div>
                </div>

                {/* Ordered Items Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(order.orderItems || []).map((item, idx) => (
                      <span
                        key={item.itemId || idx}
                        className="text-xs bg-white border border-(--color-base-300) rounded-full px-2.5 py-1"
                      >
                        <span className="font-bold text-(--color-primary)">
                          {item.quantity}×
                        </span>{" "}
                        {item.itemName}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleTimeline(order._id)}
                    className="flex items-center gap-1 text-xs font-semibold text-(--color-primary) hover:underline"
                  >
                    {showTimeline ? (
                      <>
                        Hide Tracking <FaChevronUp className="text-[10px]" />
                      </>
                    ) : (
                      <>
                        Show Tracking <FaChevronDown className="text-[10px]" />
                      </>
                    )}
                  </button>
                </div>

                {/* Full Process Tracker */}
                {showTimeline && (
                  <OrderTrackingTimeline order={order} role="restaurant" />
                )}

                {order.orderStatus === "delivered" && (
                  <FeedbackSummaryCard
                    title="Customer Rating & Feedback"
                    ratingData={order.restaurantRating}
                    customerName={
                      order.customerId?.customerId?.fullName || "Customer"
                    }
                    emptyText="Waiting for customer rating"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default RestaurantOrders;
