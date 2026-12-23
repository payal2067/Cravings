import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:4500",
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  try {
    const stored = sessionStorage.getItem("cravingUser");
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed?.userType) {
        config.headers = config.headers || {};
        config.headers["x-user-role"] = parsed.userType;
      }
    }
  } catch {
    // Ignore malformed sessionStorage data
  }
  return config;
});

export default api;
