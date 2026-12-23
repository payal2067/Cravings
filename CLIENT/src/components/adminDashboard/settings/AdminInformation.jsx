import { useState } from "react";
import { MdEdit, MdOutlineAddAPhoto, MdOutlineLockReset } from "react-icons/md";
import { useAuth } from "../../../context/AuthContext";
import api from "../../../config/ApiConfig";
import toast from "react-hot-toast";
import PasswordChangeModal from "../../commonModals/PasswordChangeModal";

const AdminInformation = () => {
  const { user, setUser } = useAuth();
  const [editingProfile, setEditingProfile] = useState(false);
  const [profilePic, setProfilePic] = useState(null);
  const [profilePicPreview, setProfilePicPreview] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPasswordChangeModalOpen, setIsPasswordChangeModalOpen] =
    useState(false);

  const [formData, setFormData] = useState({
    fullName: user?.fullName || "",
    email: user?.email || "",
    phone: user?.phone || "",
  });

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveProfile = async () => {
    if (!formData.fullName.trim() || !formData.phone.trim()) {
      toast.error("Full name and phone are required");
      return;
    }

    try {
      setIsLoading(true);
      const payload = new FormData();
      payload.append("fullName", formData.fullName.trim());
      payload.append("email", formData.email.trim().toLowerCase());
      payload.append("phone", formData.phone.trim());
      if (profilePic) {
        payload.append("displayPic", profilePic);
      }

      const response = await api.put(`/common/edit-profile`, payload);

      setUser(response.data.data);
      sessionStorage.setItem("cravingUser", JSON.stringify(response.data.data));
      setProfilePic(null);
      setProfilePicPreview(null);
      setEditingProfile(false);
      toast.success("Profile updated successfully!");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update profile");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelProfile = () => {
    setFormData({
      fullName: user?.fullName || "",
      email: user?.email || "",
      phone: user?.phone || "",
    });
    setProfilePic(null);
    setProfilePicPreview(null);
    setEditingProfile(false);
  };

  const handleProfilePicChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfilePicPreview(URL.createObjectURL(file));
    setProfilePic(file);
  };

  return (
    <>
      <div className="overflow-y-auto h-full p-4 space-y-6">
        <div className="bg-(--color-base-100) rounded-lg p-6 border border-(--color-base-300)">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
            <div>
              <h3 className="text-lg font-semibold text-(--color-base-content)">
                Admin Profile Information
              </h3>
              <p className="text-xs text-(--color-secondary)">
                Update your personal details and profile photo
              </p>
            </div>
            {!editingProfile ? (
              <div className="flex gap-3">
                <button
                  onClick={() => setEditingProfile(true)}
                  className="flex items-center gap-2 bg-(--color-primary) text-(--color-primary-content) px-3 py-1.5 rounded text-sm"
                >
                  <MdEdit /> Edit
                </button>
                <button
                  onClick={() => setIsPasswordChangeModalOpen(true)}
                  className="flex items-center gap-2 border border-(--color-primary) text-(--color-primary) px-3 py-1.5 rounded text-sm hover:bg-(--color-primary) hover:text-(--color-primary-content)"
                >
                  <MdOutlineLockReset /> Change Password
                </button>
              </div>
            ) : (
              <div className="flex gap-2 justify-end">
                <button
                  onClick={handleSaveProfile}
                  className="flex items-center gap-2 bg-(--color-primary) text-(--color-primary-content) px-3 py-1.5 rounded text-sm disabled:opacity-60"
                  disabled={isLoading}
                >
                  {isLoading ? "Saving..." : "Save Changes"}
                </button>
                <button
                  onClick={handleCancelProfile}
                  className="flex items-center gap-2 bg-(--color-secondary) text-(--color-secondary-content) px-3 py-1.5 rounded text-sm"
                  disabled={isLoading}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
            <div className="relative shrink-0">
              <div className="w-36 h-36">
                <img
                  src={profilePicPreview || user?.photo?.url}
                  alt="Profile"
                  className="w-full h-full rounded-full object-cover object-top border-2 border-(--color-primary)"
                />
              </div>

              {editingProfile && (
                <div
                  className="absolute cursor-pointer bottom-1 right-1 border border-(--color-base-300) p-2 rounded-full bg-(--color-base-200) shadow"
                  title="Change Photo"
                >
                  <label htmlFor="adminProfilePic" className="cursor-pointer">
                    <MdOutlineAddAPhoto className="text-xl" />
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    name="profilePic"
                    id="adminProfilePic"
                    className="hidden"
                    onChange={handleProfilePicChange}
                  />
                </div>
              )}
            </div>

            <div className="w-full space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
                <label className="block text-sm font-semibold">Full Name</label>
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleProfileChange}
                  className={`w-full px-3 py-2 border rounded md:col-span-4 ${
                    editingProfile
                      ? "border-(--color-secondary) bg-white"
                      : "border-transparent bg-(--color-base-200)/60"
                  }`}
                  disabled={!editingProfile}
                />

                <label className="block text-sm font-semibold">Email</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  className="w-full px-3 py-2 border border-transparent rounded md:col-span-4 bg-(--color-base-200)/60 text-(--color-secondary) cursor-not-allowed"
                  disabled
                />

                <label className="block text-sm font-semibold">Phone</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleProfileChange}
                  className={`w-full px-3 py-2 border rounded md:col-span-4 ${
                    editingProfile
                      ? "border-(--color-secondary) bg-white"
                      : "border-transparent bg-(--color-base-200)/60"
                  }`}
                  disabled={!editingProfile}
                />

                <label className="block text-sm font-semibold">Role</label>
                <span className="md:col-span-4 inline-block w-fit uppercase text-xs font-semibold px-3 py-1 rounded-full bg-(--color-primary)/15 text-(--color-primary)">
                  {user?.userType || "admin"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isPasswordChangeModalOpen && (
        <PasswordChangeModal
          open={isPasswordChangeModalOpen}
          onClose={() => setIsPasswordChangeModalOpen(false)}
        />
      )}
    </>
  );
};

export default AdminInformation;
