import { Outlet } from "react-router";
import AppSidebar from "../components/layout/AppSidebar";

function AppLayout() {
  return (
    <div className="flex min-h-screen bg-[#FAF9F5]">
      {/* Persistent sidebar */}
      <AppSidebar />

      {/* Changing page content */}
      <main className="min-w-0 flex-1 p-8">
        <Outlet />
      </main>
    </div>
  );
}

export default AppLayout;