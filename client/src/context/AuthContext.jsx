import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from "react";
import { api, setUnauthorizedHandler, TOKEN_KEY } from "../api.js";

const AuthContext = createContext(null);

// Reads the user out of the token. The server still checks the token on every request.
function readToken(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(part));
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return {
      id: payload.sub ?? payload.userId ?? null,
      role: payload.role ?? null,
      email: payload.email ?? null,
      name: payload.name ?? null,
    };
  } catch {
    return null;
  }
}

function initialState() {
  const token = localStorage.getItem(TOKEN_KEY);
  const user = token ? readToken(token) : null;
  if (token && !user) localStorage.removeItem(TOKEN_KEY);
  return { token: user ? token : null, user };
}

function reducer(state, action) {
  switch (action.type) {
    case "LOGIN":
      return { token: action.token, user: action.user };
    case "SET_ROLE":
      return state.user ? { ...state, user: { ...state.user, role: action.role } } : state;
    case "LOGOUT":
      return { token: null, user: null };
    default:
      return state;
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    dispatch({ type: "LOGOUT" });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  // If the token carries no role, ask the server. Only an admin can read the nurse list.
  useEffect(() => {
    if (!state.user || state.user.role) return undefined;
    const controller = new AbortController();
    api
      .get("/admin/nurses", { signal: controller.signal })
      .then(() => dispatch({ type: "SET_ROLE", role: "ADMIN" }))
      .catch((error) => {
        if (error.response?.status === 403) dispatch({ type: "SET_ROLE", role: "NURSE" });
      });
    return () => controller.abort();
  }, [state.user]);

  const login = useCallback(async (email, password) => {
    const response = await api.post("/auth/login", { email, password });
    const token = response.data.accessToken;
    const user = readToken(token);
    if (!user) throw new Error("The server sent a token that cannot be read");
    localStorage.setItem(TOKEN_KEY, token);
    dispatch({ type: "LOGIN", token, user });
  }, []);

  const value = useMemo(() => ({ user: state.user, login, logout }), [state.user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
