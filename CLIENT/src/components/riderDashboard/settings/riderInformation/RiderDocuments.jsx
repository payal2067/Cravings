import { useState } from "react";
import { MdEdit } from "react-icons/md";
import api from "../../../../config/ApiConfig";
import toast from "react-hot-toast";

const RiderDocuments = ({ riderData, setRiderData }) => {
  const [editing, setEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    drivingLicense: riderData?.documents?.drivingLicense || "",
    vehicleRegistrationCertificate:
      riderData?.documents?.vehicleRegistrationCertificate || "",
    insuranceCertificate: riderData?.documents?.insuranceCertificate || "",
    adharCard: riderData?.documents?.adharCard || "",
    panCard: riderData?.documents?.panCard || "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (
      !formData.drivingLicense.trim() ||
      !formData.vehicleRegistrationCertificate.trim() ||
      !formData.insuranceCertificate.trim() ||
      !formData.adharCard.trim() ||
      !formData.panCard.trim()
    ) {
      toast.error("All document fields are required");
      return;
    }

    try {
      setIsLoading(true);
      const res = await api.put("/rider/update-documents", formData);
      setRiderData(res.data.data);
      sessionStorage.setItem("cravingRider", JSON.stringify(res.data.data));
      toast.success(res.data.message);
      setEditing(false);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to update documents. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      drivingLicense: riderData?.documents?.drivingLicense || "",
      vehicleRegistrationCertificate:
        riderData?.documents?.vehicleRegistrationCertificate || "",
      insuranceCertificate: riderData?.documents?.insuranceCertificate || "",
      adharCard: riderData?.documents?.adharCard || "",
      panCard: riderData?.documents?.panCard || "",
    });
    setEditing(false);
  };

  return (
    <div className="bg-(--color-base-100) rounded-lg p-3">
      <div className="flex justify-between items-center border-b border-(--color-secondary) pb-2 mb-3">
        <h3 className="text-sm font-semibold text-(--color-primary)">
          Verification Documents
        </h3>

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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="text-xs font-semibold">Driving License Number</label>
          <input
            type="text"
            name="drivingLicense"
            value={formData.drivingLicense}
            onChange={handleChange}
            placeholder="e.g. MP0420220001234"
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>

        <div>
          <label className="text-xs font-semibold">
            Vehicle Registration Certificate (RC)
          </label>
          <input
            type="text"
            name="vehicleRegistrationCertificate"
            value={formData.vehicleRegistrationCertificate}
            onChange={handleChange}
            placeholder="RC Number"
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>

        <div>
          <label className="text-xs font-semibold">Insurance Certificate</label>
          <input
            type="text"
            name="insuranceCertificate"
            value={formData.insuranceCertificate}
            onChange={handleChange}
            placeholder="Policy Number"
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>

        <div>
          <label className="text-xs font-semibold">Aadhaar Card Number</label>
          <input
            type="text"
            name="adharCard"
            value={formData.adharCard}
            onChange={handleChange}
            placeholder="12-digit Aadhaar Number"
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>

        <div>
          <label className="text-xs font-semibold">PAN Card Number</label>
          <input
            type="text"
            name="panCard"
            value={formData.panCard}
            onChange={handleChange}
            placeholder="e.g. ABCDE1234F"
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

export default RiderDocuments;
