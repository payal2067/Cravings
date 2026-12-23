import { useState } from "react";
import { MdEdit } from "react-icons/md";
import api from "../../../../config/ApiConfig";
import toast from "react-hot-toast";

const RiderBankingDetails = ({ riderData, setRiderData }) => {
  const [editing, setEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    bankName: riderData?.financialDetails?.bankName || "",
    accountNumber: riderData?.financialDetails?.accountNumber || "",
    ifscCode: riderData?.financialDetails?.ifscCode || "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (
      !formData.bankName.trim() ||
      !String(formData.accountNumber).trim() ||
      !formData.ifscCode.trim()
    ) {
      toast.error("All banking fields are required");
      return;
    }

    try {
      setIsLoading(true);
      const res = await api.put("/rider/update-banking-details", formData);
      setRiderData(res.data.data);
      sessionStorage.setItem("cravingRider", JSON.stringify(res.data.data));
      toast.success(res.data.message);
      setEditing(false);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to update banking details. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      bankName: riderData?.financialDetails?.bankName || "",
      accountNumber: riderData?.financialDetails?.accountNumber || "",
      ifscCode: riderData?.financialDetails?.ifscCode || "",
    });
    setEditing(false);
  };

  return (
    <div className="bg-(--color-base-100) rounded-lg p-3">
      <div className="flex justify-between items-center border-b border-(--color-secondary) pb-2 mb-3">
        <h3 className="text-sm font-semibold text-(--color-primary)">
          Banking Details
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
          <label className="text-xs font-semibold">Bank Name</label>
          <input
            type="text"
            name="bankName"
            value={formData.bankName}
            onChange={handleChange}
            placeholder="e.g. State Bank of India"
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>
        <div>
          <label className="text-xs font-semibold">Account Number</label>
          <input
            type="text"
            name="accountNumber"
            value={formData.accountNumber}
            onChange={handleChange}
            placeholder="Enter account number"
            disabled={!editing}
            className={`w-full px-1.5 py-1 border border-(--color-secondary) rounded ${
              editing ? "bg-white" : "bg-(--color-base-100)"
            }`}
          />
        </div>
        <div>
          <label className="text-xs font-semibold">IFSC Code</label>
          <input
            type="text"
            name="ifscCode"
            value={formData.ifscCode}
            onChange={handleChange}
            placeholder="e.g. SBIN0001234"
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

export default RiderBankingDetails;
