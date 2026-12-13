import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthPage } from "./AuthPage";
import { register } from "@/api/auth";

const signIn = vi.fn().mockResolvedValue(undefined);
vi.mock("@/context/auth", () => ({ useAuth: () => ({ user: null, signIn }) }));
vi.mock("@/api/auth", () => ({ register: vi.fn().mockResolvedValue({}) }));

beforeEach(() => signIn.mockClear());

it("lets an existing account submit its password without imposing registration rules", async () => {
  render(
    <MemoryRouter>
      <AuthPage mode="login" />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "user@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "short" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() =>
    expect(signIn).toHaveBeenCalledWith({ email: "user@example.com", password: "short" }),
  );
});

it("lets the user reveal and hide the password with an accessible control", () => {
  render(
    <MemoryRouter>
      <AuthPage mode="login" />
    </MemoryRouter>,
  );
  const password = screen.getByLabelText("Password");

  expect(password).toHaveAttribute("type", "password");
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(password).toHaveAttribute("type", "text");
  fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
  expect(password).toHaveAttribute("type", "password");
});

it("shows the login form after registration succeeds and the user follows the sign-in link", async () => {
  render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Example User" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "user@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "long-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  await screen.findByText("Account created");
  fireEvent.click(screen.getByRole("link", { name: "Go to sign in" }));
  expect(await screen.findByLabelText("Email")).toBeInTheDocument();
});

it("shows the backend reference when registration fails unexpectedly", async () => {
  vi.mocked(register).mockRejectedValueOnce(
    Object.assign(new Error("Request failed"), {
      isAxiosError: true,
      response: {
        data: {
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "An unexpected error occurred.",
            requestId: "1bcddbf4-c18e-44fc-b129-7f0a9d2822e8",
          },
        },
      },
    }),
  );
  render(
    <MemoryRouter>
      <AuthPage mode="register" />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Example User" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "user@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "long-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Reference: 1bcddbf4-c18e-44fc-b129-7f0a9d2822e8",
  );
});
