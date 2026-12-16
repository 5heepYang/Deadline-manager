"""首次启动时写入示例数据，让页面一打开就是“活的”。"""
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from .models import Item


def seed_if_empty(db: Session) -> None:
    if db.query(Item).count() > 0:
        return

    now = datetime.now()
    today = now.replace(hour=23, minute=59, second=0, microsecond=0)

    samples = [
        ("高数作业 · 第三章习题", "P78 例 3.4、3.6，写完拍照交学习通", today, 2, "rose"),
        ("大学英语四级 · 报名缴费", "登录 CET 报名网站，别拖到最后一天", today + timedelta(days=1, hours=-6), 2, "amber"),
        ("数据结构课程设计 · 开题", "和队友对齐选题，提交开题报告", today + timedelta(days=3), 1, "indigo"),
        ("图书馆还书", "三楼服务台，逾期要扣积分", today - timedelta(days=1, hours=10), 0, "teal"),
        ("程序设计基础 · 期末考试", "带学生证 + 2B 铅笔，考场以教务系统为准", today + timedelta(days=12), 2, "violet"),
        ("入党申请材料 · 提交", "手写申请书 + 思想汇报，交到团委", today + timedelta(days=5), 1, "sky"),
        ("买元旦回家的票", "开售即抢，记得候补", today + timedelta(days=8), 0, "emerald"),
    ]
    for title, note, due, priority, color in samples:
        db.add(Item(title=title, note=note, due_at=due, all_day=True, priority=priority, color=color, source="manual"))
    db.commit()