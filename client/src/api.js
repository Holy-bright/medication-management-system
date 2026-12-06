import axios from "axios";

export const TOKEN_KEY = "medtrack_token";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3000",
});

// Attach the saved token to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// When the server says the token is no longer valid, sign the user out.
let handleUnauthorized = () => {};

export function setUnauthorizedHandler(handler) {
  handleUnauthorized = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url ?? "";
    if (error.response?.status === 401 && !url.includes("/auth/login")) {
      handleUnauthorized();
    }
    return Promise.reject(error);
  },
);

export function isCancelled(error) {
  return axios.isCancel(error);
}

/** One readable sentence for any error the API or the network can produce. */
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  const message = error?.response?.data?.message;
  if (Array.isArray(message)) return message.join(". ");
  if (typeof message === "string") return message;
  if (error?.code === "ERR_NETWORK") {
    return "Cannot reach the server. Check your connection and try again.";
  }
  return fallback;
}
