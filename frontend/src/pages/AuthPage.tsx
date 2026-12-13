import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { register } from "@/api/auth";
import { errorMessage } from "@/api/client";
import { useAuth } from "@/context/auth";

const schema = z.object({
  name: z.string().trim().optional(),
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
type Fields = z.infer<typeof schema>;

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  return <AuthPageContent key={mode} mode={mode} />;
}

function AuthPageContent({ mode }: { mode: "login" | "register" }) {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const [registered, setRegistered] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register: field,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Fields>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "" },
  });
  if (user) return <Navigate to="/events" replace />;
  async function submit(values: Fields) {
    setServerError("");
    try {
      if (mode === "register") {
        if (!values.name?.trim()) {
          setServerError("Enter your name");
          return;
        }
        if (values.password.length < 8) {
          setError("password", { message: "Use at least 8 characters" });
          return;
        }
        if (new TextEncoder().encode(values.password).length > 72) {
          setError("password", { message: "Password must be at most 72 bytes" });
          return;
        }
        await register({
          name: values.name.trim(),
          email: values.email,
          password: values.password,
        });
        setRegistered(true);
      } else {
        await signIn({ email: values.email, password: values.password });
        navigate("/events", { replace: true });
      }
    } catch (error) {
      setServerError(errorMessage(error));
    }
  }
  return (
    <main className="min-h-screen grid lg:grid-cols-[1.05fr_.95fr]">
      <section className="bg-[#24211f] text-[#f7f5ef] p-8 sm:p-14 lg:p-20 flex flex-col justify-between min-h-64">
        <Link to="/events" className="flex items-center gap-2 text-lg font-semibold">
          <Ticket size={24} aria-hidden="true" /> Eventline
        </Link>
        <div className="max-w-xl">
          <p className="eyebrow !text-[#f1a58e]">Find your place</p>
          <h1 className="mt-4 text-5xl sm:text-6xl font-semibold tracking-[-.055em] leading-[1.05]">
            The best moments are shared.
          </h1>
          <p className="mt-6 text-lg text-[#d5cfc6]">
            Discover what is happening next, then save your seat in a few simple steps.
          </p>
        </div>
        <p className="text-xs text-[#b7afa5] hidden lg:block">
          A thoughtful way to book your next event.
        </p>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-14">
        <div className="w-full max-w-md">
          <p className="eyebrow">{mode === "login" ? "Welcome back" : "Join the audience"}</p>
          <h2 className="text-4xl font-semibold tracking-tight mt-3">
            {mode === "login" ? "Sign in" : "Create an account"}
          </h2>
          <p className="muted mt-3 mb-8">
            {mode === "login"
              ? "Your next experience starts here."
              : "Your account is the start of something good."}
          </p>
          {registered ? (
            <div role="status" className="surface p-6">
              <h3 className="text-lg font-semibold">Account created</h3>
              <p className="muted mt-2">Sign in with your new details to continue.</p>
              <Link to="/login" className="text-primary underline mt-4 inline-block">
                Go to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(submit)} className="form-grid" noValidate>
              {mode === "register" && (
                <div className="field">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    autoComplete="name"
                    {...field("name")}
                    aria-invalid={!!errors.name}
                  />
                  {errors.name && <p className="field-error">{errors.name.message}</p>}
                </div>
              )}
              <div className="field">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  {...field("email")}
                  aria-invalid={!!errors.email}
                />
                {errors.email && <p className="field-error">{errors.email.message}</p>}
              </div>
              <div className="field">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    className="pr-11"
                    {...field("password")}
                    aria-invalid={!!errors.password}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    <span className="sr-only">
                      {showPassword ? "Hide password" : "Show password"}
                    </span>
                    {showPassword ? (
                      <EyeOff size={18} aria-hidden="true" />
                    ) : (
                      <Eye size={18} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.password && <p className="field-error">{errors.password.message}</p>}
              </div>
              {serverError && (
                <p role="alert" className="field-error">
                  {serverError}
                </p>
              )}
              <Button type="submit" disabled={isSubmitting} className="h-12 w-full mt-2">
                {isSubmitting ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
              </Button>
            </form>
          )}
          {!registered && (
            <p className="muted text-sm mt-7">
              {mode === "login" ? "New here?" : "Already have an account?"}{" "}
              <Link
                to={mode === "login" ? "/register" : "/login"}
                className="text-primary font-semibold underline underline-offset-4"
              >
                {mode === "login" ? "Create an account" : "Sign in"}
              </Link>
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
