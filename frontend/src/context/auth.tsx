import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { currentUser, login, logout } from "@/api/auth";
import {
  errorMessage,
  invalidateSession,
  refreshAccessToken,
  setAccessToken,
  setSessionExpiredHandler,
} from "@/api/client";
import type { User } from "@/api/types";

type AuthContextValue = {
  user: User | null;
  initializing: boolean;
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
};
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const generation = useRef(0);
  const queryClient = useQueryClient();

  useEffect(() => {
    const current = ++generation.current;
    let active = true;
    setSessionExpiredHandler(() => {
      setUser(null);
      queryClient.clear();
    });
    refreshAccessToken()
      .then(currentUser)
      .then((restored) => {
        if (active && generation.current === current) setUser(restored);
      })
      .catch(() => {
        if (active && generation.current === current) setUser(null);
      })
      .finally(() => {
        if (active && generation.current === current) setInitializing(false);
      });
    return () => {
      active = false;
      setSessionExpiredHandler(null);
    };
  }, [queryClient]);

  async function signIn(input: { email: string; password: string }) {
    generation.current++;
    const result = await login(input);
    invalidateSession();
    setAccessToken(result.accessToken);
    queryClient.clear();
    setUser(result.user);
    setInitializing(false);
  }
  async function signOut() {
    try {
      await logout();
    } catch (error) {
      throw new Error(`Could not sign out: ${errorMessage(error)}`);
    }
    generation.current++;
    invalidateSession();
    queryClient.clear();
    setUser(null);
  }
  return (
    <AuthContext.Provider value={{ user, initializing, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider missing");
  return value;
}
