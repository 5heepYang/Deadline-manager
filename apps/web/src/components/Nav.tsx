import { IconList, IconToday, IconUser } from "./Icons";

export type Tab = "today" | "all" | "me";

export function BottomNav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="nav">
      <button className={tab === "today" ? "active" : ""} onClick={() => onChange("today")}>
        <IconToday size={22} />
        今天
      </button>
      <button className={tab === "all" ? "active" : ""} onClick={() => onChange("all")}>
        <IconList size={22} />
        全部
      </button>
      <button className={tab === "me" ? "active" : ""} onClick={() => onChange("me")}>
        <IconUser size={22} />
        我的
      </button>
    </nav>
  );
}