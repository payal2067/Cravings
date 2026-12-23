import { useCallback, useEffect, useMemo, useState } from "react";
import { FaSearch } from "react-icons/fa";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../Loader";
import NoDataFound from "../NoDataFound";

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

const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const fetchOrders = useCallback(async (status = statusFilter) => {
    try {
      setIsLoading(true);
      setError(null);
      const url =
        status && status !== "all"
          ? `/admin/orders?status=${encodeURIComponent(status)}`
          : "/admin/orders";
      const res = await api.get(url);
      setOrders(res.data?.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to load orders";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchOrders(statusFilter);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchOrders, statusFilter]);

  const handleStatusUpdate = async (orderId, orderStatus) => {
    try {
      setUpdatingOrderId(orderId);
      const res = await api.patch(`/admin/orders/${orderId}/status`, {
        orderStatus,
      });
      setOrders((prev) =>
        prev
          .map((o) => (o._id === orderId ? res.data.data : o))
          .filter((o) =>
            statusFilter === "all" ? true : o.orderStatus === statusFilter,
          ),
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

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((order) => {
      const idMatch = order._id?.toLowerCase().includes(q);
      const restMatch = order.restaurantId?.restaurantName
        ?.toLowerCase()
        .includes(q);
      const custNameMatch = order.customerId?.customerId?.fullName
        ?.toLowerCase()
        .includes(q);
      const custEmailMatch = order.customerId?.customerId?.email
        ?.toLowerCase()
        .includes(q);
      return idMatch || restMatch || custNameMatch || custEmailMatch;
    });
  }, [orders, searchQuery]);

  return (
    <div className="overflow-y-auto h-full p-2 space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-(--color-base-content)">
            All Orders
          </h2>
          <p className="text-sm text-(--color-secondary)">
            Monitor and update platform-wide order statuses
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <FaSearch className="absolute left-3 top-2.5 text-(--color-secondary) text-xs" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, customer, restaurant..."
              className="pl-8 pr-3 py-1.5 rounded border border-(--color-base-300) bg-white text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded border border-(--color-base-300) bg-white text-sm capitalize focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
          >
            <option value="all">All Statuses</option>
            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <button
            onClick={() => fetchOrders(statusFilter)}
            className="px-3 py-1.5 rounded border border-(--color-primary) text-(--color-primary) text-sm hover:bg-(--color-primary) hover:text-(--color-primary-content) transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="bg-(--color-base-200) p-4 rounded-lg border border-(--color-base-300)">
        {isLoading ? (
          <Loader height="260px" width="100%" />
        ) : error ? (
          <div className="text-center py-10 space-y-3">
            <p className="text-(--color-error) font-semibold">{error}</p>
            <button
              onClick={() => fetchOrders(statusFilter)}
              className="px-4 py-1.5 rounded bg-(--color-primary) text-(--color-primary-content) text-sm"
            >
              Retry
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <NoDataFound height="220px" width="100%" text="No orders found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-(--color-secondary)/40 text-(--color-neutral)">
                  <th className="text-left py-2 pr-3">Order ID</th>
                  <th className="text-left py-2 pr-3">Customer</th>
                  <th className="text-left py-2 pr-3">Restaurant</th>
                  <th className="text-left py-2 pr-3">Items</th>
                  <th className="text-left py-2 pr-3">Amount</th>
                  <th className="text-left py-2 pr-3">Payment</th>
                  <th className="text-left py-2 pr-3">Status</th>
                  <th className="text-left py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr
                    key={order._id}
                    className="border-b border-(--color-base-300) last:border-b-0"
                  >
                    <td className="py-3 pr-3 font-mono text-xs whitespace-nowrap">
                      #{order._id.slice(-6).toUpperCase()}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium">
                        {order.customerId?.customerId?.fullName || "Customer"}
                      </p>
                      <p className="text-xs text-(--color-secondary)">
                        {order.customerId?.customerId?.email || ""}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      {order.restaurantId?.restaurantName || "Restaurant"}
                    </td>
                    <td className="py-3 pr-3">
                      {order.orderItems?.reduce(
                        (sum, item) => sum + (item.quantity || 0),
                        0,
                      ) || 0}
                    </td>
                    <td className="py-3 pr-3 font-semibold whitespace-nowrap">
                      {formatCurrency(order.billDetails?.finalAmount)}
                    </td>
                    <td className="py-3 pr-3 capitalize">
                      <span className="text-xs text-(--color-neutral)">
                        {order.paymentDetails?.paymentMethod || "-"} /{" "}
                        {order.paymentDetails?.paymentStatus || "-"}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <select
                        value={order.orderStatus}
                        disabled={updatingOrderId === order._id}
                        onChange={(e) =>
                          handleStatusUpdate(order._id, e.target.value)
                        }
                        className={`text-xs px-2 py-1 rounded-full font-medium capitalize border border-transparent focus:outline-none focus:ring-2 focus:ring-(--color-primary) ${
                          STATUS_BADGE[order.orderStatus] ||
                          "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option
                            key={st}
                            value={st}
                            className="bg-white text-black"
                          >
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 text-(--color-secondary) whitespace-nowrap">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminOrders;
