import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/auth";
import { Shell } from "@/layouts/Shell";
import { Toaster } from "@/components/ui/sonner";

const AuthPage = lazy(() =>
  import("@/pages/AuthPage").then((module) => ({ default: module.AuthPage })),
);
const EventsPage = lazy(() =>
  import("@/pages/EventsPage").then((module) => ({ default: module.EventsPage })),
);
const BookingsPage = lazy(() =>
  import("@/pages/BookingsPage").then((module) => ({ default: module.BookingsPage })),
);
const AdminPage = lazy(() =>
  import("@/pages/AdminPage").then((module) => ({ default: module.AdminPage })),
);
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

function Protected({ admin = false, children }: { admin?: boolean; children: React.ReactNode }) {
  const { user, initializing } = useAuth();
  if (initializing)
    return (
      <div className="page-state" role="status">
        Restoring your session…
      </div>
    );
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== "ADMIN") return <Navigate to="/events" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Suspense
            fallback={
              <div className="page-state" role="status">
                Loading page…
              </div>
            }
          >
            <Routes>
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="register" />} />
              <Route
                element={
                  <Protected>
                    <Shell />
                  </Protected>
                }
              >
                <Route path="/events" element={<EventsPage />} />
                <Route path="/bookings" element={<BookingsPage />} />
              </Route>
              <Route
                element={
                  <Protected admin>
                    <Shell />
                  </Protected>
                }
              >
                <Route path="/admin/events" element={<AdminPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/events" replace />} />
            </Routes>
          </Suspense>
          <Toaster richColors position="bottom-right" />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
