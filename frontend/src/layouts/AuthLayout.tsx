import { Outlet } from "react-router";

function AuthLayout() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF9F] px-4 py-12">



      {/* Main content */}
      <div className="relative z-10 w-full max-w-md">

        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight ">
            Role<span className="text-[#006D77]">Pulse</span>
          </h1>
        </div>

        <Outlet />

      </div>
    </main>
  );
}

export default AuthLayout;