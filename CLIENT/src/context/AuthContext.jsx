import { createContext, useState, useEffect, useContext, useMemo } from "react";
import toast from "react-hot-toast";
import api from "../config/ApiConfig";

const AuthContext = createContext();

const CART_STORAGE_KEY = "cravingCart";
const EMPTY_CART = {
  restaurantId: null,
  restaurantName: "",
  items: [],
};

const clearCachedRoleData = () => {
  sessionStorage.removeItem("cravingRestaurant");
  sessionStorage.removeItem("RestaurantOpen");
  sessionStorage.removeItem("cravingRider");
  sessionStorage.removeItem("RiderAvailable");
};

const loadStoredCart = () => {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return EMPTY_CART;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return EMPTY_CART;
    return {
      restaurantId: parsed.restaurantId || null,
      restaurantName: parsed.restaurantName || "",
      items: parsed.items,
    };
  } catch {
    return EMPTY_CART;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("cravingUser")) || null;
    } catch {
      return null;
    }
  });
  const isLogin = Boolean(user);
  const role = user ? user.userType : null;
  const [cart, setCart] = useState(loadStoredCart);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    let isActive = true;
    const syncSession = async () => {
      const storedUserRaw = sessionStorage.getItem("cravingUser");
      if (!storedUserRaw) return;

      try {
        const res = await api.get("/auth/me");
        if (!isActive) return;
        const activeUser = res.data?.data;
        if (activeUser?._id) {
          const prev = JSON.parse(storedUserRaw);
          if (
            prev?._id !== activeUser._id ||
            prev?.userType !== activeUser.userType
          ) {
            clearCachedRoleData();
          }
          sessionStorage.setItem("cravingUser", JSON.stringify(activeUser));
          setUser(activeUser);
        }
      } catch (err) {
        if (!isActive) return;
        if (err.response?.status === 401) {
          sessionStorage.removeItem("cravingUser");
          clearCachedRoleData();
          setUser(null);
        }
      }
    };

    syncSession();

    const handleFocus = () => syncSession();
    window.addEventListener("focus", handleFocus);

    return () => {
      isActive = false;
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  const addToCart = (restaurant, item) => {
    if (!restaurant?._id || !item?._id) {
      toast.error("Unable to add item to cart");
      return;
    }

    if (item.status === "unavailable" || item.status === "discontinued" || item.isDeleted) {
      toast.error("This item is currently unavailable");
      return;
    }

    if (
      cart.restaurantId &&
      cart.restaurantId !== restaurant._id &&
      cart.items.length > 0
    ) {
      const shouldReplace = window.confirm(
        `Your cart contains items from "${cart.restaurantName || "another restaurant"}". Clear cart and add "${item.itemName}" from "${restaurant.restaurantName}"?`,
      );
      if (!shouldReplace) return;

      setCart({
        restaurantId: restaurant._id,
        restaurantName: restaurant.restaurantName || "",
        items: [
          {
            itemId: item._id,
            itemName: item.itemName,
            price: Number(item.price),
            image: item.image?.url || "",
            foodType: item.foodType || "",
            category: item.category || "",
            quantity: 1,
          },
        ],
      });
      toast.success(`Added ${item.itemName} to cart`);
      return;
    }

    setCart((prev) => {
      const existing = prev.items.find((entry) => entry.itemId === item._id);
      if (existing) {
        if (existing.quantity >= 50) return prev;
        return {
          ...prev,
          restaurantId: restaurant._id,
          restaurantName: restaurant.restaurantName || prev.restaurantName,
          items: prev.items.map((entry) =>
            entry.itemId === item._id
              ? { ...entry, quantity: entry.quantity + 1 }
              : entry,
          ),
        };
      }

      return {
        restaurantId: restaurant._id,
        restaurantName: restaurant.restaurantName || "",
        items: [
          ...prev.items,
          {
            itemId: item._id,
            itemName: item.itemName,
            price: Number(item.price),
            image: item.image?.url || "",
            foodType: item.foodType || "",
            category: item.category || "",
            quantity: 1,
          },
        ],
      };
    });

    toast.success(`Added ${item.itemName} to cart`);
  };

  const updateCartItemQty = (itemId, nextQty) => {
    const qty = Number(nextQty);
    if (qty > 50) {
      toast.error("Maximum 50 quantity per item allowed");
      return;
    }

    setCart((prev) => {
      if (qty <= 0) {
        const remaining = prev.items.filter((entry) => entry.itemId !== itemId);
        return remaining.length === 0
          ? EMPTY_CART
          : { ...prev, items: remaining };
      }

      return {
        ...prev,
        items: prev.items.map((entry) =>
          entry.itemId === itemId ? { ...entry, quantity: qty } : entry,
        ),
      };
    });
  };

  const removeFromCart = (itemId) => {
    setCart((prev) => {
      const remaining = prev.items.filter((entry) => entry.itemId !== itemId);
      return remaining.length === 0 ? EMPTY_CART : { ...prev, items: remaining };
    });
  };

  const clearCart = () => {
    setCart(EMPTY_CART);
  };

  const cartItemCount = useMemo(
    () => cart.items.reduce((sum, entry) => sum + (entry.quantity || 0), 0),
    [cart.items],
  );

  const cartSubtotal = useMemo(
    () =>
      cart.items.reduce(
        (sum, entry) => sum + Number(entry.price || 0) * (entry.quantity || 0),
        0,
      ),
    [cart.items],
  );

  const value = {
    user,
    isLogin,
    role,
    setUser,
    cart,
    cartItemCount,
    cartSubtotal,
    addToCart,
    updateCartItemQty,
    removeFromCart,
    clearCart,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
