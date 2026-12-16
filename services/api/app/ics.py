"""生成 ICS 日历文件，让系统日历接管可靠提醒。"""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4


def _esc(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\n", "\\n")
    )


def _fmt(dt: datetime) -> str:
    """本地时间转 UTC 后输出 iCalendar 的 Zulu 时间。"""
    return dt.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def build_ics(items, calendar_name: str = "Deadline 日程") -> str:
    now = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Deadline//Deadline CN//ZH",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        f"X-WR-CALNAME:{_esc(calendar_name)}",
        "X-WR-TIMEZONE:Asia/Shanghai",
    ]
    for item in items:
        if not item.due_at:
            continue
        start = _fmt(item.due_at)
        end = _fmt(item.due_at.replace(microsecond=0))
        lines += [
            "BEGIN:VEVENT",
            f"UID:{item.id}-{uuid4().hex}@deadline.local",
            f"DTSTAMP:{now}",
            f"DTSTART:{start}",
            f"DTEND:{end}",
            f"SUMMARY:{_esc(item.title)}",
            f"DESCRIPTION:{_esc((item.note or '')[:500])}",
            "STATUS:CONFIRMED",
            "TRANSP:TRANSPARENT",
            "BEGIN:VALARM",
            "ACTION:DISPLAY",
            "DESCRIPTION:日程即将到期",
            "TRIGGER:-PT30M",
            "END:VALARM",
            "END:VEVENT",
        ]
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"