"""Deadline API 入口。"""
from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import datetime, timedelta
import io
from pathlib import Path

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from .database import Base, SessionLocal, engine, get_db
from .ics import build_ics
from .models import Item, Notification
from .nlp import parse_text
from .schemas import ItemCreate, ItemOut, ItemUpdate, ParseRequest, ParseResult, StatsOut
from .seed import seed_if_empty
from urllib.parse import urlparse


def _scan_notifications() -> None:
    """服务端兜底提醒：每 5 分钟扫一次，逾期 / 24 小时内到期各生成一条通知。"""
    db: Session = SessionLocal()
    try:
        now = datetime.now()
        items = db.query(Item).filter(Item.status == "active", Item.due_at.isnot(None)).all()
        changed = False
        for item in items:
            delta = item.due_at - now
            kind, message = None, None
            if delta.total_seconds() < 0:
                days = max(1, int(-delta.total_seconds() // 86400) + 1)
                kind, message = "overdue", f"「{item.title}」已逾期 {days} 天"
            elif delta <= timedelta(hours=24):
                kind, message = "due", f"「{item.title}」将在 24 小时内到期"
            if not kind:
                continue
            exists = db.query(Notification).filter_by(item_id=item.id, kind=kind).first()
            if not exists:
                db.add(Notification(item_id=item.id, kind=kind, message=message))
                changed = True
        if changed:
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_if_empty(db)
    finally:
        db.close()
    scheduler = BackgroundScheduler(timezone="Asia/Shanghai")
    scheduler.add_job(_scan_notifications, "interval", minutes=5, id="notify", replace_existing=True)
    scheduler.start()
    _scan_notifications()
    yield
    scheduler.shutdown(wait=False)


app = FastAPI(title="Deadline API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"ok": True, "time": datetime.now().isoformat(timespec="seconds"), "version": "0.1.0"}


@app.post("/api/parse", response_model=ParseResult)
def parse(req: ParseRequest):
    r = parse_text(req.text)
    return ParseResult(
        title=r.title,
        due_at=r.due_at,
        all_day=r.all_day,
        confidence=r.confidence,
        matched_text=r.matched_text,
        source_text=req.text,
    )


@app.get("/api/qr.png")
def qr_code(url: str = Query(...)):
    """生成访问二维码，方便手机扫码打开（只允许 http/https）。"""
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        raise HTTPException(400, "url 必须是 http/https")
    import qrcode

    image = qrcode.make(url, box_size=8, border=2)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return Response(buffer.getvalue(), media_type="image/png")


@app.get("/api/calendar.ics")
def calendar_ics(db: Session = Depends(get_db)):
    items = db.query(Item).filter(Item.status == "active").order_by(Item.due_at).all()
    return PlainTextResponse(
        build_ics(items),
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="deadline.ics"'},
    )


@app.get("/api/items", response_model=list[ItemOut])
def list_items(
    filter: str = Query("active", pattern="^(active|all|completed)$"),
    db: Session = Depends(get_db),
):
    query = db.query(Item)
    if filter == "active":
        query = query.filter(Item.status == "active")
    elif filter == "completed":
        query = query.filter(Item.status == "completed")
    return query.order_by(Item.due_at.is_(None), Item.due_at, Item.created_at.desc()).all()


@app.post("/api/items", response_model=ItemOut, status_code=201)
def create_item(payload: ItemCreate, db: Session = Depends(get_db)):
    item = Item(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@app.post("/api/items/quick", response_model=ItemOut, status_code=201)
def quick_create(req: ParseRequest, db: Session = Depends(get_db)):
    """自然语言一句话创建：明天下午3点交周报"""
    parsed = parse_text(req.text)
    item = Item(
        title=parsed.title,
        due_at=parsed.due_at,
        all_day=parsed.all_day,
        priority=parsed.priority,
        source="nlp",
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@app.patch("/api/items/{item_id}", response_model=ItemOut)
def update_item(item_id: int, payload: ItemUpdate, db: Session = Depends(get_db)):
    item = db.get(Item, item_id)
    if not item:
        raise HTTPException(404, "日程不存在")
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(item, key, value)
    if data.get("status") == "completed" and not item.completed_at:
        item.completed_at = datetime.now()
    elif data.get("status") == "active":
        item.completed_at = None
    db.commit()
    db.refresh(item)
    return item


@app.post("/api/items/{item_id}/toggle", response_model=ItemOut)
def toggle_item(item_id: int, db: Session = Depends(get_db)):
    item = db.get(Item, item_id)
    if not item:
        raise HTTPException(404, "日程不存在")
    if item.status == "completed":
        item.status = "active"
        item.completed_at = None
    else:
        item.status = "completed"
        item.completed_at = datetime.now()
    db.commit()
    db.refresh(item)
    return item


@app.delete("/api/items/{item_id}", status_code=204)
def delete_item(item_id: int, db: Session = Depends(get_db)):
    item = db.get(Item, item_id)
    if not item:
        raise HTTPException(404, "日程不存在")
    db.delete(item)
    db.commit()


@app.get("/api/stats", response_model=StatsOut)
def stats(db: Session = Depends(get_db)):
    now = datetime.now()
    active = db.query(Item).filter(Item.status == "active").all()
    today = sum(1 for i in active if i.due_at and i.due_at.date() == now.date() and i.due_at >= now)
    overdue = sum(1 for i in active if i.due_at and i.due_at < now)
    upcoming = sum(1 for i in active if i.due_at and now <= i.due_at <= now + timedelta(days=7))
    completed = db.query(Item).filter(Item.status == "completed").count()
    return StatsOut(
        total_active=len(active),
        overdue=overdue,
        today=today,
        upcoming7=upcoming,
        completed=completed,
    )


@app.get("/api/notifications")
def list_notifications(db: Session = Depends(get_db)):
    rows = db.query(Notification).order_by(Notification.created_at.desc()).limit(50).all()
    return [
        {
            "id": n.id,
            "item_id": n.item_id,
            "kind": n.kind,
            "message": n.message,
            "read": n.read,
            "created_at": n.created_at.isoformat(timespec="seconds"),
        }
        for n in rows
    ]


@app.post("/api/notifications/read-all")
def read_all_notifications(db: Session = Depends(get_db)):
    db.query(Notification).update({"read": True})
    db.commit()
    return {"ok": True}


# ---------- 生产模式：直接托管前端构建产物 ----------
WEB_DIST = Path(__file__).resolve().parents[3] / "apps" / "web" / "dist"
if WEB_DIST.exists():
    app.mount("/assets", StaticFiles(directory=WEB_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        candidate = WEB_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(WEB_DIST / "index.html")