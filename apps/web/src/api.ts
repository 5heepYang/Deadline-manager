import type { Item, Notification, ParseResult, Stats } from "./types";

const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch {
      /* ignore */
    }
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  items: (filter: "active" | "all" | "completed" = "active") =>
    request<Item[]>(`/api/items?filter=${filter}`),
  stats: () => request<Stats>("/api/stats"),
  parse: (text: string) =>
    request<ParseResult>("/api/parse", { method: "POST", body: JSON.stringify({ text }) }),
  quickCreate: (text: string) =>
    request<Item>("/api/items/quick", { method: "POST", body: JSON.stringify({ text }) }),
  create: (payload: Partial<Item>) =>
    request<Item>("/api/items", { method: "POST", body: JSON.stringify(payload) }),
  update: (id: number, payload: Partial<Item>) =>
    request<Item>(`/api/items/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  toggle: (id: number) => request<Item>(`/api/items/${id}/toggle`, { method: "POST" }),
  remove: (id: number) => request<void>(`/api/items/${id}`, { method: "DELETE" }),
  notifications: () => request<Notification[]>("/api/notifications"),
  readAll: () => request<{ ok: boolean }>("/api/notifications/read-all", { method: "POST" }),
};

export function icsUrl() {
  return `${BASE}/api/calendar.ics`;
}