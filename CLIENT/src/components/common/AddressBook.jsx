import { useCallback, useEffect, useState } from "react";
import { MdEdit, MdDelete, MdAdd, MdLocationOn, MdStar } from "react-icons/md";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../Loader";
import NoDataFound from "../NoDataFound";

const EMPTY_FORM = {
  name: "",
  address: "",
  city: "",
  state: "",
  pinCode: "",
  country: "India",
  addressType: "home",
  isDefault: false,
  geoLat: "",
  geoLon: "",
};

const AddressBook = ({ apiBase, defaultAddressType = "home", title = "Address Book" }) => {
  const [addresses, setAddresses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    ...EMPTY_FORM,
    addressType: defaultAddressType,
  });

  const dataEndpoint =
    apiBase === "/admin"
      ? "/admin/get-admin-data"
      : "/customer/get-customer-data";

  const fetchAddresses = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await api.get(dataEndpoint);
      setAddresses(res.data?.data?.addressBook || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load addresses");
    } finally {
      setIsLoading(false);
    }
  }, [dataEndpoint]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchAddresses();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchAddresses]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const resetForm = () => {
    setFormData({ ...EMPTY_FORM, addressType: defaultAddressType });
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (addr) => {
    setFormData({
      name: addr.name || "",
      address: addr.address || "",
      city: addr.city || "",
      state: addr.state || "",
      pinCode: addr.pinCode || "",
      country: addr.country || "India",
      addressType: addr.addressType || defaultAddressType,
      isDefault: Boolean(addr.isDefault),
      geoLat: addr.geolocation?.lat || "",
      geoLon: addr.geolocation?.lon || "",
    });
    setEditingId(addr._id);
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, address, city, state, pinCode, country } = formData;
    if (!name.trim() || !address.trim() || !city.trim() || !state.trim() || !pinCode.trim() || !country.trim()) {
      toast.error("Please fill all required address fields");
      return;
    }

    const payload = {
      name: formData.name.trim(),
      address: formData.address.trim(),
      city: formData.city.trim(),
      state: formData.state.trim(),
      pinCode: formData.pinCode.trim(),
      country: formData.country.trim(),
      addressType: formData.addressType,
      isDefault: formData.isDefault,
      geolocation: {
        lat: formData.geoLat.trim(),
        lon: formData.geoLon.trim(),
      },
    };

    try {
      setIsSaving(true);
      const res = editingId
        ? await api.put(`${apiBase}/addresses/${editingId}`, payload)
        : await api.post(`${apiBase}/addresses`, payload);
      setAddresses(res.data?.data?.addressBook || []);
      toast.success(res.data?.message || "Address saved successfully");
      resetForm();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save address");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (addressId) => {
    try {
      const res = await api.delete(`${apiBase}/addresses/${addressId}`);
      setAddresses(res.data?.data?.addressBook || []);
      toast.success(res.data?.message || "Address deleted successfully");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete address");
    }
  };

  const handleSetDefault = async (addr) => {
    try {
      const res = await api.put(`${apiBase}/addresses/${addr._id}`, {
        name: addr.name,
        address: addr.address,
        city: addr.city,
        state: addr.state,
        pinCode: addr.pinCode,
        country: addr.country,
        addressType: addr.addressType,
        isDefault: true,
        geolocation: {
          lat: addr.geolocation?.lat || "",
          lon: addr.geolocation?.lon || "",
        },
      });
      setAddresses(res.data?.data?.addressBook || []);
      toast.success("Default address updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update default address");
    }
  };

  if (isLoading) {
    return <Loader height="300px" width="100%" />;
  }

  return (
    <div className="overflow-y-auto h-full p-4 space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h3 className="text-lg font-semibold text-(--color-base-content)">
            {title}
          </h3>
          <p className="text-xs text-(--color-secondary)">
            Manage your saved addresses and default location
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="flex items-center gap-1.5 bg-(--color-primary) text-(--color-primary-content) px-3 py-1.5 rounded text-sm font-medium hover:opacity-90"
          >
            <MdAdd className="text-lg" /> Add Address
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-(--color-base-100) border border-(--color-base-300) rounded-lg p-4 space-y-4"
        >
          <h4 className="font-semibold text-sm text-(--color-primary)">
            {editingId ? "Edit Address" : "Add New Address"}
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Label / Recipient Name *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g. Home, Main Office"
                className="w-full px-3 py-2 border border-(--color-base-300) bg-white rounded text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Address Type
              </label>
              <select
                name="addressType"
                value={formData.addressType}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-(--color-base-300) bg-white rounded text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
              >
                <option value="home">Home</option>
                <option value="work">Work</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Pin Code *
              </label>
              <input
                type="text"
                name="pinCode"
                value={formData.pinCode}
                onChange={handleChange}
                placeholder="e.g. 462001"
                className="w-full px-3 py-2 border border-(--color-base-300) bg-white rounded text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold mb-1">
                Street Address *
              </label>
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="House/Flat No., Street, Landmark"
                className="w-full px-3 py-2 border border-(--color-base-300) bg-white rounded text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">City *</label>
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="e.g. Bhopal"
                className="w-full px-3 py-2 border border-(--color-base-300) bg-white rounded text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">State *</label>
              <input
                type="text"
                name="state"
                value={formData.state}
                onChange={handleChange}
                placeholder="e.g. Madhya Pradesh"
                className="w-full px-3 py-2 border border-(--color-base-300) bg-white rounded text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Country *
              </label>
              <input
                type="text"
                name="country"
                value={formData.country}
                onChange={handleChange}
                placeholder="e.g. India"
                className="w-full px-3 py-2 border border-(--color-base-300) bg-white rounded text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Latitude (optional)
              </label>
              <input
                type="text"
                name="geoLat"
                value={formData.geoLat}
                onChange={handleChange}
                placeholder="e.g. 23.2599"
                className="w-full px-3 py-2 border border-(--color-base-300) bg-white rounded text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Longitude (optional)
              </label>
              <input
                type="text"
                name="geoLon"
                value={formData.geoLon}
                onChange={handleChange}
                placeholder="e.g. 77.4126"
                className="w-full px-3 py-2 border border-(--color-base-300) bg-white rounded text-sm focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  name="isDefault"
                  checked={formData.isDefault}
                  onChange={handleChange}
                  className="w-4 h-4 accent-(--color-primary)"
                />
                Set as default address
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              disabled={isSaving}
              className="px-3 py-1.5 rounded text-sm bg-(--color-secondary) text-(--color-secondary-content) hover:opacity-90"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-1.5 rounded text-sm bg-(--color-primary) text-(--color-primary-content) font-medium hover:opacity-90 disabled:opacity-60"
            >
              {isSaving ? "Saving..." : editingId ? "Update Address" : "Save Address"}
            </button>
          </div>
        </form>
      )}

      {addresses.length === 0 ? (
        <div className="bg-(--color-base-100) rounded-lg p-6 border border-(--color-base-300)">
          <NoDataFound height="180px" width="100%" text="No saved addresses yet" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {addresses.map((addr) => (
            <div
              key={addr._id}
              className={`bg-(--color-base-100) rounded-lg p-4 border ${
                addr.isDefault
                  ? "border-(--color-primary) shadow-sm"
                  : "border-(--color-base-300)"
              }`}
            >
              <div className="flex justify-between items-start gap-2 mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <MdLocationOn className="text-(--color-primary) text-lg" />
                  <h4 className="font-semibold text-(--color-base-content)">
                    {addr.name}
                  </h4>
                  <span className="text-[11px] uppercase px-2 py-0.5 rounded-full bg-(--color-base-200) text-(--color-neutral)">
                    {addr.addressType}
                  </span>
                  {addr.isDefault && (
                    <span className="flex items-center gap-0.5 text-[11px] px-2 py-0.5 rounded-full bg-(--color-primary)/15 text-(--color-primary) font-semibold">
                      <MdStar className="text-xs" /> Default
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleEdit(addr)}
                    title="Edit address"
                    className="p-1.5 rounded hover:bg-(--color-base-200) text-(--color-primary)"
                  >
                    <MdEdit />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(addr._id)}
                    title="Delete address"
                    className="p-1.5 rounded hover:bg-(--color-base-200) text-(--color-error)"
                  >
                    <MdDelete />
                  </button>
                </div>
              </div>
              <p className="text-sm text-(--color-neutral) leading-relaxed">
                {addr.address}
                <br />
                {addr.city}, {addr.state} - {addr.pinCode}
                <br />
                {addr.country}
              </p>
              {(addr.geolocation?.lat || addr.geolocation?.lon) && (
                <p className="text-xs text-(--color-secondary) mt-2">
                  Coords: {addr.geolocation?.lat || "-"}, {addr.geolocation?.lon || "-"}
                </p>
              )}
              {!addr.isDefault && (
                <button
                  type="button"
                  onClick={() => handleSetDefault(addr)}
                  className="mt-3 text-xs font-semibold text-(--color-primary) hover:underline"
                >
                  Set as Default
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AddressBook;
