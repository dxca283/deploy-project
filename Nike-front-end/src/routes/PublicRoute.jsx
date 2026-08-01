import { Navigate } from "react-router-dom";
import { useContext } from "react";
import AuthContext from "../context/AuthContext";

const PublicRoute = ({ children }) => {
  const { user, token, loading } = useContext(AuthContext);

  if (loading) return null;

  if (user && token) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default PublicRoute;