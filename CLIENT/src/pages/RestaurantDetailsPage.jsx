import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../config/ApiConfig";
import toast from "react-hot-toast";
import Loader from "../components/Loader";
import {
  FaArrowLeft,
  FaStar,
  FaMapMarkerAlt,
  FaClock,
  FaPlus,
} from "react-icons/fa";

const RestaurantDetailsPage = () => {
  const navigate = useNavigate();
  const { restaurantId } = useParams();

  const [restaurantDetails, setRestaurantDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchRestaurantDetails = async () => {
    try {
      setIsLoading(true);

      const response = await api.get(
        `/public/restaurant-detail/${restaurantId}`
      );

      setRestaurantDetails(response.data.data);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to load restaurant details."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRestaurantDetails();
  }, [restaurantId]);

  if (isLoading) {
    return <Loader height="100vh" width="100%" />;
  }

  if (!restaurantDetails) {
    return (
      <div className="container py-5 text-center">
        <h3>Restaurant Not Found</h3>
      </div>
    );
  }

  const restaurant = restaurantDetails.restaurantId;
  const menuItems = restaurantDetails.menuItems || [];

  return (
    <div
      className="container-fluid py-4 bg-(--color-base-200)"
      style={{
        background: "#f8f3ed",
        minHeight: "100vh",
      }}
    >
      {/* Back Button */}

      <button
        className="btn btn-outline-dark mb-4 flex justify-center items-center text-(--color-primary) px-28 text-xl"
        onClick={() => navigate(-1)}
      >
        <FaArrowLeft className="me-2" />
        Back to Restaurants
      </button>

      {/* Restaurant Header */}

      <div className="card border-0 shadow-md mb-5 px-40   ">
        <div className="row flex gap-10">

          <div className="col-lg-3 col-md-4 mb-3">

            <img
              src={
                restaurant?.coverImage?.url ||
                "https://placehold.co/500x300"
              }
              alt={restaurant?.restaurantName}
              className="img-fluid rounded"
              style={{
                width: "80%",
                height: "150px",
                objectFit: "cover",
              }}
            />

          </div>

          <div className="col-lg-9 col-md-8">

            <h2 className="fw-bold text-2xl ">
              {restaurant?.restaurantName}
            </h2>

            <div className="mt-3">

              <p className="mb-2 flex ">
                <FaStar className="text-warning me-2 " />
                {restaurant?.rating || 0}
                {" "}
                ({restaurant?.reviews || 0} Reviews)
              </p>

              <p className="mb-2 flex">
                {Array.isArray(restaurant?.cuisine)
                  ? restaurant.cuisine.join(", ")
                  : restaurant?.cuisine}
              </p>

              <p className="mb-2 flex">
                <FaMapMarkerAlt className="me-2" />
                {restaurant?.address},
                {" "}
                {restaurant?.city}
              </p>

              <p className="flex">
                <FaClock className="me-2 " />
                {restaurant?.openingTime}
                {" - "}
                {restaurant?.closingTime}
              </p>

            </div>

          </div>

        </div>
      </div>

      {/* Menu */}

      <h3 className="fw-bold mb-4 text-2xl ">Menu</h3>

      {menuItems.length === 0 ? (
        <div className="alert alert-warning">
          No menu available.
        </div>
      ) : (
        menuItems.map((item) => (
          <div
            className="card shadow-sm border-0 mb-4 "
            key={item._id}
          >
            <div className="row align-items-center p-3">

              <div className="col-lg-2 col-md-3">

                <img
                  src={
                    item?.image?.url ||
                    item?.menuImage?.url ||
                    "https://placehold.co/150"
                  }
                  alt={item.itemName}
                  className="img-fluid rounded"
                  style={{
                    width: "120px",
                    height: "120px",
                    objectFit: "cover",
                  }}
                />

              </div>

              <div className="col-lg-8 col-md-6">

                <div className="d-flex align-items-center mb-2">

                  <h5 className="fw-bold me-3">
                    {item.itemName}
                  </h5>

                  <span
                    className={`badge ${
                      item.category === "Veg"
                        ? "bg-success"
                        : "bg-danger"
                    }`}
                  >
                    {item.category}
                  </span>

                </div>

                <p className="text-muted">
                  {item.description}
                </p>

              </div>

              <div className="col-lg-2 col-md-3 text-end">

                <h4 className="text-danger">
                  ₹{item.price}
                </h4>

                <button className="btn btn-warning text-white">
                  <FaPlus className="me-2" />
                  Add
                </button>

              </div>

            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default RestaurantDetailsPage;