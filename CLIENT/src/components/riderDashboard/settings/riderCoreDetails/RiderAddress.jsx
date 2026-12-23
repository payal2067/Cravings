import { useState } from "react";
import { MdEdit } from "react-icons/md";
import api from "../../../../config/ApiConfig";
import toast from "react-hot-toast";

const RiderAddress = ({ riderData, setRiderData }) => {
  const [editing, setEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [formData, setFormData] = useState({
    address: riderData?.currentAddress?.address || "",
    city: riderData?.currentAddress?.city || "",
    state: riderData?.currentAddress?.state || "",
    pinCode: riderData?.currentAddress?.pinCode || "",
    country: riderData?.currentAddress?.country || "",
    geoLat: riderData?.currentLocation?.lat || "",
    geoLon: riderData?.currentLocation?.lon || "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser");
      return;
    }

    setIsFetchingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setFormData((prev) => ({
          ...prev,
          geoLat: String(latitude),
          geoLon: String(longitude),
        }));
        setIsFetchingLocation(false);
        toast.success("Current location captured");
      },
      (error) => {
        console.error("Error getting location:", error);
        toast.error("Unable to fetch current location");
        setIsFetchingLocation(false);
      },
    );
  };

  const handleSave = async () => {
    if (
      !formData.address.trim() ||
      !formData.city.trim() ||
      !formData.state.trim() ||
      !String(formData.pinCode).trim() ||
      !formData.country.trim()
    ) {
      toast.error("All address fields are required");
      return;
    }

    try {
      setIsLoading(true);
      const res = await api.put("/rider/update-address", formData);
      setRiderData(res.data.data);
      sessionStorage.setItem("cravingRider", JSON.stringify(res.data.data));
      toast.success(res.data.message);
      setEditing(false);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to update address. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      address: riderData?.currentAddress?.address || "",
      city: riderData?.currentAddress?.city || "",
      state: riderData?.currentAddress?.state || "",
      pinCode: riderData?.currentAddress?.pinCode || "",
      country: riderData?.currentAddress?.country || "",
      geoLat: riderData?.currentLocation?.lat || "",
      geoLon: riderData?.currentLocation?.lon || "",
    });
    setEditing(false);
  };

  return (
    <div className="bg-(--color-base-100) rounded-lg p-3">
      <div className="flex flex-wrap justify-between items-center gap-2 border-b border-(--color-secondary) pb-2 mb-3">
        <h3 className="text-sm font-semibold text-(--color-primary)">
          Current Address & Location
        </h3>

        {!editing ? (
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-1.5 bg-(--color-primary) text-(--color-primary-content) px-2 py-0.5 rounded text-xs"
          >
            <MdEdit /> Edit
          </button>
        ) : (
          <div className="flex flex-wrap gap-2 justify-end">
            <button
              onClick={handleGetLocation}
              disabled={isFetchingLocation}
              className="flex items-center gap-2 border border-(--color-primary) text-(--color-primary) px-2 py-0.5 rounded text-xs hover:bg-(--color-primary) hover:text-(--color-primary-content)"
            >
              {isFetchingLocation
                ? "Getting Current Location..."
                : "Get Current Location"}
            </button>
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
        <div>
          <label className="text-xs font-semibold">Address</label>
          <input
            type="text"
            name="address"
            value={formData.address}
            onChange={handleChange}
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>
        <div>
          <label className="text-xs font-semibold">City</label>
          <input
            type="text"
            name="city"
            value={formData.city}
            onChange={handleChange}
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>
        <div>
          <label className="text-xs font-semibold">State</label>
          <input
            type="text"
            name="state"
            value={formData.state}
            onChange={handleChange}
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>
        <div>
          <label className="text-xs font-semibold">Pin Code</label>
          <input
            type="text"
            name="pinCode"
            value={formData.pinCode}
            onChange={handleChange}
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>
        <div>
          <label className="text-xs font-semibold">Country</label>
          <input
            type="text"
            name="country"
            value={formData.country}
            onChange={handleChange}
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs font-semibold">Latitude</label>
            <input
              type="text"
              name="geoLat"
              value={formData.geoLat}
              onChange={handleChange}
              placeholder="e.g. 23.2599"
              disabled
              className="w-full px-1.5 py-1 border border-(--color-secondary) bg-(--color-base-100) rounded text-(--color-secondary)"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">Longitude</label>
            <input
              type="text"
              name="geoLon"
              value={formData.geoLon}
              onChange={handleChange}
              placeholder="e.g. 77.4126"
              disabled
              className="w-full px-1.5 py-1 border border-(--color-secondary) bg-(--color-base-100) rounded text-(--color-secondary)"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default RiderAddress;
