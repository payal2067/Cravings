import { useEffect, useState } from "react";
import {
  FaShoppingBag,
  FaClock,
  FaUtensils,
  FaCheckCircle,
  FaRupeeSign,
  FaStar,
} from "react-icons/fa";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../Loader";
import { StarRatingDisplay } from "../common/RatingWidgets";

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

const RestaurantOverview = () => {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await api.get("/restaurant/dashboard-stats");
      setStats(res.data?.data);
    } catch (err) {
      const msg =
        err.response?.data?.message || "Failed to load restaurant overview";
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
      label: "Pending",
      value: stats?.pendingOrders || 0,
      icon: <FaClock className="text-(--color-warning) text-xl" />,
    },
    {
      label: "Preparing",
      value: stats?.preparingOrders || 0,
      icon: <FaUtensils className="text-(--color-info) text-xl" />,
    },
    {
      label: "Delivered",
      value: stats?.deliveredOrders || 0,
      icon: <FaCheckCircle className="text-(--color-success) text-xl" />,
    },
    {
      label: "Total Revenue",
      value: formatCurrency(stats?.totalRevenue),
      icon: <FaRupeeSign className="text-(--color-success) text-xl" />,
    },
    {
      label: "Rating",
      value: Number(stats?.averageRating || 0).toFixed(1),
      subtext: `${stats?.totalReviews || 0} review${stats?.totalReviews === 1 ? "" : "s"}`,
      icon: <FaStar className="text-amber-500 text-xl" />,
    },
  ];

  const recentOrders = stats?.recentOrders || [];
  const recentReviews = stats?.recentReviews || [];

  return (
    <div className="overflow-y-auto h-full p-2 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-(--color-base-content)">
              Restaurant Overview
            </h2>
            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                stats?.isOpen
                  ? "bg-green-100 text-green-800"
                  : "bg-gray-200 text-gray-700"
              }`}
            >
              {stats?.isOpen ? "Open" : "Closed"}
            </span>
          </div>
          <p className="text-sm text-(--color-secondary)">
            Track incoming orders, kitchen progress, and restaurant revenue
          </p>
        </div>
        <button
          onClick={fetchStats}
          className="px-3 py-1.5 rounded border border-(--color-primary) text-(--color-primary) text-sm hover:bg-(--color-primary) hover:text-(--color-primary-content)"
        >
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-(--color-base-200) p-4 rounded-lg border border-(--color-base-300) flex items-center justify-between"
          >
            <div>
              <p className="text-(--color-secondary) text-xs font-semibold uppercase">
                {card.label}
              </p>
              <p className="text-2xl font-bold text-(--color-base-content) mt-1">
                {card.value}
              </p>
              {card.subtext && (
                <p className="text-xs text-(--color-secondary) mt-0.5">
                  {card.subtext}
                </p>
              )}
            </div>
            <div className="p-3 rounded-full bg-(--color-base-100)">
              {card.icon}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-(--color-base-200) p-4 rounded-lg border border-(--color-base-300)">
        <h3 className="font-semibold text-lg mb-3 text-(--color-base-content)">
          Recent Orders
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-(--color-secondary)/40 text-(--color-neutral)">
                <th className="text-left py-2 pr-3">Order ID</th>
                <th className="text-left py-2 pr-3">Customer</th>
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
                    No recent orders yet
                  </td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr
                    key={order._id}
                    className="border-b border-(--color-base-300) last:border-b-0"
                  >
                    <td className="py-2.5 pr-3 font-mono text-xs whitespace-nowrap">
                      #{order._id.slice(-6).toUpperCase()}
                    </td>
                    <td className="py-2.5 pr-3">
                      {order.customerId?.customerId?.fullName || "Customer"}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-(--color-neutral) max-w-[240px] truncate">
                      {(order.orderItems || [])
                        .map((i) => `${i.quantity}x ${i.itemName}`)
                        .join(", ") || "-"}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">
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
                    <td className="py-2.5 text-(--color-secondary) whitespace-nowrap">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Feedback */}
      <div className="bg-(--color-base-200) p-4 rounded-lg border border-(--color-base-300)">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="font-semibold text-lg text-(--color-base-content)">
            Customer Ratings & Feedback
          </h3>
          <span className="text-xs font-medium text-(--color-secondary)">
            {stats?.totalReviews || 0} total review
            {stats?.totalReviews === 1 ? "" : "s"}
          </span>
        </div>
        {recentReviews.length === 0 ? (
          <p className="text-sm text-(--color-secondary) text-center py-6">
            No customer feedback yet
          </p>
        ) : (
          <div className="space-y-2.5">
            {recentReviews.map((review) => (
              <div
                key={review.orderId}
                className="bg-white rounded-lg border border-amber-200 p-3 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-(--color-base-content)">
                      #{String(review.orderId).slice(-6).toUpperCase()}
                    </span>
                    <span className="text-xs font-semibold text-(--color-neutral)">
                      {review.customerName}
                    </span>
                    <StarRatingDisplay rating={review.rating} size="text-xs" />
                  </div>
                  <span className="text-xs text-(--color-secondary)">
                    {formatDate(review.submittedAt)}
                  </span>
                </div>
                {review.feedback && (
                  <p className="text-xs text-(--color-base-content) italic">
                    &ldquo;{review.feedback}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default RestaurantOverview;
