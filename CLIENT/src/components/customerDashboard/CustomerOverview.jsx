import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaShoppingBag,
  FaClock,
  FaCheckCircle,
  FaRupeeSign,
  FaMapMarkerAlt,
} from "react-icons/fa";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../Loader";
import { useAuth } from "../../context/AuthContext";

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
    ? new Date(dateStr).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

const CustomerOverview = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await api.get("/customer/dashboard-stats");
      setStats(res.data.data);
    } catch (err) {
      const msg =
        err.response?.data?.message || "Failed to load dashboard overview";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchStats();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading) {
    return <Loader height="100%" width="100%" />;
  }

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3">
        <p className="text-(--color-error) font-semibold">{error}</p>
        <button
          onClick={fetchStats}
          className="px-4 py-2 rounded bg-(--color-primary) text-(--color-primary-content) text-sm"
        >
          Retry
        </button>
      </div>
    );
  }

  const statCards = [
    {
      label: "Total Orders",
      value: stats?.totalOrders || 0,
      icon: <FaShoppingBag className="text-(--color-primary) text-xl" />,
    },
    {
      label: "Active Orders",
      value: stats?.activeOrders || 0,
      icon: <FaClock className="text-(--color-warning) text-xl" />,
    },
    {
      label: "Delivered",
      value: stats?.deliveredOrders || 0,
      icon: <FaCheckCircle className="text-(--color-success) text-xl" />,
    },
    {
      label: "Total Spent",
      value: formatCurrency(stats?.totalSpent),
      icon: <FaRupeeSign className="text-(--color-info) text-xl" />,
    },
    {
      label: "Saved Addresses",
      value: stats?.savedAddresses || 0,
      icon: <FaMapMarkerAlt className="text-(--color-accent) text-xl" />,
    },
  ];

  const recentOrders = stats?.recentOrders || [];

  return (
    <div className="overflow-y-auto h-full p-2 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-(--color-base-content)">
            Welcome back, {user?.fullName?.split(" ")[0] || "Customer"}!
          </h2>
          <p className="text-sm text-(--color-secondary)">
            Track your orders, spending, and saved delivery addresses
          </p>
        </div>
        <button
          onClick={() => navigate("/order-now")}
          className="px-4 py-2 rounded bg-(--color-primary) text-(--color-primary-content) text-sm font-semibold hover:opacity-90"
        >
          Order Food Now
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-(--color-base-200) p-4 rounded-lg border border-(--color-base-300) flex items-center justify-between gap-2"
          >
            <div>
              <p className="text-(--color-secondary) text-xs font-semibold uppercase">
                {card.label}
              </p>
              <p className="text-2xl font-bold text-(--color-base-content) mt-1">
                {card.value}
              </p>
            </div>
            <div className="p-2.5 rounded-full bg-(--color-base-100) shrink-0">
              {card.icon}
            </div>
          </div>
        ))}
      </div>

      {/* Recent Orders */}
      <div className="bg-(--color-base-200) p-4 rounded-lg border border-(--color-base-300)">
        <h3 className="font-semibold text-lg mb-3 text-(--color-base-content)">
          Recent Orders
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-(--color-secondary)/40 text-(--color-neutral)">
                <th className="text-left py-2 pr-3">Order ID</th>
                <th className="text-left py-2 pr-3">Restaurant</th>
                <th className="text-left py-2 pr-3">Items</th>
                <th className="text-left py-2 pr-3">Amount</th>
                <th className="text-left py-2 pr-3">Status</th>
                <th className="text-left py-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan="6"
                    className="text-center py-6 text-(--color-secondary)"
                  >
                    No recent orders yet.{" "}
                    <button
                      onClick={() => navigate("/order-now")}
                      className="text-(--color-primary) font-semibold hover:underline"
                    >
                      Explore restaurants
                    </button>
                  </td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr
                    key={order._id}
                    className="border-b border-(--color-base-300) last:border-b-0"
                  >
                    <td className="py-2.5 pr-3 font-mono text-xs">
                      #{order._id.slice(-6).toUpperCase()}
                    </td>
                    <td className="py-2.5 pr-3">
                      {order.restaurantId?.restaurantName || "Restaurant"}
                    </td>
                    <td className="py-2.5 pr-3">
                      {order.orderItems?.reduce(
                        (sum, item) => sum + (item.quantity || 0),
                        0,
                      ) || 0}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {formatCurrency(order.billDetails?.finalAmount)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                          STATUS_BADGE[order.orderStatus] ||
                          "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {order.orderStatus}
                      </span>
                    </td>
                    <td className="py-2.5 text-(--color-secondary)">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CustomerOverview;
