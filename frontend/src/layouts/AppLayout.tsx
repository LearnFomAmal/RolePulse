import { Outlet } from "react-router";
import AppSidebar from "../components/layout/AppSidebar";

function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F5] md:flex-row">
      {/* Persistent sidebar */}
      <AppSidebar />

      {/* Changing page content */}
      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}

export default AppLayout;
