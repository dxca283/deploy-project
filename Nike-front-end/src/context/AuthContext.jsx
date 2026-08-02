import { createContext, useState, useEffect, useRef, useCallback } from "react";
import { jwtDecode } from "jwt-decode";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const logoutTimer = useRef(null);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setUser(null);
    setToken(null);

    if (logoutTimer.current) {
      clearTimeout(logoutTimer.current);
      logoutTimer.current = null;
    }
  }, []);

  const login = useCallback(({ token: authToken }) => {
    localStorage.setItem("token", authToken);
    setToken(authToken);

    try {
      const decoded = jwtDecode(authToken);
      setUser(decoded);

      if (decoded.exp) {
        const timeout = decoded.exp * 1000 - Date.now();

        if (timeout > 0) {
          logoutTimer.current = setTimeout(() => {
            logout();
          }, timeout);
        } else {
          logout();
        }
      }
    } catch {
      logout();
    }
  }, [logout]);

  useEffect(() => {
    const savedToken = localStorage.getItem("token");

    if (savedToken) {
      try {
        const decoded = jwtDecode(savedToken);
        const now = Date.now() / 1000;
        if (decoded.exp && decoded.exp < now) {
          logout();
        } else {
          setUser(decoded);
          setToken(savedToken);

          const timeout = decoded.exp * 1000 - Date.now();
          logoutTimer.current = setTimeout(() => {
            logout();
          }, timeout);
        }
      } catch {
        logout();
      }
    }

    setLoading(false);
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        logout,
        loading,
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
