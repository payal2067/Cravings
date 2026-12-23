import { useState } from "react";
import { FaStar } from "react-icons/fa";

const RATING_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

const formatReviewDate = (dateStr) =>
  dateStr
    ? new Date(dateStr).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

export const StarRatingInput = ({ value, onChange, label }) => {
  const [hovered, setHovered] = useState(0);
  const activeValue = hovered || value || 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            aria-label={`Rate ${star} out of 5`}
            onClick={() => onChange(star)}
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            className="p-0.5 transition-transform hover:scale-110 focus:outline-none"
          >
            <FaStar
              className={`text-lg ${
                star <= activeValue ? "text-amber-400" : "text-gray-300"
              }`}
            />
          </button>
        ))}
      </div>
      {activeValue > 0 && (
        <span className="text-xs font-medium text-amber-700">
          {activeValue}/5 • {RATING_LABELS[activeValue]}
        </span>
      )}
    </div>
  );
};

export const StarRatingDisplay = ({ rating, size = "text-sm" }) => {
  const safeRating = Number(rating || 0);
  return (
    <div className="inline-flex items-center gap-1">
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <FaStar
            key={star}
            className={`${size} ${
              star <= Math.round(safeRating) ? "text-amber-400" : "text-gray-300"
            }`}
          />
        ))}
      </div>
      <span className="text-xs font-semibold text-(--color-base-content)">
        {safeRating.toFixed(1)}
      </span>
    </div>
  );
};

export const FeedbackSummaryCard = ({
  title,
  ratingData,
  customerName,
  emptyText = "Not rated yet",
}) => {
  if (!ratingData?.rating) {
    return (
      <div className="rounded-lg border border-dashed border-(--color-base-300) bg-white/70 px-3 py-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-(--color-neutral)">
          {title}
        </span>
        <span className="text-xs text-(--color-secondary)">{emptyText}</span>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2.5 space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-amber-900">{title}</span>
          <StarRatingDisplay rating={ratingData.rating} size="text-xs" />
        </div>
        <span className="text-[11px] text-(--color-secondary)">
          {customerName ? `${customerName} • ` : ""}
          {formatReviewDate(ratingData.submittedAt)}
        </span>
      </div>
      {ratingData.feedback && (
        <p className="text-xs text-(--color-base-content) italic">
          &ldquo;{ratingData.feedback}&rdquo;
        </p>
      )}
    </div>
  );
};
