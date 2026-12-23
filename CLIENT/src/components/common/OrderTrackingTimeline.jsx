import {
  FaCheckCircle,
  FaClock,
  FaMotorcycle,
  FaBoxOpen,
  FaUtensils,
  FaTimesCircle,
  FaPhoneAlt,
} from "react-icons/fa";

const STATUS_RANK = {
  pending: 0,
  accepted: 1,
  preparing: 2,
  ready: 3,
  pickedUp: 5,
  onTheWay: 6,
  outForDelivery: 6,
  delivered: 7,
};

const NEGATIVE_STATUSES = ["rejected", "cancelled", "failed", "undeliverable"];

const HISTORY_STATUS_LABELS = {
  pending: "Placed",
  accepted: "Accepted",
  preparing: "Preparing",
  ready: "Ready",
  riderAssigned: "Rider Assigned",
  pickedUp: "Picked Up",
  onTheWay: "On the Way",
  outForDelivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  rejected: "Rejected",
  failed: "Failed",
  undeliverable: "Undeliverable",
};

const formatDateTime = (dateStr) =>
  dateStr
    ? new Date(dateStr).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

const OrderTrackingTimeline = ({ order, role = "restaurant" }) => {
  const status = order?.orderStatus || "pending";
  const isNegative = NEGATIVE_STATUSES.includes(status);
  const rank = STATUS_RANK[status] ?? 0;
  const hasRider = Boolean(order?.riderId);
  const riderUser = order?.riderId?.riderId;
  const vehicle = order?.riderId?.vehicleDetails;
  const parcelHandedToRider = rank >= 5;

  const steps = [
    { key: "pending", label: "Placed", icon: <FaClock />, done: rank >= 0 },
    {
      key: "accepted",
      label: "Accepted",
      icon: <FaCheckCircle />,
      done: rank >= 1,
    },
    {
      key: "preparing",
      label: "Preparing",
      icon: <FaUtensils />,
      done: rank >= 2,
    },
    {
      key: "ready",
      label: "Ready",
      icon: <FaBoxOpen />,
      done: rank >= 3,
    },
    {
      key: "rider",
      label: "Rider Assigned",
      icon: <FaMotorcycle />,
      done: hasRider || rank >= 5,
    },
    {
      key: "pickedUp",
      label: "With Rider",
      icon: <FaBoxOpen />,
      done: parcelHandedToRider,
    },
    {
      key: "delivered",
      label: "Delivered",
      icon: <FaCheckCircle />,
      done: status === "delivered",
    },
  ];

  const getParcelStatusBanner = () => {
    if (isNegative) {
      return {
        tone: "bg-red-50 border-red-200 text-red-700",
        title: `Order ${status}`,
        subtitle: "This order will not proceed further.",
      };
    }
    if (status === "delivered") {
      return {
        tone: "bg-green-50 border-green-200 text-green-800",
        title: "Order Delivered Successfully",
        subtitle: order.deliveredAt
          ? `Delivered at ${formatDateTime(order.deliveredAt)}`
          : "Parcel reached the customer.",
      };
    }
    if (status === "onTheWay" || status === "outForDelivery") {
      return {
        tone: "bg-purple-50 border-purple-200 text-purple-800",
        title: "Parcel is With Rider — Out for Delivery",
        subtitle: order.handedOverToRiderAt
          ? `Handed to rider at ${formatDateTime(order.handedOverToRiderAt)}`
          : "Rider is heading to the customer.",
      };
    }
    if (status === "pickedUp") {
      return {
        tone: "bg-blue-50 border-blue-200 text-blue-800",
        title: "Parcel Handed Over to Rider",
        subtitle: order.handedOverToRiderAt
          ? `Picked up at ${formatDateTime(order.handedOverToRiderAt)}`
          : "Parcel has reached the rider.",
      };
    }
    if (status === "ready") {
      return hasRider
        ? {
            tone: "bg-cyan-50 border-cyan-200 text-cyan-900",
            title: "Order Ready — Rider Assigned (Pending Handover)",
            subtitle:
              role === "restaurant"
                ? "Click 'Hand Over Parcel to Rider' once handed over."
                : "Rider is ready to pick up the parcel.",
          }
        : {
            tone: "bg-amber-50 border-amber-200 text-amber-800",
            title: "Order Ready — Waiting for Rider",
            subtitle: "Waiting for a delivery partner to accept this order.",
          };
    }
    if (status === "preparing") {
      return {
        tone: "bg-indigo-50 border-indigo-200 text-indigo-800",
        title: hasRider
          ? "Preparing Food — Rider Already Assigned"
          : "Food is Being Prepared",
        subtitle:
          role === "restaurant"
            ? "Mark the order as 'Ready' once packed."
            : "Restaurant is preparing your order.",
      };
    }
    if (status === "accepted") {
      return {
        tone: "bg-sky-50 border-sky-200 text-sky-800",
        title: hasRider
          ? "Order Accepted — Rider Assigned"
          : "Order Accepted by Restaurant",
        subtitle:
          role === "restaurant"
            ? "Start preparing the order when kitchen begins."
            : "Restaurant accepted the order.",
      };
    }
    return {
      tone: "bg-amber-50 border-amber-200 text-amber-800",
      title: "Waiting for Restaurant Confirmation",
      subtitle:
        role === "restaurant"
          ? "Accept or reject this incoming order."
          : "Restaurant will confirm shortly.",
    };
  };

  const banner = getParcelStatusBanner();
  const history = Array.isArray(order?.statusHistory)
    ? [...order.statusHistory].sort(
        (a, b) => new Date(b.timestamp) - new Date(a.timestamp),
      )
    : [];

  return (
    <div className="space-y-3">
      {/* Status Summary Banner */}
      <div
        className={`rounded-lg border px-3 py-2 flex flex-wrap justify-between items-center gap-2 ${banner.tone}`}
      >
        <div className="flex items-center gap-2">
          {isNegative ? (
            <FaTimesCircle className="shrink-0" />
          ) : (
            <FaBoxOpen className="shrink-0" />
          )}
          <div>
            <p className="text-xs font-bold">{banner.title}</p>
            <p className="text-[11px] opacity-85">{banner.subtitle}</p>
          </div>
        </div>

        {/* Rider Quick Pill */}
        {!isNegative && (
          <div className="text-[11px]">
            {hasRider ? (
              <div className="flex flex-wrap items-center gap-2 bg-white/80 rounded-full px-2.5 py-1 border border-current/20">
                <FaMotorcycle />
                <span className="font-semibold">
                  {riderUser?.fullName || "Rider Assigned"}
                </span>
                {riderUser?.phone && (
                  <span className="flex items-center gap-1 opacity-85">
                    <FaPhoneAlt className="text-[10px]" />
                    {riderUser.phone}
                  </span>
                )}
                {vehicle?.vehicleNumber && (
                  <span className="opacity-75">({vehicle.vehicleNumber})</span>
                )}
              </div>
            ) : (
              <span className="bg-white/70 rounded-full px-2.5 py-1 border border-current/20 font-medium">
                Rider: Not assigned yet
              </span>
            )}
          </div>
        )}
      </div>

      {/* Horizontal Stepper */}
      {!isNegative && (
        <div className="overflow-x-auto pb-1">
          <div className="flex items-start justify-between min-w-[460px] gap-1 px-1">
            {steps.map((step, idx) => (
              <div
                key={step.key}
                className="flex-1 flex flex-col items-center relative"
              >
                {idx < steps.length - 1 && (
                  <div
                    className={`absolute top-3.5 left-1/2 w-full h-0.5 ${
                      steps[idx + 1].done
                        ? "bg-(--color-primary)"
                        : "bg-(--color-base-300)"
                    }`}
                  />
                )}
                <div
                  className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs border-2 transition ${
                    step.done
                      ? "bg-(--color-primary) text-white border-(--color-primary)"
                      : "bg-white text-(--color-secondary) border-(--color-base-300)"
                  }`}
                >
                  {step.icon}
                </div>
                <span
                  className={`mt-1 text-[10px] font-semibold text-center leading-tight ${
                    step.done
                      ? "text-(--color-primary)"
                      : "text-(--color-secondary)"
                  }`}
                >
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Detailed Status History */}
      {history.length > 0 && (
        <div className="bg-white/70 rounded-lg border border-(--color-base-300) p-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-(--color-neutral) mb-1.5">
            Order Timeline
          </p>
          <ul className="space-y-1">
            {history.map((entry, idx) => (
              <li
                key={entry._id || `${entry.status}-${idx}`}
                className="flex flex-wrap justify-between gap-2 text-[11px] text-(--color-neutral)"
              >
                <span>
                  <span className="font-semibold text-(--color-base-content)">
                    {HISTORY_STATUS_LABELS[entry.status] || entry.status}
                  </span>
                  {entry.note ? ` — ${entry.note}` : ""}
                </span>
                <span className="text-(--color-secondary) whitespace-nowrap">
                  {formatDateTime(entry.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default OrderTrackingTimeline;
