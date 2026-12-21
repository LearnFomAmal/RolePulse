import { Navigate, Outlet } from "react-router";
import { useAppSelector } from "../app/hooks";

function PublicRoute() {
  const isAuthenticated = useAppSelector(
    (state) => state.auth.isAuthenticated
  );

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

export default PublicRoute;