import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { ArrowUpRight, Ticket } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";

export function Shell() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  async function handleSignOut() {
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign out failed");
    }
  }
  return (
    <>
      <header className="border-b border-border bg-card/80">
        <div className="container flex min-h-18 flex-wrap items-center justify-between gap-3 py-3">
          <NavLink
            to="/events"
            className="flex items-center gap-2 text-lg font-semibold tracking-tight"
          >
            <Ticket size={22} aria-hidden="true" /> Eventline<span className="sr-only"> home</span>
          </NavLink>
          <nav
            aria-label="Main navigation"
            className="flex flex-wrap items-center gap-1 sm:gap-4 text-sm font-medium"
          >
            <NavLink
              to="/events"
              className={({ isActive }) =>
                isActive ? "text-primary underline underline-offset-8" : "hover:text-primary"
              }
            >
              Explore
            </NavLink>
            <NavLink
              to="/bookings"
              className={({ isActive }) =>
                isActive ? "text-primary underline underline-offset-8" : "hover:text-primary"
              }
            >
              My bookings
            </NavLink>
            {user?.role === "ADMIN" && (
              <NavLink
                to="/admin/events"
                className={({ isActive }) =>
                  isActive ? "text-primary underline underline-offset-8" : "hover:text-primary"
                }
              >
                Manage events
              </NavLink>
            )}
            <Button type="button" variant="outline" size="sm" onClick={handleSignOut}>
              Sign out <ArrowUpRight size={14} aria-hidden="true" />
            </Button>
          </nav>
        </div>
      </header>
      <main id="main-content">
        <Outlet />
      </main>
      <footer className="container mt-20 border-t border-border py-8 text-xs muted">
        Eventline · Event Ticket Booking System
      </footer>
    </>
  );
}
