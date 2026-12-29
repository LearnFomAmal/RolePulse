import { useEffect, useRef } from "react";
import { Toaster } from "react-hot-toast";
import { useAppDispatch } from "./app/hooks";
import { getCurrentUserThunk } from "./features/auth/auth.thunks";
import AppRoutes from "./routes/AppRoutes";

function App() {
  const dispatch = useAppDispatch();
  const sessionCheckStarted = useRef(false);

  useEffect(() => {
    if (sessionCheckStarted.current) return;
    sessionCheckStarted.current = true;
    dispatch(getCurrentUserThunk());
  }, [dispatch]);

  return (
    <>
      <Toaster position="top-right" />
      <AppRoutes />
    </>
  );
}

export default App;
