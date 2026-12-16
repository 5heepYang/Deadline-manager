export type Priority = 0 | 1 | 2;

export interface Item {
  id: number;
  title: string;
  note: string;
  due_at: string | null;
  all_day: boolean;
  priority: Priority;
  status: "active" | "completed";
  source: string;
  color: string;
  created_at: string;
  completed_at: string | null;
}

export interface Stats {
  total_active: number;
  overdue: number;
  today: number;
  upcoming7: number;
  completed: number;
}

export interface ParseResult {
  title: string;
  due_at: string | null;
  all_day: boolean;
  confidence: number;
  matched_text: string;
  source_text: string;
}

export interface Notification {
  id: number;
  item_id: number | null;
  kind: "due" | "overdue" | "digest";
  message: string;
  read: boolean;
  created_at: string;
}

export const COLORS: Record<string, string> = {
  indigo: "#5b6cff",
  rose: "#f45b8b",
  amber: "#f5a524",
  teal: "#14b8a6",
  violet: "#8b5cf6",
  sky: "#38bdf8",
  emerald: "#10b981",
};