import { COLORS } from "../types";
import { startOfDay } from "../lib";
import type { Item } from "../types";

const LABELS = ["一", "二", "三", "四", "五", "六", "日"];

function mondayOf(d: Date) {
  const x = startOfDay(d);
  const shift = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - shift);
  return x;
}

export function WeekStrip({ items }: { items: Item[] }) {
  const monday = mondayOf(new Date());
  const today = startOfDay(new Date()).getTime();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });

  return (
    <div className="week">
      {days.map((d) => {
        const isToday = startOfDay(d).getTime() === today;
        const hasItem = items.some(
          (it) => it.status === "active" && it.due_at && startOfDay(new Date(it.due_at)).getTime() === startOfDay(d).getTime()
        );
        return (
          <div key={d.toISOString()} className={`day ${isToday ? "today" : ""}`}>
            <span className="dow">{LABELS[days.indexOf(d)]}</span>
            <span className="num">{d.getDate()}</span>
            <span className={`dot ${hasItem ? "" : "placeholder"}`} style={{ background: COLORS.indigo }} />
          </div>
        );
      })}
    </div>
  );
}