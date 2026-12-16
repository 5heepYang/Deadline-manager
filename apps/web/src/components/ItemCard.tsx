import type { Item } from "../types";
import { COLORS } from "../types";
import { countdown, fmtDateTime, priorityLabel } from "../lib";
import { IconCheck, IconSpark } from "./Icons";

interface Props {
  item: Item;
  onToggle: (item: Item) => void;
  onOpen: (item: Item) => void;
  index?: number;
}

export function ItemCard({ item, onToggle, onOpen, index = 0 }: Props) {
  const cd = countdown(item);
  const color = COLORS[item.color] ?? COLORS.indigo;
  const toneClass =
    item.status === "completed" ? "done" : cd.tone === "overdue" ? "overdue" : cd.tone === "today" ? "today" : cd.tone === "soon" ? "soon" : "";

  return (
    <article
      className={`card ${toneClass}`}
      style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}
      onClick={() => onOpen(item)}
    >
      <div className="bar" style={{ background: color }} />
      <button
        className="check"
        aria-label={item.status === "completed" ? "标记为未完成" : "标记为完成"}
        onClick={(e) => {
          e.stopPropagation();
          onToggle(item);
        }}
      >
        <IconCheck size={14} />
      </button>
      <div className="body">
        <h3 className="title">
          {item.title}
          {item.source === "nlp" && (
            <span className="chip" style={{ background: "#eef0ff", color: "#3d4fe0" }}>
              <IconSpark size={10} /> AI
            </span>
          )}
        </h3>
        {item.note && <p className="note">{item.note}</p>}
        <div className="meta">
          {item.priority === 2 && <span className="chip priority-2">重要</span>}
          {item.priority === 0 && <span className="chip priority-0">不急</span>}
          <span className="due">{item.due_at ? fmtDateTime(item.due_at) : "未设置时间"}</span>
        </div>
      </div>
      <div className="right">
        <div className="countdown">
          {cd.label}
          <small>{cd.sub}</small>
        </div>
      </div>
    </article>
  );
}