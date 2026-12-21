import { API_URL as API } from "./config";

export type Me = {
  id: string;
  username: string;
  email: string;
  gameMembers?: { id: string; Status: "won" | "lost" }[];
};

async function request(path: string, init: RequestInit = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof body.message === "string" ? body.message : "Request failed");
  return body;
}

export const register = (email: string, password: string) =>
  request("/register", { method: "POST", body: JSON.stringify({ email, password }) });

export const login = async (email: string, password: string): Promise<string> =>
  (await request("/login", { method: "POST", body: JSON.stringify({ email, password }) })).data.token;

export const getMe = async (token: string): Promise<Me> =>
  (await request("/me", { headers: { Authorization: `Bearer ${token}` } })).data.user;
