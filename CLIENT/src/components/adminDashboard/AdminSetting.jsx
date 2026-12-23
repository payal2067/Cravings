import { useEffect, useState } from "react";
import { RiLoader4Fill } from "react-icons/ri";
import AdminInformation from "./settings/AdminInformation";
import AdminCoreDetails from "./settings/AdminCoreDetails";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";

const tabs = [
  { id: "information", label: "Information" },
  { id: "coreDetails", label: "Address Book" },
];

const AdminSetting = () => {
  const [activeTab, setActiveTab] = useState("information");
  const [isActive, setIsActive] = useState(true);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  useEffect(() => {
    const fetchAdminStatus = async () => {
      try {
        const res = await api.get("/admin/get-admin-data");
        setIsActive(res.data?.data?.isActive ?? true);
      } catch (err) {
        console.log(err.message);
      }
    };
    fetchAdminStatus();
  }, []);

  const handleToggleActive = async () => {
    try {
      setIsUpdatingStatus(true);
      const nextState = !isActive;
      const res = await api.patch("/admin/update-profile", {
        isActive: nextState,
      });
      setIsActive(res.data?.data?.isActive ?? nextState);
      toast.success(
        nextState ? "Admin account set to Active" : "Admin account set to Inactive",
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to update account status",
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center border-b border-(--color-secondary)/50 mb-2">
        <div className="flex gap-3">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`p-2 uppercase text-sm font-medium cursor-pointer border-b-[3px] ${
                activeTab === tab.id
                  ? "text-(--color-primary) border-(--color-primary)"
                  : "border-transparent text-(--color-neutral)"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 pr-2">
          <label htmlFor="adminIsActive" className="text-xs font-semibold">
            Account Active
          </label>
          {isUpdatingStatus ? (
            <RiLoader4Fill className="animate-spin text-(--color-primary)" />
          ) : (
            <input
              id="adminIsActive"
              type="checkbox"
              checked={isActive}
              onChange={handleToggleActive}
              className="w-4 h-4 accent-(--color-primary) cursor-pointer"
            />
          )}
        </div>
      </div>

      <div className="flex-1 overflow-hidden rounded-lg bg-(--color-base-200) p-2">
        {activeTab === "information" && <AdminInformation />}
        {activeTab === "coreDetails" && <AdminCoreDetails />}
      </div>
    </div>
  );
};

export default AdminSetting;
