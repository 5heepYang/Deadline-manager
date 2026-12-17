import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, icsUrl } from "./api";
import type { Item, Notification, ParseResult, Stats } from "./types";
import { dayDiff, fmtDate, fmtTime, fmtWeek } from "./lib";
import { WeekStrip } from "./components/WeekStrip";
import { ItemCard } from "./components/ItemCard";
import { ItemSheet, AddSheet } from "./components/Sheets";
import { BellSheet } from "./components/Bell";
import { BottomNav, type Tab } from "./components/Nav";
import { IconArrowRight, IconCalendar, IconPlus, IconSend, IconSpark, IconBell, IconMoon, IconSun } from "./components/Icons";

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <>
      <div className="section-head">
        <h2>
          {title}
          {typeof count === "number" && <span className="pill">{count}</span>}
        </h2>
      </div>
      <div className="list">{children}</div>
    </>
  );
}

export default function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [tab, setTab] = useState<Tab>("today");
  const [quick, setQuick] = useState("");
  const [preview, setPreview] = useState<ParseResult | null>(null);
  const [sending, setSending] = useState(false);
  const [selected, setSelected] = useState<Item | null>(null);
  const [adding, setAdding] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("deadline-theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const toastTimer = useRef<number | undefined>(undefined);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(""), 2200);
  }, []);

  const refresh = useCallback(async () => {
    const [list, s, n] = await Promise.all([api.items("all"), api.stats(), api.notifications()]);
    setItems(list);
    setStats(s);
    setNotifs(n);
  }, []);

  useEffect(() => {
    refresh().catch(() => toast("后端连接失败，请确认 API 已启动"));
  }, [refresh, toast]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("deadline-theme", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0f1013" : "#f6f6f8");
  }, [theme]);

  // 按 / 快速聚焦输入框
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        setTab("today");
        window.setTimeout(() => document.querySelector<HTMLInputElement>(".quick input")?.focus(), 50);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const text = quick.trim();
    if (!text) {
      setPreview(null);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(async () => {
      try {
        const result = await api.parse(text);
        if (alive) setPreview(result);
      } catch {
        /* 预览失败不影响使用 */
      }
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [quick]);

  const unread = notifs.filter((n) => !n.read).length;
  const active = useMemo(() => items.filter((i) => i.status === "active"), [items]);
  const completed = useMemo(() => items.filter((i) => i.status === "completed"), [items]);

  const overdue = active.filter((i) => i.due_at && dayDiff(new Date(i.due_at), now) < 0);
  const todayList = active.filter((i) => i.due_at && dayDiff(new Date(i.due_at), now) === 0);
  const upcoming = active.filter((i) => {
    if (!i.due_at) return false;
    const d = dayDiff(new Date(i.due_at), now);
    return d > 0 && d <= 7;
  });
  const later = active.filter((i) => i.due_at && dayDiff(new Date(i.due_at), now) > 7);
  const noDate = active.filter((i) => !i.due_at);
  const todayCount = overdue.length + todayList.length;

  async function handleQuick() {
    const text = quick.trim();
    if (!text) return;
    setSending(true);
    try {
      await api.quickCreate(text);
      setQuick("");
      setPreview(null);
      await refresh();
      toast("已加入日程");
    } catch (e) {
      toast(e instanceof Error ? e.message : "添加失败");
    } finally {
      setSending(false);
    }
  }

  async function handleToggle(item: Item) {
    try {
      await api.toggle(item.id);
      await refresh();
      toast(item.status === "completed" ? "已恢复" : "已完成，漂亮 👌");
    } catch (e) {
      toast(e instanceof Error ? e.message : "操作失败");
    }
  }

  async function handleDelete(id: number) {
    await api.remove(id);
    await refresh();
    toast("已删除");
  }

  async function handleUpdate(id: number, patch: Partial<Item>) {
    await api.update(id, patch);
    await refresh();
    toast("已更新");
  }

  async function handleCreate(payload: Partial<Item>) {
    await api.create(payload);
    await refresh();
    toast("已添加");
  }

  const previewTime = preview?.due_at ? `${fmtDate(new Date(preview.due_at))} ${preview.all_day ? "23:59" : fmtTime(new Date(preview.due_at))}` : "未识别到时间";

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <div className="date-line">
            {fmtDate(now)} {fmtWeek(now)}
          </div>
          <h1 className="headline">
            {stats && stats.overdue > 0 ? (
              <>有 <span>{stats.overdue}</span> 件已逾期</>
            ) : todayCount > 0 ? (
              <>今天有 <span>{todayCount}</span> 件要做</>
            ) : (
              <>今天没有到期事项</>
            )}
          </h1>
        </div>
        <div className="top-actions">
          <button
            className="icon-btn"
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            aria-label="切换夜间模式"
          >
            {theme === "dark" ? <IconSun size={19} /> : <IconMoon size={19} />}
          </button>
          <button className="icon-btn" onClick={() => setBellOpen(true)} aria-label="提醒">
            <IconBell size={20} />
            {unread > 0 && <span className="badge">{unread}</span>}
          </button>
        </div>
      </header>

      {tab === "today" && (
        <>
          <div className="quick">
            <input
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleQuick()}
              placeholder="说一句话，帮我记下…"
              aria-label="快速添加日程"
            />
            <button className="send" onClick={handleQuick} disabled={sending || !quick.trim()} aria-label="添加">
              <IconSend size={19} />
            </button>
          </div>
          {preview && (
            <div className="preview">
              <span className={`tag ${preview.confidence < 0.5 ? "warn" : ""}`}>{previewTime}</span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
                将添加「{preview.title}」
              </span>
            </div>
          )}

          <div className="week-card">
            <WeekStrip items={items} />
          </div>

          <div className="stats">
            <div className="stat danger">
              <b>{stats?.overdue ?? 0}</b>
              <span>已逾期</span>
            </div>
            <div className="stat warn">
              <b>{stats?.today ?? 0}</b>
              <span>今天到期</span>
            </div>
            <div className="stat ok">
              <b>{stats?.upcoming7 ?? 0}</b>
              <span>七天内</span>
            </div>
          </div>

          {overdue.length > 0 && (
            <Section title="需要立刻处理" count={overdue.length}>
              {overdue.map((item, i) => (
                <ItemCard key={item.id} item={item} index={i} onToggle={handleToggle} onOpen={setSelected} />
              ))}
            </Section>
          )}

          <Section title="今天" count={todayList.length}>
            {todayList.length === 0 ? (
              <div className="empty">
                <span className="big">☕</span>
                今天没有到期的事
              </div>
            ) : (
              todayList.map((item, i) => (
                <ItemCard key={item.id} item={item} index={i} onToggle={handleToggle} onOpen={setSelected} />
              ))
            )}
          </Section>

          {(upcoming.length > 0 || later.length > 0) && (
            <Section title="接下来" count={upcoming.length + later.length}>
              {[...upcoming, ...later].map((item, i) => (
                <ItemCard key={item.id} item={item} index={i} onToggle={handleToggle} onOpen={setSelected} />
              ))}
            </Section>
          )}

          {noDate.length > 0 && (
            <Section title="还没定时间" count={noDate.length}>
              {noDate.map((item, i) => (
                <ItemCard key={item.id} item={item} index={i} onToggle={handleToggle} onOpen={setSelected} />
              ))}
            </Section>
          )}

          {active.length === 0 && (
            <div className="empty">
              <span className="big">🎉</span>
              没有待办事项
            </div>
          )}
        </>
      )}

      {tab === "all" && (
        <>
          <div className="section-head" style={{ marginTop: 20 }}>
            <h2>
              未完成 <span className="pill">{active.length}</span>
            </h2>
            <span className="more">按截止时间排序</span>
          </div>
          <div className="list">
            {active.length === 0 && <div className="empty">没有待办事项</div>}
            {active.map((item, i) => (
              <ItemCard key={item.id} item={item} index={i} onToggle={handleToggle} onOpen={setSelected} />
            ))}
          </div>

          <div className="section-head">
            <h2>
              已完成 <span className="pill">{completed.length}</span>
            </h2>
          </div>
          <div className="list">
            {completed.length === 0 && <div className="empty">还没有完成的记录</div>}
            {completed.map((item, i) => (
              <ItemCard key={item.id} item={item} index={i} onToggle={handleToggle} onOpen={setSelected} />
            ))}
          </div>
        </>
      )}

      {tab === "me" && (
        <div className="me">
          <a className="me-row" href={icsUrl()} download="deadline.ics">
            <div className="ico">
              <IconCalendar size={18} />
            </div>
            导出到系统日历
            <IconArrowRight size={17} className="arrow" />
          </a>
          <button className="me-row" onClick={() => setBellOpen(true)}>
            <div className="ico">
              <IconBell size={18} />
            </div>
            提醒记录
            <span className="value">{unread > 0 ? `${unread} 条未读` : "暂无"}</span>
            <IconArrowRight size={17} className="arrow" />
          </button>
          <div className="me-row">
            <div className="ico" style={{ background: "var(--chip-bg)", color: "var(--ink-2)" }}>
              <IconSpark size={18} />
            </div>
            已完成 {stats?.completed ?? 0} 件
          </div>
        </div>
      )}
      <button className="fab" onClick={() => setAdding(true)} aria-label="新建日程">
        <IconPlus size={26} />
      </button>

      <BottomNav tab={tab} onChange={setTab} />

      {toastMsg && (
        <div
          style={{
            position: "fixed",
            left: "50%",
            bottom: "calc(var(--nav-h) + 96px)",
            transform: "translateX(-50%)",
            background: "var(--toast-bg)",
            color: "var(--toast-ink)",
            padding: "10px 18px",
            borderRadius: 999,
            fontSize: 13,
            zIndex: 60,
            whiteSpace: "nowrap",
            animation: "fadeUp .2s ease both",
          }}
        >
          {toastMsg}
        </div>
      )}

      {selected && (
        <ItemSheet
          item={selected}
          onClose={() => setSelected(null)}
          onSave={handleUpdate}
          onDelete={handleDelete}
          onToggle={async (item) => {
            await handleToggle(item);
            setSelected(null);
          }}
        />
      )}

      {adding && (
        <AddSheet
          initialTitle={quick}
          onClose={() => setAdding(false)}
          onCreate={async (payload) => {
            await handleCreate(payload);
            setQuick("");
            setPreview(null);
          }}
        />
      )}

      {bellOpen && (
        <BellSheet
          notifications={notifs}
          onClose={() => setBellOpen(false)}
          onReadAll={async () => {
            await api.readAll();
            await refresh();
          }}
        />
      )}
    </div>
  );
}