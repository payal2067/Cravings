import { useState } from "react";
import { MdEdit } from "react-icons/md";
import api from "../../../../config/ApiConfig";
import toast from "react-hot-toast";

const VehicleInformation = ({ riderData, setRiderData }) => {
  const [editing, setEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    vehicleType: riderData?.vehicleDetails?.vehicleType || "",
    vehicleNumber: riderData?.vehicleDetails?.vehicleNumber || "",
    vehicleModel: riderData?.vehicleDetails?.vehicleModel || "",
    vehicleColor: riderData?.vehicleDetails?.vehicleColor || "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (
      !formData.vehicleType.trim() ||
      !formData.vehicleNumber.trim() ||
      !formData.vehicleModel.trim() ||
      !formData.vehicleColor.trim()
    ) {
      toast.error("All vehicle fields are required");
      return;
    }

    try {
      setIsLoading(true);
      const res = await api.put("/rider/update-vehicle-info", formData);
      setRiderData(res.data.data);
      sessionStorage.setItem("cravingRider", JSON.stringify(res.data.data));
      toast.success(res.data.message);
      setEditing(false);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to update vehicle details. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      vehicleType: riderData?.vehicleDetails?.vehicleType || "",
      vehicleNumber: riderData?.vehicleDetails?.vehicleNumber || "",
      vehicleModel: riderData?.vehicleDetails?.vehicleModel || "",
      vehicleColor: riderData?.vehicleDetails?.vehicleColor || "",
    });
    setEditing(false);
  };

  return (
    <div className="bg-(--color-base-100) rounded-lg p-3">
      <div className="flex justify-between items-center border-b border-(--color-secondary) pb-2 mb-3">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold text-(--color-primary)">
            Vehicle Information
          </h3>
          {riderData?.status && (
            <span
              className={`text-[11px] uppercase px-2 py-0.5 rounded-full font-semibold ${
                riderData.status === "active"
                  ? "bg-green-100 text-green-800"
                  : riderData.status === "blocked"
                    ? "bg-red-100 text-red-800"
                    : "bg-amber-100 text-amber-800"
              }`}
            >
              {riderData.status}
            </span>
          )}
        </div>

        {!editing ? (
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-1.5 bg-(--color-primary) text-(--color-primary-content) px-2 py-0.5 rounded text-xs"
          >
            <MdEdit /> Edit
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={isLoading}
              className="flex items-center gap-2 bg-(--color-primary) text-(--color-primary-content) px-2 py-0.5 rounded text-xs disabled:opacity-60"
            >
              {isLoading ? "Saving..." : "Save Changes"}
            </button>
            <button
              onClick={handleCancel}
              disabled={isLoading}
              className="flex items-center gap-2 bg-(--color-secondary) text-(--color-secondary-content) px-2 py-0.5 rounded text-xs"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="text-xs font-semibold">Vehicle Type</label>
          <select
            name="vehicleType"
            value={formData.vehicleType}
            onChange={handleChange}
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          >
            <option value="">Select type</option>
            <option value="Bike">Bike</option>
            <option value="Scooter">Scooter</option>
            <option value="EV Scooter">EV Scooter</option>
            <option value="Bicycle">Bicycle</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold">Vehicle Number</label>
          <input
            type="text"
            name="vehicleNumber"
            value={formData.vehicleNumber}
            onChange={handleChange}
            placeholder="e.g. MP04AB1234"
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>

        <div>
          <label className="text-xs font-semibold">Vehicle Model</label>
          <input
            type="text"
            name="vehicleModel"
            value={formData.vehicleModel}
            onChange={handleChange}
            placeholder="e.g. Honda Activa 6G"
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>

        <div>
          <label className="text-xs font-semibold">Vehicle Color</label>
          <input
            type="text"
            name="vehicleColor"
            value={formData.vehicleColor}
            onChange={handleChange}
            placeholder="e.g. Matte Black"
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>
      </div>
    </div>
  );
};

export default VehicleInformation;
