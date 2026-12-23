import { useEffect, useState } from "react";
import {
  FaShoppingBag,
  FaRupeeSign,
  FaUsers,
  FaStore,
  FaMotorcycle,
  FaClock,
} from "react-icons/fa";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../Loader";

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

const AdminOverview = () => {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updatingRestaurantId, setUpdatingRestaurantId] = useState(null);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await api.get("/admin/dashboard-stats");
      setStats(res.data.data);
    } catch (err) {
      const msg =
        err.response?.data?.message || "Failed to load admin overview";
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

  const handleRestaurantStatusChange = async (restaurantId, status) => {
    try {
      setUpdatingRestaurantId(restaurantId);
      const res = await api.patch(
        `/admin/restaurants/${restaurantId}/status`,
        { status },
      );
      setStats((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) =>
          r._id === restaurantId ? res.data.data : r,
        ),
      }));
      toast.success(res.data.message || "Restaurant status updated");
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to update restaurant status",
      );
    } finally {
      setUpdatingRestaurantId(null);
    }
  };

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
      label: "Total Revenue",
      value: formatCurrency(stats?.totalRevenue),
      icon: <FaRupeeSign className="text-(--color-success) text-xl" />,
    },
    {
      label: "Pending Orders",
      value: stats?.pendingOrders || 0,
      icon: <FaClock className="text-(--color-warning) text-xl" />,
    },
    {
      label: "Total Users",
      value: stats?.totalUsers || 0,
      icon: <FaUsers className="text-(--color-info) text-xl" />,
    },
    {
      label: "Restaurants",
      value: stats?.totalRestaurants || 0,
      icon: <FaStore className="text-(--color-accent) text-xl" />,
    },
    {
      label: "Riders",
      value: stats?.totalRiders || 0,
      icon: <FaMotorcycle className="text-(--color-primary) text-xl" />,
    },
  ];

  const recentOrders = stats?.recentOrders || [];
  const restaurants = stats?.restaurants || [];
  const recentContacts = stats?.recentContacts || [];

  return (
    <div className="overflow-y-auto h-full p-2 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-(--color-base-content)">
            Admin Overview
          </h2>
          <p className="text-sm text-(--color-secondary)">
            Platform activity, orders, restaurants, and inquiries at a glance
          </p>
        </div>
        <button
          onClick={fetchStats}
          className="px-3 py-1.5 rounded border border-(--color-primary) text-(--color-primary) text-sm hover:bg-(--color-primary) hover:text-(--color-primary-content) transition-colors"
        >
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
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
            </div>
            <div className="p-3 rounded-full bg-(--color-base-100)">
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
                <th className="text-left py-2 pr-3">Customer</th>
                <th className="text-left py-2 pr-3">Restaurant</th>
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
                    className="text-center py-4 text-(--color-secondary)"
                  >
                    No recent orders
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
                      {order.customerId?.customerId?.fullName || "Customer"}
                    </td>
                    <td className="py-2.5 pr-3">
                      {order.restaurantId?.restaurantName || "Restaurant"}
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

      {/* Restaurants & Contact Messages */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Restaurants */}
        <div className="bg-(--color-base-200) p-4 rounded-lg border border-(--color-base-300)">
          <h3 className="font-semibold text-lg mb-3 text-(--color-base-content)">
            Restaurants
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-(--color-secondary)/40 text-(--color-neutral)">
                  <th className="text-left py-2 pr-2">Name</th>
                  <th className="text-left py-2 pr-2">City</th>
                  <th className="text-left py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {restaurants.length === 0 ? (
                  <tr>
                    <td
                      colSpan="3"
                      className="text-center py-4 text-(--color-secondary)"
                    >
                      No restaurants registered yet
                    </td>
                  </tr>
                ) : (
                  restaurants.map((rest) => (
                    <tr
                      key={rest._id}
                      className="border-b border-(--color-base-300) last:border-b-0"
                    >
                      <td className="py-2 pr-2">
                        <p className="font-medium">{rest.restaurantName}</p>
                        <p className="text-xs text-(--color-secondary)">
                          {rest.managerId?.email || ""}
                        </p>
                      </td>
                      <td className="py-2 pr-2 text-(--color-neutral)">
                        {rest.city || "-"}
                      </td>
                      <td className="py-2">
                        <select
                          value={rest.status}
                          disabled={updatingRestaurantId === rest._id}
                          onChange={(e) =>
                            handleRestaurantStatusChange(
                              rest._id,
                              e.target.value,
                            )
                          }
                          className="text-xs px-2 py-1 rounded border border-(--color-base-300) bg-white capitalize"
                        >
                          <option value="active">active</option>
                          <option value="inactive">inactive</option>
                          <option value="blocked">blocked</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Contact Inquiries */}
        <div className="bg-(--color-base-200) p-4 rounded-lg border border-(--color-base-300)">
          <h3 className="font-semibold text-lg mb-3 text-(--color-base-content)">
            Recent Contact Messages
          </h3>
          {recentContacts.length === 0 ? (
            <p className="text-sm text-(--color-secondary) py-4 text-center">
              No contact inquiries yet
            </p>
          ) : (
            <div className="space-y-3">
              {recentContacts.map((msg) => (
                <div
                  key={msg._id}
                  className="bg-(--color-base-100) rounded p-3 border border-(--color-base-300)"
                >
                  <div className="flex justify-between items-start gap-2">
                    <p className="font-semibold text-sm">{msg.subject}</p>
                    <span className="text-xs text-(--color-secondary) whitespace-nowrap">
                      {formatDate(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-(--color-secondary) mt-0.5">
                    {msg.fullName} ({msg.email}) • {msg.phone}
                  </p>
                  <p className="text-sm text-(--color-neutral) mt-1.5 line-clamp-2">
                    {msg.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminOverview;
