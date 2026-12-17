import type { Item } from "../types";
import { COLORS } from "../types";
import { countdown } from "../lib";
import { IconCheck } from "./Icons";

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
    item.status === "completed" ? "done" : cd.tone === "overdue" ? "overdue" : cd.tone === "today" ? "today" : "";

  return (
    <article
      className={`card ${toneClass}`}
      style={{ animationDelay: `${Math.min(index, 8) * 25}ms` }}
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
        <IconCheck size={13} />
      </button>
      <div className="body">
        <h3 className="title">
          {item.priority === 2 && <span className="p-dot" aria-label="重要" />}
          {item.title}
        </h3>
        {item.note && <p className="note">{item.note}</p>}
      </div>
      <div className="right">
        <div className="countdown">
          {cd.label}
          {cd.sub && <small>{cd.sub}</small>}
        </div>
      </div>
    </article>
  );
}