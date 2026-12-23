import { useCallback, useEffect, useState } from "react";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import { RiLoader4Fill } from "react-icons/ri";
import { useAuth } from "../../context/AuthContext";
import Loader from "../../components/Loader";
import Information from "./settings/riderInformation/Index";
import CoreDetails from "./settings/riderCoreDetails/Index";
import RiderPhotos from "./settings/RiderPhotos";

const TABS = [
  { id: "information", label: "Information" },
  { id: "coreDetails", label: "Core Details" },
  { id: "photos", label: "Photos" },
];

const RiderSetting = () => {
  const { user } = useAuth();
  const userId = user?._id;
  const [activeTab, setActiveTab] = useState("information");
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(true);
  const [isAvailable, setIsAvailable] = useState(
    () => sessionStorage.getItem("RiderAvailable") === "true",
  );
  const [isLoadingRider, setIsLoadingRider] = useState(false);
  const [riderData, setRiderData] = useState({});

  const fetchRiderData = useCallback(async () => {
    try {
      setIsLoadingRider(true);
      setIsLoadingAvailability(true);
      const res = await api.get(`/rider/get-rider-data?id=${userId}`);
      const data = res.data?.data || {};
      setRiderData(data);
      sessionStorage.setItem("cravingRider", JSON.stringify(data));
      sessionStorage.setItem("RiderAvailable", String(Boolean(data.isAvailable)));
      setIsAvailable(Boolean(data.isAvailable));
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to fetch rider data. Please try again.",
      );
    } finally {
      setIsLoadingRider(false);
      setIsLoadingAvailability(false);
    }
  }, [userId]);

  const handleAvailabilityToggle = async () => {
    try {
      setIsLoadingAvailability(true);
      const nextStatus = !isAvailable;
      const res = await api.patch(`/rider/change-availability/${nextStatus}`);
      const data = res.data?.data || {};
      setRiderData(data);
      setIsAvailable(Boolean(data.isAvailable));
      sessionStorage.setItem("cravingRider", JSON.stringify(data));
      sessionStorage.setItem("RiderAvailable", String(Boolean(data.isAvailable)));
      toast.success(res.data?.message || "Availability updated");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to update availability. Please try again.",
      );
    } finally {
      setIsLoadingAvailability(false);
    }
  };

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchRiderData();
    });
    return () => {
      cancelled = true;
    };
  }, [userId, fetchRiderData]);

  return (
    <div className="h-full flex flex-col">
      {isLoadingRider ? (
        <Loader height="100%" width="100%" />
      ) : (
        <>
          <div className="border-b border-(--color-secondary)/50 flex justify-between items-center mb-2 w-full">
            <div className="flex gap-3">
              {TABS.map((tab) => (
                <div
                  key={tab.id}
                  className={`p-2 uppercase text-sm font-medium cursor-pointer ${
                    activeTab === tab.id
                      ? "text-(--color-primary) border-b-[3px] border-(--color-primary)"
                      : "text-(--color-neutral)"
                  }`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 pr-2">
              <label
                htmlFor="riderAvailableToggle"
                className="text-xs font-semibold"
              >
                Currently Available
              </label>
              {isLoadingAvailability || isLoadingRider ? (
                <RiLoader4Fill className="animate-spin text-(--color-primary)" />
              ) : (
                <input
                  id="riderAvailableToggle"
                  type="checkbox"
                  name="isAvailable"
                  checked={isAvailable}
                  onChange={handleAvailabilityToggle}
                  className="w-4 h-4 accent-(--color-primary) cursor-pointer"
                />
              )}
            </div>
          </div>

          <div className="flex-1 overflow-hidden rounded-lg bg-(--color-base-200) p-2">
            {activeTab === "information" && (
              <Information riderData={riderData} setRiderData={setRiderData} />
            )}
            {activeTab === "coreDetails" && (
              <CoreDetails riderData={riderData} setRiderData={setRiderData} />
            )}
            {activeTab === "photos" && (
              <RiderPhotos riderData={riderData} setRiderData={setRiderData} />
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default RiderSetting;
