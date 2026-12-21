import { Outlet } from "react-router";

function AuthLayout() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#061b22] px-4 py-12">

      {/* Background decoration */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />

      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />

      {/* Main content */}
      <div className="relative z-10 w-full max-w-md">

        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Role<span className="text-cyan-400">Pulse</span>
          </h1>
        </div>

        <Outlet />

      </div>
    </main>
  );
}

export default AuthLayout;