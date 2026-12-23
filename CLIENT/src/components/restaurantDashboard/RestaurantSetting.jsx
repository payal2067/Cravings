import { useState, useEffect, useCallback } from "react";
import api from "../../config/ApiConfig";
import toast from "react-hot-toast";
import { RiLoader4Fill } from "react-icons/ri";
import { useAuth } from "../../context/AuthContext";
import CoreDetails from "./settings/RestaurantCoreDetails/Index";
import Information from "./settings/restaurantInformation/Index";
import RestaurantPhotos from "./settings/RestaurantPhotos";
import Loader from "../../components/Loader";

const RestaurantSetting = () => {
  const { user } = useAuth();
  const userId = user?._id;
  const Tabs = [
    { id: "information", label: "Information" },
    { id: "coreDetails", label: "Core Details" },
    { id: "photos", label: "Photos" },
  ];
  const [activeTab, setActiveTab] = useState("information");

  const [isLoadingResturantOpen, setIsLoadingResturantOpen] = useState(true);
  const [isRestaurantOpen, setIsRestaurantOpen] = useState(
    () => sessionStorage.getItem("RestaurantOpen") === "true",
  );

  //Load Restaurant Data
  const [isLoadingRestaurant, setIsLoadingRestaurant] = useState(false);

  const fetchRestaurantData = useCallback(async () => {
    try {
      setIsLoadingRestaurant(true);
      setIsLoadingResturantOpen(true);

      const res = await api.get(
        `/restaurant/get-resturant-data?id=${userId}`,
      );
      sessionStorage.setItem(
        "cravingRestaurant",
        JSON.stringify(res.data.data),
      );
      sessionStorage.setItem("RestaurantOpen", res.data.data.isOpen);

      setIsRestaurantOpen(res.data.data.isOpen);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Unknown error occurred fetching restaurant. Please try again.",
      );
    } finally {
      setIsLoadingRestaurant(false);
      setIsLoadingResturantOpen(false);
    }
  }, [userId]);

  const handleRestaurantOpen = async () => {
    try {
      setIsLoadingResturantOpen(true);

      const res = await api.patch(
        `/restaurant/change-open-status/${!isRestaurantOpen}?id=${user._id}`,
      );
      setIsRestaurantOpen(res.data.data.isOpen);
      sessionStorage.setItem(
        "cravingRestaurant",
        JSON.stringify(res.data.data),
      );
      sessionStorage.setItem("RestaurantOpen", res.data.data.isOpen);

      toast.success(res.data.message);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Unknown error occurred while Opening the Restaurant. Please try again.",
      );
    } finally {
      setIsLoadingResturantOpen(false);
    }
  };

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) fetchRestaurantData();
    });
    return () => {
      cancelled = true;
    };
  }, [userId, fetchRestaurantData]);

  return (
    <>
      <div className=" h-full flex flex-col">
        {isLoadingRestaurant ? (
          <Loader height="100%" width="100%" />
        ) : (
          <>
            <div className="border-b border-(--color-secondary)/50 flex justify-between mb-2 w-full">
              <div className="flex gap-3 ">
                {Tabs.map((tab, idx) => (
                  <div
                    key={idx}
                    className={`p-2 uppercase cursor-pointer ${activeTab === tab.id ? "text-(--color-primary) border-b-3 border-(--color-primary)" : ""}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <label className="w-22 text-xs font-semibold">
                  Currently Open
                </label>
                {isLoadingResturantOpen || isLoadingRestaurant ? (
                  <RiLoader4Fill className="animate-spin" />
                ) : (
                  <input
                    type="checkbox"
                    name="isOpen"
                    checked={isRestaurantOpen}
                    onChange={handleRestaurantOpen}
                    className=" w-4 h-4 accent-(--color-primary)"
                  />
                )}
              </div>
            </div>
            <div className="h-full rounded-lg bg-(--color-base-200) p-2">
              {activeTab === "information" && <Information />}
              {activeTab === "coreDetails" && <CoreDetails />}
              {activeTab === "photos" && <RestaurantPhotos />}
            </div>
          </>
        )}
      </div>
    </>
  );
};

export default RestaurantSetting;