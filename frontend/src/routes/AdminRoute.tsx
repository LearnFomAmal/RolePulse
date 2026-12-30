import { Navigate, Outlet } from "react-router";
import { useAppSelector } from "../app/hooks";

function AdminRoute() {
  const { isCheckingAuth, isAuthenticated, user } = useAppSelector((state) => state.auth);

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Loading">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600" />
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role !== "admin") return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export default AdminRoute;
