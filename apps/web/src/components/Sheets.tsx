import { useEffect, useState } from "react";
import type { Item } from "../types";
import { COLORS } from "../types";
import { fmtDate, fmtTime, fmtWeek, fromLocalInput, priorityLabel, toLocalInput } from "../lib";
import { IconTrash } from "./Icons";

interface DetailProps {
  item: Item;
  onClose: () => void;
  onSave: (id: number, patch: Partial<Item>) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onToggle: (item: Item) => void;
}

const PRIORITY_OPTIONS = [
  { value: 2, label: "重要" },
  { value: 1, label: "普通" },
  { value: 0, label: "不急" },
];

export function ItemSheet({ item, onClose, onSave, onDelete, onToggle }: DetailProps) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [note, setNote] = useState(item.note);
  const [dueDate, setDueDate] = useState(item.due_at ? toLocalInput(new Date(item.due_at)).slice(0, 10) : "");
  const [dueTime, setDueTime] = useState(item.due_at ? toLocalInput(new Date(item.due_at)).slice(11) : "23:59");
  const [priority, setPriority] = useState(item.priority);
  const [color, setColor] = useState(item.color);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function save() {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const iso = dueDate ? fromLocalInput(`${dueDate}T${dueTime || "23:59"}`) : null;
      await onSave(item.id, {
        title: title.trim(),
        note,
        due_at: iso,
        all_day: !dueTime || dueTime === "23:59",
        priority,
        color,
      });
      setEditing(false);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="grabber" />
        {editing ? (
          <>
            <h3>编辑日程</h3>
            <p className="sub">调整时间后，提醒会自动跟着更新</p>

            <div className="field">
              <label>标题</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="要做的事" />
            </div>
            <div className="field">
              <label>备注</label>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="可选" />
            </div>
            <div className="row2">
              <div className="field">
                <label>日期</label>
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
              <div className="field">
                <label>时间</label>
                <input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label>优先级</label>
              <div style={{ display: "flex", gap: 8 }}>
                {PRIORITY_OPTIONS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setPriority(p.value as 0 | 1 | 2)}
                    style={{
                      flex: 1,
                      padding: "10px 0",
                      borderRadius: 12,
                      fontSize: 13,
                      fontWeight: 600,
                      background: priority === p.value ? "#5b6cff" : "#f1f2f7",
                      color: priority === p.value ? "#fff" : "#5b6270",
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>颜色</label>
              <div style={{ display: "flex", gap: 10 }}>
                {Object.entries(COLORS).map(([name, hex]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setColor(name)}
                    aria-label={name}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: "50%",
                      background: hex,
                      border: color === name ? "3px solid #171a20" : "3px solid transparent",
                    }}
                  />
                ))}
              </div>
            </div>
            <button className="btn" onClick={save} disabled={saving || !title.trim()}>
              {saving ? "保存中…" : "保存修改"}
            </button>
            <button className="btn ghost" onClick={() => setEditing(false)}>取消</button>
          </>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <div style={{ width: 5, alignSelf: "stretch", borderRadius: 4, background: COLORS[item.color] ?? COLORS.indigo }} />
              <div style={{ flex: 1 }}>
                <h3 style={{ marginBottom: 6 }}>{item.title}</h3>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {priorityLabel(item.priority) && (
                    <span className={`chip priority-${item.priority}`}>{priorityLabel(item.priority)}</span>
                  )}
                  <span className="chip">{item.status === "completed" ? "已完成" : "进行中"}</span>
                  {item.source === "nlp" && <span className="chip">AI 解析</span>}
                </div>
              </div>
            </div>
            {item.note && (
              <p style={{ fontSize: 14, lineHeight: 1.7, color: "#5b6270", margin: "18px 0 0", whiteSpace: "pre-wrap" }}>
                {item.note}
              </p>
            )}
            <p style={{ fontSize: 13, color: "#9aa1ad", margin: "16px 0 22px" }}>
              {item.due_at ? `截止：${fmtDate(new Date(item.due_at))} ${fmtWeek(new Date(item.due_at))} ${item.all_day ? "23:59" : fmtTime(new Date(item.due_at))}` : "还没有设置时间"}
            </p>
            <button className="btn" onClick={() => onToggle(item)}>
              {item.status === "completed" ? "恢复为未完成" : "标记为完成"}
            </button>
            <button className="btn ghost" onClick={() => setEditing(true)}>编辑时间与内容</button>
            <button
              className="btn danger"
              onClick={async () => {
                if (confirm("确定删除这条日程吗？")) {
                  await onDelete(item.id);
                  onClose();
                }
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, justifyContent: "center" }}>
                <IconTrash size={15} /> 删除日程
              </span>
            </button>
          </>
        )}
      </div>
    </>
  );
}

interface AddProps {
  initialTitle?: string;
  onClose: () => void;
  onCreate: (payload: Partial<Item>) => Promise<void>;
}

export function AddSheet({ initialTitle = "", onClose, onCreate }: AddProps) {
  const [title, setTitle] = useState(initialTitle);
  const [note, setNote] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("23:59");
  const [priority, setPriority] = useState<0 | 1 | 2>(1);
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreate({
        title: title.trim(),
        note,
        due_at: dueDate ? fromLocalInput(`${dueDate}T${dueTime || "23:59"}`) : null,
        all_day: !dueTime || dueTime === "23:59",
        priority,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="grabber" />
        <h3>新建日程</h3>
        <p className="sub">也可以直接在首页用一句话描述，AI 会自动识别时间</p>

        <div className="field">
          <label>标题</label>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="例如：交数据结构课程设计"
          />
        </div>
        <div className="field">
          <label>备注</label>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="可选，比如提交方式、注意事项" />
        </div>
        <div className="row2">
          <div className="field">
            <label>日期</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="field">
            <label>时间</label>
            <input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label>优先级</label>
          <div style={{ display: "flex", gap: 8 }}>
            {PRIORITY_OPTIONS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPriority(p.value as 0 | 1 | 2)}
                style={{
                  flex: 1,
                  padding: "10px 0",
                  borderRadius: 12,
                  fontSize: 13,
                  fontWeight: 600,
                  background: priority === p.value ? "#5b6cff" : "#f1f2f7",
                  color: priority === p.value ? "#fff" : "#5b6270",
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <button className="btn" onClick={submit} disabled={saving || !title.trim()}>
          {saving ? "添加中…" : "添加日程"}
        </button>
      </div>
    </>
  );
}