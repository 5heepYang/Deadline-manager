import type { Item } from "./types";

export const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function fmtDate(d: Date) {
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function fmtWeek(d: Date) {
  return `周${WEEKDAYS[d.getDay()]}`;
}

export function fmtTime(d: Date) {
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

export function toLocalInput(d: Date | null) {
  if (!d) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  // 保持本地墙钟时间，不做时区换算（后端按本地时间存储）
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`;
}

export function dayDiff(due: Date, now = new Date()) {
  const a = startOfDay(due).getTime();
  const b = startOfDay(now).getTime();
  return Math.round((a - b) / 86400000);
}

export function countdown(item: Item, now = new Date()) {
  if (!item.due_at) return { label: "未设时间", sub: "点击设置", tone: "normal" as const };
  const due = new Date(item.due_at);
  const diff = dayDiff(due, now);
  if (diff < 0) return { label: `逾期 ${-diff} 天`, sub: fmtDate(due), tone: "overdue" as const };
  if (diff === 0) return { label: "今天", sub: item.all_day ? "23:59 前" : fmtTime(due), tone: "today" as const };
  if (diff === 1) return { label: "明天", sub: item.all_day ? "23:59 前" : fmtTime(due), tone: "soon" as const };
  if (diff <= 7) return { label: `${diff} 天`, sub: `${fmtDate(due)} ${fmtWeek(due)}`, tone: "soon" as const };
  return { label: fmtDate(due), sub: fmtWeek(due), tone: "normal" as const };
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "夜深了";
  if (h < 9) return "早上好";
  if (h < 12) return "上午好";
  if (h < 14) return "中午好";
  if (h < 18) return "下午好";
  return "晚上好";
}

export function priorityLabel(p: number) {
  return p === 2 ? "重要" : p === 0 ? "不急" : "";
}

export function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return `${fmtDate(d)} ${fmtWeek(d)} ${fmtTime(d)}`;
}