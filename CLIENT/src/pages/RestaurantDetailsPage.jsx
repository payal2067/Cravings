import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../components/Loader";
import { IoArrowBack, IoCartOutline } from "react-icons/io5";
import { TbChefHat } from "react-icons/tb";
import { useAuth } from "../context/AuthContext";
import RestaurantHero from "../components/publicRestaurantDetails/RestaurantHero";
import RestaurantInfoStrip from "../components/publicRestaurantDetails/RestaurantInfoStrip";
import RestaurantAbout from "../components/publicRestaurantDetails/RestaurantAbout";
import RestaurantGallery from "../components/publicRestaurantDetails/RestaurantGallery";
import RestaurantContact from "../components/publicRestaurantDetails/RestaurantContact";
import RestaurantSocialLinks from "../components/publicRestaurantDetails/RestaurantSocialLinks";
import RestaurantMenu from "../components/publicRestaurantDetails/RestaurantMenu";

const RestaurantDetailsPage = () => {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const { cartItemCount, cartSubtotal, cart } = useAuth();

  const [details, setDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        setIsLoading(true);
        const res = await api.get(`/public/restaurant-detail/${restaurantId}`);
        setDetails(res.data.data);
      } catch (error) {
        toast.error(
          error.response?.data?.message ||
            "Failed to load restaurant details. Please try again.",
        );
      } finally {
        setIsLoading(false);
      }
    };
    fetchDetails();
  }, [restaurantId]);

  if (isLoading) return <Loader height="100vh" width="100%" />;

  if (!details || !details.restaurantId) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-(--color-base-content)">
        <TbChefHat className="text-6xl text-(--color-secondary)" />
        <p className="text-lg font-semibold">Restaurant not found.</p>
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 px-4 py-2 bg-(--color-primary) text-(--color-primary-content) rounded-lg text-sm"
        >
          <IoArrowBack /> Go Back
        </button>
      </div>
    );
  }

  const restaurant = details.restaurantId;

  return (
    <div className="min-h-screen bg-(--color-base-200)">
      <RestaurantHero restaurant={restaurant} onBack={() => navigate(-1)} />
      <RestaurantInfoStrip restaurant={restaurant} />

      <div className="max-w-7xl mx-auto px-5 md:px-10 py-6 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
        {/* Left sidebar */}
        <div className="space-y-4">
          <RestaurantAbout description={restaurant.description} />
          <RestaurantGallery images={restaurant.restaurantImage} />
          <RestaurantContact restaurant={restaurant} />
          <RestaurantSocialLinks socialMediaLinks={restaurant.socialMediaLinks} />
        </div>

        {/* Right: Menu */}
        <RestaurantMenu restaurant={restaurant} menuItems={details.menuItems} />
      </div>

      {/* Floating View Cart Bar */}
      {cartItemCount > 0 && (
        <div className="sticky bottom-4 z-30 max-w-2xl mx-auto px-4 pb-4">
          <button
            type="button"
            onClick={() => navigate("/cart")}
            className="w-full flex items-center justify-between bg-(--color-primary) text-(--color-primary-content) px-5 py-3.5 rounded-2xl shadow-xl hover:opacity-95 transition"
          >
            <div className="flex flex-col items-start text-left">
              <span className="text-xs opacity-90">
                {cartItemCount} item{cartItemCount !== 1 ? "s" : ""} • ₹
                {cartSubtotal.toLocaleString("en-IN", {
                  maximumFractionDigits: 2,
                })}
              </span>
              {cart.restaurantName && (
                <span className="text-[11px] opacity-75 truncate max-w-[200px]">
                  {cart.restaurantName}
                </span>
              )}
            </div>
            <span className="flex items-center gap-1.5 font-bold text-sm">
              View Cart <IoCartOutline className="text-xl" />
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

export default RestaurantDetailsPage;