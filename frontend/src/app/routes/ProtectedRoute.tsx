import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "@/services/auth/AuthContext";

/**
 * Enforces an authenticated session before rendering `/app/*` routes.
 */
export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="container" style={{ paddingBlock: "4rem", textAlign: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9375rem" }}>
          Verifying active session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
