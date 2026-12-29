import { Navigate, Outlet } from "react-router";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { getCurrentUserThunk } from "../features/auth/auth.thunks";

function PublicRoute() {
  const dispatch = useAppDispatch();

  const {
    isAuthenticated,
    isCheckingAuth,
    authCheckError,
  } = useAppSelector((state) => state.auth);

  if (isCheckingAuth) {
    return (
      <div
        className="h-5 w-5 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600"
        role="status"
        aria-label="Loading"
      />
    );
  }

  if (authCheckError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p>{authCheckError}</p>
        <button
          onClick={() => dispatch(getCurrentUserThunk())}
          className="rounded bg-cyan-700 px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export default PublicRoute;
