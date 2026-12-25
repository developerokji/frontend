import axios from "axios";

// Create axios instance with base configuration
const hostname = typeof window !== "undefined" ? window.location.hostname : "";
const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";
const isProdDomain = hostname === "admin.okjii.com";

// let prod = "http://localhost:5000/api/v1";
// let prod ="http://13.234.214.196:5000/api/v1"
// let prod ="https://api.okjii.com/api/v1"
// let prod ="https://dev-api.okjii.com/api/v1"
let prod = isLocalhost
  ? "http://localhost:5000/api/v1"
  : isProdDomain
    ? "https://api.okjii.com/api/v1"
    : "https://dev-api.okjii.com/api/v1";

const apiClient = axios.create({
  baseURL: prod,
  timeout: 60000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem("authToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Remove Content-Type header for FormData (let browser set it automatically)
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }

    // Log request in development
    if (process.env.NODE_ENV === "development") {
      console.log(
        `🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`,
        {
          params: config.params,
          data: config.data,
        },
      );
    }

    return config;
  },
  (error) => {
    console.error("❌ Request Error:", error);
    return Promise.reject(error);
  },
);

let refreshPromise = null;

// Response interceptor with automatic silent refresh_token rotation on 401
apiClient.interceptors.response.use(
  (response) => {
    if (process.env.NODE_ENV === "development") {
      console.log(
        `✅ API Response: ${response.config.method?.toUpperCase()} ${response.config.url}`,
        {
          status: response.status,
          data: response.data,
        },
      );
    }

    return response.data;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response) {
      const { status, data } = error.response;
      const reqUrl = String(originalRequest?.url || "");
      const isAuthEndpoint =
        reqUrl.includes("/auth/login") ||
        reqUrl.includes("/auth/refresh-token") ||
        reqUrl.includes("/auth/verify-otp");

      // Automatic silent token refresh on 401
      if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
        const storedRefreshToken = localStorage.getItem("refreshToken");
        if (storedRefreshToken) {
          originalRequest._retry = true;
          try {
            if (!refreshPromise) {
              refreshPromise = axios
                .post(`${prod}/auth/refresh-token`, {
                  refreshToken: storedRefreshToken,
                })
                .then((res) => res.data?.data || null)
                .finally(() => {
                  refreshPromise = null;
                });
            }

            const refreshed = await refreshPromise;
            if (refreshed?.token) {
              localStorage.setItem("authToken", refreshed.token);
              if (refreshed.refreshToken) {
                localStorage.setItem("refreshToken", refreshed.refreshToken);
              }
              apiClient.defaults.headers.common.Authorization = `Bearer ${refreshed.token}`;
              originalRequest.headers = originalRequest.headers || {};
              originalRequest.headers.Authorization = `Bearer ${refreshed.token}`;
              return apiClient(originalRequest);
            }
          } catch (refreshErr) {
            console.warn("Silent refresh_token failed, clearing session:", refreshErr);
            localStorage.removeItem("authToken");
            localStorage.removeItem("refreshToken");
          }
        }
      }

      console.error(`❌ API Error: ${status} ${originalRequest?.url}`, {
        message: data?.message || "Unknown error",
        data: data,
      });
    } else if (error.request) {
      console.error("❌ Network Error: No response received", error.request);
    } else {
      console.error("❌ Error:", error.message);
    }

    return Promise.reject(error);
  },
);

// API methods wrapper
export const api = {
  // GET request
  get: (url, config = {}) => {
    return apiClient.get(url, config);
  },

  // POST request
  post: (url, data = {}, config = {}) => {
    return apiClient.post(url, data, config);
  },

  // PUT request
  put: (url, data = {}, config = {}) => {
    return apiClient.put(url, data, config);
  },

  // PATCH request
  patch: (url, data = {}, config = {}) => {
    return apiClient.patch(url, data, config);
  },

  // DELETE request
  delete: (url, config = {}) => {
    return apiClient.delete(url, config);
  },

  // Custom request
  request: (config) => {
    return apiClient.request(config);
  },

  // Set auth token
  setAuthToken: (token) => {
    if (token) {
      localStorage.setItem("authToken", token);
      apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
    } else {
      localStorage.removeItem("authToken");
      delete apiClient.defaults.headers.common.Authorization;
    }
  },

  // Get current auth token
  getAuthToken: () => {
    return localStorage.getItem("authToken");
  },

  // Set refresh token
  setRefreshToken: (refreshToken) => {
    if (refreshToken) {
      localStorage.setItem("refreshToken", refreshToken);
    } else {
      localStorage.removeItem("refreshToken");
    }
  },

  // Get refresh token
  getRefreshToken: () => {
    return localStorage.getItem("refreshToken");
  },

  // Remove auth token & refresh token
  removeAuthToken: () => {
    localStorage.removeItem("authToken");
    localStorage.removeItem("refreshToken");
    delete apiClient.defaults.headers.common.Authorization;
  },
};

export default apiClient;
