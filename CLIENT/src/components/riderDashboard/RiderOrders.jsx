import { useCallback, useEffect, useMemo, useState } from "react";
import { FaSearch, FaSyncAlt } from "react-icons/fa";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../Loader";
import NoDataFound from "../NoDataFound";
import OrderTrackingTimeline from "../common/OrderTrackingTimeline";
import { FeedbackSummaryCard } from "../common/RatingWidgets";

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

const RiderOrders = () => {
  const [scope, setScope] = useState("assigned");
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [busyOrderId, setBusyOrderId] = useState(null);

  const fetchOrders = useCallback(
    async ({ nextScope = scope, nextStatus = statusFilter, silent = false } = {}) => {
      try {
        if (silent) {
          setIsRefreshing(true);
        } else {
          setIsLoading(true);
        }
        setError(null);
        const query =
          nextScope === "assigned" && nextStatus !== "all"
            ? `/rider/orders?scope=assigned&status=${encodeURIComponent(nextStatus)}`
            : `/rider/orders?scope=${nextScope}`;
        const res = await api.get(query);
        setOrders(res.data?.data || []);
      } catch (err) {
        const msg = err.response?.data?.message || "Failed to load deliveries";
        if (!silent) {
          setError(msg);
          toast.error(msg);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [scope, statusFilter],
  );

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        fetchOrders({ nextScope: scope, nextStatus: statusFilter });
      }
    });
    const timer = setInterval(() => {
      fetchOrders({ nextScope: scope, nextStatus: statusFilter, silent: true });
    }, 12000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [fetchOrders, scope, statusFilter]);

  const handleAcceptOrder = async (orderId) => {
    try {
      setBusyOrderId(orderId);
      const res = await api.patch(`/rider/orders/${orderId}/accept`);
      toast.success(res.data?.message || "Delivery accepted");
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to accept delivery");
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleStatusUpdate = async (orderId, orderStatus) => {
    try {
      setBusyOrderId(orderId);
      const res = await api.patch(`/rider/orders/${orderId}/status`, {
        orderStatus,
      });
      setOrders((prev) =>
        prev
          .map((o) => (o._id === orderId ? res.data.data : o))
          .filter((o) =>
            statusFilter === "all" ? true : o.orderStatus === statusFilter,
          ),
      );
      toast.success(res.data?.message || "Delivery status updated");
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to update delivery status",
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((order) => {
      const idMatch = order._id?.toLowerCase().includes(q);
      const restMatch = order.restaurantId?.restaurantName
        ?.toLowerCase()
        .includes(q);
      const custMatch = order.customerId?.customerId?.fullName
        ?.toLowerCase()
        .includes(q);
      return idMatch || restMatch || custMatch;
    });
  }, [orders, searchQuery]);

  const renderRiderAction = (order) => {
    const isBusy = busyOrderId === order._id;

    if (scope === "available") {
      return (
        <button
          type="button"
          onClick={() => handleAcceptOrder(order._id)}
          disabled={isBusy}
          className="px-3 py-1.5 rounded-lg bg-(--color-primary) text-(--color-primary-content) text-xs font-semibold hover:opacity-90 disabled:opacity-50"
        >
          {isBusy ? "Accepting..." : "Accept Delivery"}
        </button>
      );
    }

    switch (order.orderStatus) {
      case "accepted":
      case "preparing":
        return (
          <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
            Waiting for Restaurant Ready
          </span>
        );
      case "ready":
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleStatusUpdate(order._id, "pickedUp")}
            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            {isBusy ? "Updating..." : "Mark Parcel Picked Up"}
          </button>
        );
      case "pickedUp":
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleStatusUpdate(order._id, "onTheWay")}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            {isBusy ? "Updating..." : "On The Way"}
          </button>
        );
      case "onTheWay":
        return (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleStatusUpdate(order._id, "outForDelivery")}
            className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 disabled:opacity-50"
          >
            {isBusy ? "Updating..." : "Out For Delivery"}
          </button>
        );
      case "outForDelivery":
        return (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleStatusUpdate(order._id, "delivered")}
              className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 disabled:opacity-50"
            >
              {isBusy ? "Updating..." : "Mark Delivered"}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleStatusUpdate(order._id, "undeliverable")}
              className="px-3 py-1.5 rounded-lg border border-red-400 text-red-600 text-xs font-semibold hover:bg-red-600 hover:text-white disabled:opacity-50"
            >
              Undeliverable
            </button>
          </div>
        );
      case "delivered":
        return (
          <span className="text-xs px-2.5 py-1 rounded-full bg-green-100 text-green-800 font-semibold">
            Delivered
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
              Deliveries
            </h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">
              Live Auto-Refresh
            </span>
          </div>
          <p className="text-sm text-(--color-secondary)">
            Accept orders, pick up ready parcels from restaurants, and complete
            deliveries
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <FaSearch className="absolute left-3 top-2.5 text-(--color-secondary) text-xs" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, restaurant, customer..."
              className="pl-8 pr-3 py-1.5 rounded border border-(--color-base-300) bg-white text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
            />
          </div>

          {scope === "assigned" && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded border border-(--color-base-300) bg-white text-sm capitalize focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
            >
              <option value="all">All Statuses</option>
              {[
                "accepted",
                "preparing",
                "ready",
                "pickedUp",
                "onTheWay",
                "outForDelivery",
                "delivered",
                "undeliverable",
              ].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => fetchOrders({ nextScope: scope, nextStatus: statusFilter })}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-(--color-primary) text-(--color-primary) text-sm hover:bg-(--color-primary) hover:text-(--color-primary-content) disabled:opacity-50"
          >
            <FaSyncAlt className={isRefreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* Scope Tabs */}
      <div className="flex gap-3 border-b border-(--color-secondary)/50">
        {[
          { id: "assigned", label: "My Deliveries" },
          { id: "available", label: "Available Pickups" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setScope(tab.id);
              setStatusFilter("all");
            }}
            className={`px-2 py-2 text-sm uppercase font-medium border-b-[3px] ${
              scope === tab.id
                ? "text-(--color-primary) border-(--color-primary)"
                : "text-(--color-neutral) border-transparent"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Loader height="260px" width="100%" />
      ) : error ? (
        <div className="bg-(--color-base-200) rounded-lg text-center py-10 space-y-3">
          <p className="text-(--color-error) font-semibold">{error}</p>
          <button
            onClick={() => fetchOrders({ nextScope: scope, nextStatus: statusFilter })}
            className="px-4 py-1.5 rounded bg-(--color-primary) text-(--color-primary-content) text-sm"
          >
            Retry
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-(--color-base-200) rounded-lg p-6 border border-(--color-base-300)">
          <NoDataFound
            height="220px"
            width="100%"
            text={
              scope === "available"
                ? "No available pickups right now"
                : "No deliveries assigned yet"
            }
          />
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
                      className={`text-xs px-2.5 py-0.5 rounded-full font-semibold capitalize ${
                        STATUS_BADGE[order.orderStatus] ||
                        "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {order.orderStatus}
                    </span>
                    {scope === "available" && (
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                          order.orderStatus === "ready"
                            ? "bg-green-100 text-green-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {order.orderStatus === "ready"
                          ? "Food Ready for Pickup"
                          : "Still Preparing"}
                      </span>
                    )}
                    <span className="text-xs text-(--color-secondary)">
                      {formatDate(order.createdAt)}
                    </span>
                  </div>

                  <p className="text-xs text-(--color-neutral)">
                    <span className="font-semibold">Pickup:</span>{" "}
                    {order.restaurantId?.restaurantName || "Restaurant"}
                    {order.restaurantId?.address
                      ? ` — ${order.restaurantId.address}, ${order.restaurantId.city || ""}`
                      : ""}
                  </p>
                  <p className="text-xs text-(--color-neutral)">
                    <span className="font-semibold">Drop-off:</span>{" "}
                    {order.customerId?.customerId?.fullName || "Customer"}
                    {order.customerId?.customerId?.phone
                      ? ` (${order.customerId.customerId.phone})`
                      : ""}
                    {order.deliveryAddress?.address
                      ? ` — ${order.deliveryAddress.address}, ${order.deliveryAddress.city || ""}`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <div className="text-right">
                    <p className="text-sm font-bold text-(--color-base-content)">
                      Fee: {formatCurrency(order.billDetails?.deliveryCharge)}
                    </p>
                    <p className="text-[11px] text-(--color-secondary) capitalize">
                      Order: {formatCurrency(order.billDetails?.finalAmount)} •{" "}
                      {order.paymentDetails?.paymentMethod || "-"}
                    </p>
                  </div>
                  {renderRiderAction(order)}
                </div>
              </div>

              <OrderTrackingTimeline order={order} role="rider" />

              {order.orderStatus === "delivered" && (
                <FeedbackSummaryCard
                  title="Customer Delivery Rating & Feedback"
                  ratingData={order.riderRating}
                  customerName={
                    order.customerId?.customerId?.fullName || "Customer"
                  }
                  emptyText="Waiting for customer rating"
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default RiderOrders;
