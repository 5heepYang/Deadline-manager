import type { Notification } from "../types";

export function BellSheet({
  notifications,
  onClose,
  onReadAll,
}: {
  notifications: Notification[];
  onClose: () => void;
  onReadAll: () => Promise<void>;
}) {
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="grabber" />
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <h3>提醒</h3>
          <button
            onClick={async () => {
              await onReadAll();
              onClose();
            }}
            style={{ fontSize: 12, color: "var(--ink-3)" }}
          >
            全部已读
          </button>
        </div>
        {notifications.length === 0 ? (
          <div className="empty">
            <span className="big">🔔</span>
            暂无提醒
          </div>
        ) : (
          <div className="notif-list">
            {notifications.map((n) => (
              <div key={n.id} className={`notif ${n.read ? "" : "unread"}`}>
                <span className={`k ${n.kind}`}>{n.kind === "overdue" ? "逾期" : "到期"}</span>
                <div>
                  {n.message}
                  <time>{new Date(n.created_at).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</time>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}