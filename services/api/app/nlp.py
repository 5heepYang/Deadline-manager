"""轻量中文时间解析器（规则版）。

设计原则：能被规则稳定解析的绝不调用大模型；规则解析不了的再交给 LLM 兜底。
返回 due_at 使用本地时区的 naive datetime，便于 SQLite 存储。
"""
from __future__ import annotations

import calendar
import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta

CN_DIGITS = {
    "零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4,
    "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10,
}
WEEKDAYS = {"一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "日": 7, "天": 7}
PRIORITY_WORDS = {"紧急": 2, "重要": 2, "尽快": 2, "不急": 0, "随便": 0}


@dataclass
class ParseOutcome:
    title: str
    due_at: datetime | None
    all_day: bool
    confidence: float
    matched_text: str = ""
    priority: int = 1
    spans: list[tuple[int, int]] = field(default_factory=list)


def _cn_num(text: str) -> int | None:
    """把中文/阿拉伯数字统一成 int。"""
    text = text.strip()
    if text.isdigit():
        return int(text)
    if text in CN_DIGITS:
        return CN_DIGITS[text]
    if text == "十":
        return 10
    if len(text) == 2 and text[0] == "十" and text[1] in CN_DIGITS:
        return 10 + CN_DIGITS[text[1]]
    if len(text) == 2 and text[0] in CN_DIGITS and text[1] == "十":
        return CN_DIGITS[text[0]] * 10
    if len(text) == 3 and text[1] == "十":
        return CN_DIGITS[text[0]] * 10 + CN_DIGITS[text[2]]
    return None


def _next_weekday(base: datetime, weekday: int, *, next_week: bool = False) -> datetime:
    """weekday: 1=周一 ... 7=周日。"""
    current = base.isoweekday()
    if next_week:
        days_to_next_monday = (7 - current) + 1
        return base + timedelta(days=days_to_next_monday + (weekday - 1))
    return base + timedelta(days=(weekday - current) % 7)


def _last_day_of_month(year: int, month: int) -> int:
    return calendar.monthrange(year, month)[1]


def _norm_time(hour: int, minute: int, period: str | None) -> tuple[int, int]:
    """把「下午3点」换算成 15:00。"""
    if period in {"下午", "晚上", "傍晚", "午后"} and hour < 12:
        hour += 12
    if period in {"凌晨"} and hour == 12:
        hour = 0
    if period == "中午" and hour < 11:
        hour += 12
    return hour % 24, minute


def parse_text(text: str, now: datetime | None = None) -> ParseOutcome:
    """解析一条自然语言，返回结构化结果。"""
    now = now or datetime.now()
    base = now.replace(hour=23, minute=59, second=0, microsecond=0)
    spans: list[tuple[int, int]] = []
    due: datetime | None = None
    has_date = False
    has_time = False
    all_day = True
    matched_parts: list[str] = []

    def hit(pattern: str, flags: int = 0) -> re.Match | None:
        nonlocal spans
        m = re.search(pattern, text, flags)
        if m and not any(not (m.end() <= s or m.start() >= e) for s, e in spans):
            spans.append((m.start(), m.end()))
            matched_parts.append(m.group(0))
            return m
        return None

    period: str | None = None

    # ---------- 相对日期 ----------
    m = hit(r"(今天|今晚|今日|明天|明日|后天|大后天)")
    if m:
        has_date = True
        word = m.group(1)
        offset = {"今天": 0, "今晚": 0, "今日": 0, "明天": 1, "明日": 1, "后天": 2, "大后天": 3}[word]
        due = base + timedelta(days=offset)
        if word == "今晚":
            period = "晚上"

    # 下下周 / 下周 / 本周 + 星期
    m = hit(r"(下下|下|本|这)?\s*(周|星期|礼拜)\s*([一二三四五六日天])")
    if m and due is None:
        has_date = True
        weekday = WEEKDAYS[m.group(3)]
        prefix = m.group(1) or ""
        next_week = prefix in {"下", "下下"}
        due = _next_weekday(base, weekday, next_week=next_week)
        if prefix == "下下":
            due += timedelta(days=7)
    elif due is None:
        m = hit(r"(周|星期|礼拜)\s*([一二三四五六日天])")
        if m:
            has_date = True
            due = _next_weekday(base, WEEKDAYS[m.group(2)])

    # X天后 / X小时后
    m = hit(r"(\d{1,3}|[一二两三四五六七八九十]{1,3})\s*(天|日|小时|分钟)后")
    if m and due is None:
        has_date = True
        n = _cn_num(m.group(1)) or 0
        unit = m.group(2)
        if unit in {"天", "日"}:
            due = base + timedelta(days=n)
        else:
            due = now + timedelta(hours=n) if unit == "小时" else now + timedelta(minutes=n)
            all_day = False
            has_time = True

    # 月底 / 月初 / 这个月
    m = hit(r"(本月底|这个月底|月底|月初|本月初)")
    if m and due is None:
        has_date = True
        if "月底" in m.group(0):
            due = base.replace(day=_last_day_of_month(base.year, base.month))
        else:
            due = base.replace(day=1)

    # 2026年12月20号 / 12月20号 / 12月20日 / 20号
    m = hit(r"(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]")
    if m and due is None:
        has_date = True
        year = int(m.group(1)) if m.group(1) else base.year
        month, day = int(m.group(2)), int(m.group(3))
        try:
            due = datetime(year, month, day, 23, 59)
        except ValueError:
            due = None
        if due and due < now - timedelta(days=1) and not m.group(1):
            # 写过的日期默认顺延到明年
            due = due.replace(year=due.year + 1)

    # 单独的 20号 / 20日（本月，过期则下月）
    if due is None:
        m = hit(r"(?<![\d月])(\d{1,2})\s*[号日](?!\s*后)")
        if m:
            has_date = True
            day = int(m.group(1))
            try:
                candidate = base.replace(day=day)
            except ValueError:
                candidate = None
            if candidate and candidate < now.replace(hour=0, minute=0):
                month = base.month + 1
                year = base.year + (1 if month > 12 else 0)
                month = 1 if month > 12 else month
                try:
                    candidate = base.replace(year=year, month=month, day=day)
                except ValueError:
                    candidate = None
            due = candidate

    # ---------- 时间 ----------
    m = hit(r"(上午|早上|凌晨|中午|午后|下午|傍晚|晚上)")
    if m:
        period = m.group(1)

    m = hit(r"(\d{1,2}|[一二两三四五六七八九十]{1,3})\s*[点时:：]\s*(\d{1,2}|半|一刻|三刻)?\s*分?")
    if m:
        has_time = True
        all_day = False
        hour = _cn_num(m.group(1))
        if hour is None:
            hour = 0
        minute = 0
        tail = m.group(2)
        if tail == "半":
            minute = 30
        elif tail == "一刻":
            minute = 15
        elif tail == "三刻":
            minute = 45
        elif tail and tail.isdigit():
            minute = int(tail)
        hour, minute = _norm_time(hour % 24, minute, period)
        if due is None:
            due = base
        due = due.replace(hour=hour, minute=minute, second=0, microsecond=0)

    # 24 小时制 14:30
    if not has_time:
        m = hit(r"(?<!\d)([01]?\d|2[0-3])[:：](\d{2})(?!\d)")
        if m:
            has_time = True
            all_day = False
            if due is None:
                due = base
            due = due.replace(hour=int(m.group(1)), minute=int(m.group(2)))

    # 只有「下午」没有具体几点
    if not has_time and period:
        all_day = False
        if due is None:
            due = base
        due = due.replace(hour={"上午": 10, "早上": 9, "凌晨": 2, "中午": 12, "午后": 14, "下午": 15, "傍晚": 18, "晚上": 20}.get(period, 18), minute=0)

    # ---------- 生成标题 ----------
    cleaned = text
    for start, end in sorted(spans, reverse=True):
        cleaned = cleaned[:start] + " " + cleaned[end:]
    cleaned = re.sub(r"[，,。.!！?？;；:：]+", " ", cleaned)
    cleaned = re.sub(r"(提醒我|记得|帮我记一下|帮我记|记一下|麻烦|请在|之前|以前|截止|前)", " ", cleaned)
    cleaned = re.sub(r"(紧急|重要|尽快|不急|随便)", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ，,。.!！?？;；:：-—")
    title = cleaned or text.strip() or "新日程"

    priority = 1
    for word, p in PRIORITY_WORDS.items():
        if word in text:
            priority = p

    confidence = 0.35
    if has_date:
        confidence += 0.3
    if has_time:
        confidence += 0.25
    if has_date and has_time:
        confidence = 0.95
    if due is None:
        confidence = 0.25

    return ParseOutcome(
        title=title,
        due_at=due,
        all_day=all_day,
        confidence=round(min(confidence, 0.98), 2),
        matched_text=" ".join(matched_parts),
        priority=priority,
        spans=spans,
    )


if __name__ == "__main__":
    for sample in [
        "明天下午3点交周报",
        "下周五前交数据结构课程设计",
        "12月20号 14:30 四级考试",
        "月底前交入党申请书",
        "今晚8点开班会",
        "三天后交高数作业",
        "记得周五交实验报告",
        "紧急！今晚之前交给老师",
        "买牛奶",
    ]:
        r = parse_text(sample)
        print(f"{sample!r:32} -> {r.title!r:20} {r.due_at} all_day={r.all_day} conf={r.confidence}")