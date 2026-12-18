import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { LoadingSpinner } from "../common/loadingSpinner/LoadingSpinner";
import { useEffect } from "react";

export const ProtectedRoute = () => {
  // Get the authentication state from authcontext
  const { user, loading, logout } = useAuth();
  const token = localStorage.getItem("access_token");

  useEffect(() => {
    if (!token || user === null) {
      logout();
    }
  }, [token, user, logout]);

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!token && user !== null) {
    return null;
  }

  if (user === null) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};
