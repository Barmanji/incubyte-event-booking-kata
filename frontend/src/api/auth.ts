import api from "./client";
import type { User } from "./types";

export async function register(input: { name: string; email: string; password: string }) {
  return (await api.post<{ user: User }>("/auth/register", input)).data.user;
}
export async function login(input: { email: string; password: string }) {
  return (await api.post<{ accessToken: string; user: User }>("/auth/login", input)).data;
}
export async function currentUser() {
  return (await api.get<User>("/auth/me")).data;
}
export async function logout() {
  await api.post("/auth/logout");
}
