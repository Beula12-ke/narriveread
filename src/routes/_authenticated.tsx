import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  pendingComponent: () => (
    <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground">
      Checking your account…
    </div>
  ),
  beforeLoad: async () => {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) throw redirect({ to: "/auth" });
    return { user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return (
    <>
      <div className="border-b bg-background/80 px-4 py-2 text-sm backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="text-muted-foreground underline-offset-4 hover:underline"
          >
            ← Back
          </button>
          <Link to="/" className="text-muted-foreground underline-offset-4 hover:underline">
            Home
          </Link>
        </div>
      </div>
      <Outlet />
    </>
  );
}
