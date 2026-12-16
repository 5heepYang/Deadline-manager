import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, icsUrl } from "./api";
import type { Item, Notification, ParseResult, Stats } from "./types";
import { dayDiff, fmtDate, fmtTime, fmtWeek, greeting } from "./lib";
import { WeekStrip } from "./components/WeekStrip";
import { ItemCard } from "./components/ItemCard";
import { ItemSheet, AddSheet } from "./components/Sheets";
import { BellSheet } from "./components/Bell";
import { BottomNav, type Tab } from "./components/Nav";
import { IconArrowRight, IconCalendar, IconPlus, IconSend, IconSpark, IconBell, IconDownload } from "./components/Icons";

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
          <div className="greeting">
            {fmtDate(now)} {fmtWeek(now)} · {greeting(now)}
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
        <button className="icon-btn" onClick={() => setBellOpen(true)} aria-label="提醒">
          <IconBell size={20} />
          {unread > 0 && <span className="badge">{unread}</span>}
        </button>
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
              <span style={{ marginLeft: "auto", flexShrink: 0 }}>{Math.round(preview.confidence * 100)}%</span>
            </div>
          )}

          <WeekStrip items={items} />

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
                <br />
                要不要提前看看接下来几天的安排？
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
              清空了所有待办
              <br />
              在上面输入「明天下午3点交周报」试试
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
          <div className="section-head" style={{ margin: "20px 2px 4px" }}>
            <h2>日历与提醒</h2>
          </div>
          <a className="me-card" href={icsUrl()} download="deadline.ics">
            <div className="ico">
              <IconCalendar size={20} />
            </div>
            <div className="txt">
              <b>导出到系统日历</b>
              <span>下载 .ics 文件，用手机日历打开即可同步</span>
            </div>
            <IconArrowRight size={18} className="arrow" />
          </a>

          <div className="me-card">
            <div className="ico" style={{ background: "#eef0ff", color: "#3d4fe0" }}>
              <IconSpark size={20} />
            </div>
            <div className="txt">
              <b>AI 时间识别</b>
              <span>支持「明天下午3点」「下周五前」「月底」等中文表达</span>
            </div>
          </div>

          <div className="me-card">
            <div className="ico" style={{ background: "#e9f9f1", color: "#0f9d63" }}>
              <IconDownload size={20} />
            </div>
            <div className="txt">
              <b>数据统计</b>
              <span>
                共 {stats?.total_active ?? 0} 件进行中，已完成 {stats?.completed ?? 0} 件
              </span>
            </div>
          </div>

          <div className="me-card">
            <div className="ico" style={{ background: "#f1f2f7", color: "#5b6270" }}>
              <IconBell size={20} />
            </div>
            <div className="txt">
              <b>提醒策略</b>
              <span>服务端每 5 分钟扫描，逾期与 24 小时内到期各提醒一次</span>
            </div>
          </div>

          <p style={{ textAlign: "center", fontSize: 12, color: "#9aa1ad", marginTop: 18 }}>
            Deadline v0.1 · 本地数据 · FastAPI + React
          </p>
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
            background: "rgba(23,26,32,0.9)",
            color: "#fff",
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