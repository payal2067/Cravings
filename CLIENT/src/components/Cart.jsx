import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  IoCartOutline,
  IoArrowBack,
  IoLocationOutline,
  IoTrashOutline,
} from "react-icons/io5";
import {
  IoIosAddCircleOutline,
  IoIosRemoveCircleOutline,
} from "react-icons/io";
import { MdOutlineRestaurantMenu } from "react-icons/md";
import toast from "react-hot-toast";
import api from "../config/ApiConfig";
import { useAuth } from "../context/AuthContext";
import { foodTypeDot } from "./publicRestaurantDetails/helpers";
import defaultRestaurantImage from "../assets/Samplerestaurant.jpeg";

const PLATFORM_FEE = 5;
const DELIVERY_CHARGE = 30;
const FREE_DELIVERY_THRESHOLD = 499;
const TAX_RATE = 0.05;

const EMPTY_ADDRESS = {
  name: "",
  address: "",
  city: "",
  state: "",
  pinCode: "",
  country: "India",
};

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const Cart = () => {
  const navigate = useNavigate();
  const {
    user,
    isLogin,
    role,
    cart,
    cartItemCount,
    cartSubtotal,
    updateCartItemQty,
    removeFromCart,
    clearCart,
  } = useAuth();

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({
    ...EMPTY_ADDRESS,
    name: user?.fullName || "",
  });
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [razorpayConfigured, setRazorpayConfigured] = useState(true);
  const [isLoadingAddresses, setIsLoadingAddresses] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);

  useEffect(() => {
    if (!isLogin || role !== "customer") return;

    let isActive = true;
    const fetchCheckoutMeta = async () => {
      try {
        setIsLoadingAddresses(true);
        const [addrRes, rzpRes] = await Promise.all([
          api.get("/customer/get-customer-data"),
          api.get("/customer/razorpay/config").catch(() => null),
        ]);
        if (!isActive) return;

        if (rzpRes?.data?.data) {
          setRazorpayConfigured(Boolean(rzpRes.data.data.configured));
        }

        const list = addrRes.data?.data?.addressBook || [];
        setSavedAddresses(list);
        if (list.length > 0) {
          const defaultAddr = list.find((a) => a.isDefault) || list[0];
          setSelectedAddressId(defaultAddr._id);
          setUseNewAddress(false);
        } else {
          setUseNewAddress(true);
        }
      } catch (err) {
        if (isActive) {
          console.log(err.message);
          setUseNewAddress(true);
        }
      } finally {
        if (isActive) setIsLoadingAddresses(false);
      }
    };

    fetchCheckoutMeta();
    return () => {
      isActive = false;
    };
  }, [isLogin, role]);

  const deliveryCharge =
    cartSubtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_CHARGE;
  const taxAmount = Number((cartSubtotal * TAX_RATE).toFixed(2));
  const finalAmount = Number(
    (cartSubtotal + PLATFORM_FEE + taxAmount + deliveryCharge).toFixed(2),
  );

  const handleAddressInputChange = (e) => {
    const { name, value } = e.target;
    setNewAddress((prev) => ({ ...prev, [name]: value }));
  };

  const getSelectedDeliveryAddress = () => {
    if (useNewAddress || savedAddresses.length === 0) {
      if (
        !newAddress.name.trim() ||
        !newAddress.address.trim() ||
        !newAddress.city.trim() ||
        !newAddress.state.trim() ||
        !newAddress.pinCode.trim()
      ) {
        toast.error("Please fill all required delivery address fields");
        return null;
      }
      return {
        name: newAddress.name.trim(),
        address: newAddress.address.trim(),
        city: newAddress.city.trim(),
        state: newAddress.state.trim(),
        pinCode: newAddress.pinCode.trim(),
        country: newAddress.country.trim() || "India",
      };
    }

    const chosen = savedAddresses.find((a) => a._id === selectedAddressId);
    if (!chosen) {
      toast.error("Please select a delivery address");
      return null;
    }

    return {
      name: chosen.name,
      address: chosen.address,
      city: chosen.city,
      state: chosen.state,
      pinCode: chosen.pinCode,
      country: chosen.country || "India",
      geolocation: chosen.geolocation || { lat: "", lon: "" },
    };
  };

  const handleRazorpayPayment = async (deliveryAddress) => {
    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded || !window.Razorpay) {
      toast.error(
        "Unable to load Razorpay Checkout. Check your internet connection and try again.",
      );
      setIsPlacingOrder(false);
      return;
    }

    const orderItems = cart.items.map((item) => ({
      itemId: item.itemId,
      quantity: item.quantity,
    }));

    const createRes = await api.post("/customer/razorpay/create-order", {
      restaurantId: cart.restaurantId,
      items: orderItems,
      deliveryAddress,
      paymentMethod,
    });

    const { razorpayOrderId, amount, currency, keyId, restaurantName } =
      createRes.data.data;

    const rzpOptions = {
      key: keyId,
      amount,
      currency,
      name: "Cravings",
      description: `Order from ${restaurantName || cart.restaurantName || "Restaurant"}`,
      order_id: razorpayOrderId,
      prefill: {
        name: user?.fullName || deliveryAddress.name,
        email: user?.email || "",
        contact: user?.phone || "",
      },
      theme: {
        color: "#c2410c",
      },
      method:
        paymentMethod === "card"
          ? {
              upi: true,
              card: true,
              netbanking: false,
              wallet: false,
              emi: false,
              paylater: false,
            }
          : {
              upi: true,
              card: true,
              netbanking: true,
              wallet: true,
            },
      config:
        paymentMethod === "upi"
          ? {
              display: {
                blocks: {
                  upi_block: {
                    name: "Pay via UPI",
                    instruments: [{ method: "upi" }],
                  },
                },
                sequence: ["block.upi_block"],
                preferences: {
                  show_default_blocks: true,
                },
              },
            }
          : undefined,
      handler: async (response) => {
        try {
          setIsPlacingOrder(true);
          const verifyRes = await api.post("/customer/razorpay/verify-payment", {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            restaurantId: cart.restaurantId,
            items: orderItems,
            deliveryAddress,
            paymentMethod,
          });
          clearCart();
          toast.success(
            verifyRes.data?.message ||
              "Payment verified and order placed successfully!",
          );
          navigate("/customer-dashboard", { state: { activeTab: "orders" } });
        } catch (verifyError) {
          toast.error(
            verifyError.response?.data?.message ||
              "Payment verification failed. Please contact support.",
          );
        } finally {
          setIsPlacingOrder(false);
        }
      },
      modal: {
        ondismiss: () => {
          setIsPlacingOrder(false);
          toast("Payment cancelled. Your cart is saved.");
        },
      },
    };

    const rzp = new window.Razorpay(rzpOptions);
    rzp.on("payment.failed", (response) => {
      setIsPlacingOrder(false);
      toast.error(
        response?.error?.description ||
          "Payment failed. Please try again.",
      );
    });
    rzp.open();
  };

  const handlePlaceOrder = async () => {
    if (!isLogin || role !== "customer") {
      toast.error("Please login as a Customer to place an order");
      navigate("/login");
      return;
    }

    const deliveryAddress = getSelectedDeliveryAddress();
    if (!deliveryAddress) return;

    if (paymentMethod === "upi" || paymentMethod === "card") {
      try {
        setIsPlacingOrder(true);
        await handleRazorpayPayment(deliveryAddress);
      } catch (error) {
        setIsPlacingOrder(false);
        toast.error(
          error.response?.data?.message ||
            "Unable to start Razorpay payment. Please try again.",
        );
      }
      return;
    }

    try {
      setIsPlacingOrder(true);
      const payload = {
        restaurantId: cart.restaurantId,
        items: cart.items.map((item) => ({
          itemId: item.itemId,
          quantity: item.quantity,
        })),
        deliveryAddress,
        paymentMethod: "cod",
      };

      const res = await api.post("/customer/place-order", payload);
      clearCart();
      toast.success(res.data?.message || "Order placed successfully!");
      navigate("/customer-dashboard", { state: { activeTab: "orders" } });
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to place order. Please try again.",
      );
    } finally {
      setIsPlacingOrder(false);
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="min-h-[80vh] bg-(--color-base-200) flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-(--color-base-100) rounded-2xl p-10 shadow-sm border border-(--color-base-300) max-w-md w-full space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-(--color-primary)/10 flex items-center justify-center text-(--color-primary)">
            <IoCartOutline className="text-4xl" />
          </div>
          <h1 className="text-2xl font-bold text-(--color-base-content)">
            Your cart is empty
          </h1>
          <p className="text-sm text-(--color-secondary)">
            Add delicious dishes from your favorite restaurants to place an
            order.
          </p>
          <button
            type="button"
            onClick={() => navigate("/order-now")}
            className="w-full py-2.5 rounded-xl bg-(--color-primary) text-(--color-primary-content) font-semibold hover:opacity-95 transition"
          >
            Browse Restaurants
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] bg-(--color-base-200) py-6 px-4 md:px-10">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                cart.restaurantId
                  ? navigate(`/restaurant-details/${cart.restaurantId}`)
                  : navigate("/order-now")
              }
              className="flex items-center gap-1.5 text-sm text-(--color-neutral) bg-(--color-base-100) px-3 py-1.5 rounded-lg border border-(--color-base-300) hover:border-(--color-primary)"
            >
              <IoArrowBack /> Back to Menu
            </button>
            <div>
              <h1 className="text-2xl font-bold text-(--color-base-content)">
                Your Cart
              </h1>
              <p className="text-xs text-(--color-secondary)">
                {cartItemCount} item{cartItemCount !== 1 ? "s" : ""} from{" "}
                <span className="font-semibold text-(--color-primary)">
                  {cart.restaurantName || "Restaurant"}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-semibold text-(--color-error) border border-(--color-error)/40 px-3 py-1.5 rounded-lg hover:bg-(--color-error) hover:text-white transition"
          >
            Clear Cart
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
          {/* Left: Cart Items */}
          <div className="bg-(--color-base-100) rounded-2xl border border-(--color-base-300) shadow-sm divide-y divide-(--color-base-300)">
            <div className="p-4 flex items-center gap-2 font-bold text-(--color-primary)">
              <MdOutlineRestaurantMenu className="text-lg" />
              Order Items
            </div>

            {cart.items.map((item) => (
              <div
                key={item.itemId}
                className="p-4 flex items-center gap-4 justify-between"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="relative w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-(--color-base-300)">
                    <img
                      src={item.image || defaultRestaurantImage}
                      alt={item.itemName}
                      onError={(e) => {
                        e.currentTarget.src = defaultRestaurantImage;
                      }}
                      className="w-full h-full object-cover"
                    />
                    {item.foodType && (
                      <span
                        className={`absolute top-1 left-1 w-2.5 h-2.5 rounded-full border border-white ${foodTypeDot(item.foodType)}`}
                        title={item.foodType}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-(--color-base-content) truncate">
                      {item.itemName}
                    </h3>
                    <p className="text-xs text-(--color-secondary)">
                      {formatCurrency(item.price)} each
                      {item.category ? ` • ${item.category}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center border border-(--color-base-300) rounded-full divide-x divide-(--color-base-300)">
                    <button
                      type="button"
                      onClick={() =>
                        updateCartItemQty(item.itemId, item.quantity - 1)
                      }
                      className="px-2 py-1 text-(--color-primary) hover:bg-(--color-primary) hover:text-white rounded-l-full transition"
                      aria-label="Decrease quantity"
                    >
                      <IoIosRemoveCircleOutline className="text-lg" />
                    </button>
                    <span className="px-3 text-sm font-semibold text-(--color-base-content)">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCartItemQty(item.itemId, item.quantity + 1)
                      }
                      className="px-2 py-1 text-(--color-primary) hover:bg-(--color-primary) hover:text-white rounded-r-full transition"
                      aria-label="Increase quantity"
                    >
                      <IoIosAddCircleOutline className="text-lg" />
                    </button>
                  </div>

                  <span className="w-20 text-right text-sm font-bold text-(--color-base-content)">
                    {formatCurrency(item.price * item.quantity)}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.itemId)}
                    className="p-1.5 text-(--color-error) hover:bg-(--color-error)/10 rounded-full transition"
                    title="Remove item"
                  >
                    <IoTrashOutline />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Right: Address, Payment & Bill */}
          <div className="space-y-4">
            {/* Delivery Address */}
            <div className="bg-(--color-base-100) rounded-2xl border border-(--color-base-300) shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-(--color-primary) flex items-center gap-1.5">
                  <IoLocationOutline className="text-lg" /> Delivery Address
                </h2>
                {isLogin && role === "customer" && savedAddresses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setUseNewAddress((prev) => !prev)}
                    className="text-xs font-semibold text-(--color-primary) hover:underline"
                  >
                    {useNewAddress ? "Choose saved" : "+ New address"}
                  </button>
                )}
              </div>

              {!isLogin || role !== "customer" ? (
                <div className="text-xs text-(--color-secondary) bg-(--color-base-200) rounded-lg p-3">
                  Login as a{" "}
                  <span className="font-semibold text-(--color-base-content)">
                    Customer
                  </span>{" "}
                  to select a saved address and place your order.
                </div>
              ) : isLoadingAddresses ? (
                <p className="text-xs text-(--color-secondary)">
                  Loading saved addresses...
                </p>
              ) : !useNewAddress && savedAddresses.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {savedAddresses.map((addr) => (
                    <label
                      key={addr._id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs transition ${
                        selectedAddressId === addr._id
                          ? "border-(--color-primary) bg-(--color-primary)/5"
                          : "border-(--color-base-300) bg-white"
                      }`}
                    >
                      <input
                        type="radio"
                        name="savedAddress"
                        checked={selectedAddressId === addr._id}
                        onChange={() => setSelectedAddressId(addr._id)}
                        className="mt-0.5 accent-(--color-primary)"
                      />
                      <div>
                        <p className="font-semibold text-(--color-base-content)">
                          {addr.name}{" "}
                          <span className="uppercase text-[10px] text-(--color-secondary)">
                            ({addr.addressType})
                          </span>
                        </p>
                        <p className="text-(--color-neutral) mt-0.5">
                          {addr.address}, {addr.city}, {addr.state} -{" "}
                          {addr.pinCode}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    name="name"
                    value={newAddress.name}
                    onChange={handleAddressInputChange}
                    placeholder="Recipient / Label (e.g. Home) *"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-(--color-base-300) bg-white focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
                  />
                  <input
                    type="text"
                    name="address"
                    value={newAddress.address}
                    onChange={handleAddressInputChange}
                    placeholder="House No., Street, Landmark *"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-(--color-base-300) bg-white focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="city"
                      value={newAddress.city}
                      onChange={handleAddressInputChange}
                      placeholder="City *"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-(--color-base-300) bg-white focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
                    />
                    <input
                      type="text"
                      name="state"
                      value={newAddress.state}
                      onChange={handleAddressInputChange}
                      placeholder="State *"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-(--color-base-300) bg-white focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="pinCode"
                      value={newAddress.pinCode}
                      onChange={handleAddressInputChange}
                      placeholder="Pin Code *"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-(--color-base-300) bg-white focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
                    />
                    <input
                      type="text"
                      name="country"
                      value={newAddress.country}
                      onChange={handleAddressInputChange}
                      placeholder="Country"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-(--color-base-300) bg-white focus:outline-none focus:ring-2 focus:ring-(--color-primary)"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Payment Method */}
            <div className="bg-(--color-base-100) rounded-2xl border border-(--color-base-300) shadow-sm p-4 space-y-2.5">
              <h2 className="text-sm font-bold text-(--color-primary)">
                Payment Method
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: "upi", label: "UPI (Razorpay)" },
                  { value: "card", label: "Card" },
                  { value: "cod", label: "Cash (COD)" },
                ].map((method) => (
                  <button
                    key={method.value}
                    type="button"
                    onClick={() => setPaymentMethod(method.value)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition ${
                      paymentMethod === method.value
                        ? "bg-(--color-primary) text-(--color-primary-content) border-(--color-primary)"
                        : "bg-white text-(--color-neutral) border-(--color-base-300) hover:border-(--color-primary)"
                    }`}
                  >
                    {method.label}
                  </button>
                ))}
              </div>
              {(paymentMethod === "upi" || paymentMethod === "card") && (
                <>
                  <p className="text-[11px] text-(--color-secondary)">
                    {paymentMethod === "upi"
                      ? "Pay securely via Google Pay, PhonePe, Paytm, BHIM, or UPI QR powered by Razorpay."
                      : "Pay securely via Credit/Debit Card or UPI powered by Razorpay."}
                  </p>
                  {!razorpayConfigured && isLogin && role === "customer" && (
                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                      Razorpay keys are not set yet. Add{" "}
                      <code>RAZORPAY_KEY_ID</code> and{" "}
                      <code>RAZORPAY_KEY_SECRET</code> in{" "}
                      <code>SERVER/.env</code> and restart the server (or choose
                      Cash COD for now).
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Bill Summary */}
            <div className="bg-(--color-base-100) rounded-2xl border border-(--color-base-300) shadow-sm p-4 space-y-2 text-sm">
              <h2 className="text-sm font-bold text-(--color-primary) mb-2">
                Bill Details
              </h2>
              <div className="flex justify-between text-(--color-neutral)">
                <span>Item Total</span>
                <span>{formatCurrency(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-(--color-neutral)">
                <span>Delivery Charge</span>
                <span>
                  {deliveryCharge === 0 ? (
                    <span className="text-green-600 font-semibold">FREE</span>
                  ) : (
                    formatCurrency(deliveryCharge)
                  )}
                </span>
              </div>
              {deliveryCharge > 0 && (
                <p className="text-[11px] text-(--color-secondary)">
                  Add {formatCurrency(FREE_DELIVERY_THRESHOLD - cartSubtotal)}{" "}
                  more for free delivery.
                </p>
              )}
              <div className="flex justify-between text-(--color-neutral)">
                <span>Platform Fee</span>
                <span>{formatCurrency(PLATFORM_FEE)}</span>
              </div>
              <div className="flex justify-between text-(--color-neutral)">
                <span>Taxes (5% GST)</span>
                <span>{formatCurrency(taxAmount)}</span>
              </div>
              <div className="border-t border-(--color-base-300) pt-2 mt-2 flex justify-between font-bold text-base text-(--color-base-content)">
                <span>To Pay</span>
                <span>{formatCurrency(finalAmount)}</span>
              </div>

              <button
                type="button"
                disabled={isPlacingOrder}
                onClick={handlePlaceOrder}
                className="w-full mt-3 py-3 rounded-xl bg-(--color-primary) text-(--color-primary-content) font-bold text-sm hover:opacity-95 transition disabled:opacity-60"
              >
                {isPlacingOrder
                  ? paymentMethod === "cod"
                    ? "Placing Order..."
                    : "Processing Payment..."
                  : !isLogin || role !== "customer"
                    ? "Login as Customer to Order"
                    : paymentMethod === "upi"
                      ? `Pay ${formatCurrency(finalAmount)} via UPI`
                      : paymentMethod === "card"
                        ? `Pay ${formatCurrency(finalAmount)} via Card`
                        : `Place Order • ${formatCurrency(finalAmount)}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
