import { Navigate, Outlet } from "react-router";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { getCurrentUserThunk } from "../features/auth/auth.thunks";

function ProtectedRoute() {
  const dispatch = useAppDispatch();

  const {
    isAuthenticated,
    isCheckingAuth,
    authCheckError,
  } = useAppSelector((state) => state.auth);

  if (isCheckingAuth) {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        role="status"
        aria-label="Loading"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600" />
      </div>
    );
  }

  if (authCheckError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p>{authCheckError}</p>

        <button
          onClick={() => dispatch(getCurrentUserThunk())}
          className="rounded-lg bg-cyan-700 px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;