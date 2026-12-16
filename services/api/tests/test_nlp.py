"""中文时间解析的回归测试：python -m pytest -q"""
from datetime import datetime

import pytest

from app.nlp import parse_text

NOW = datetime(2026, 12, 16, 22, 0)  # 周三


def due(text: str):
    return parse_text(text, NOW).due_at


def title(text: str):
    return parse_text(text, NOW).title


@pytest.mark.parametrize(
    "text,expected",
    [
        ("明天下午3点交周报", datetime(2026, 12, 17, 15, 0)),
        ("今晚8点开班会", datetime(2026, 12, 16, 20, 0)),
        ("后天上午10点组会", datetime(2026, 12, 18, 10, 0)),
        ("周五交实验报告", datetime(2026, 12, 18, 23, 59)),
        ("下周一上午10点组会", datetime(2026, 12, 21, 10, 0)),
        ("下周五前交课程设计", datetime(2026, 12, 25, 23, 59)),
        ("12月20号 14:30 四级考试", datetime(2026, 12, 20, 14, 30)),
        ("月底前交入党申请书", datetime(2026, 12, 31, 23, 59)),
        ("三天后交高数作业", datetime(2026, 12, 19, 23, 59)),
        ("12月31号 23:59 跨年", datetime(2026, 12, 31, 23, 59)),
    ],
)
def test_due_at(text, expected):
    assert due(text) == expected, text


def test_title_removes_time_expression():
    assert title("明天下午3点交周报") == "交周报"
    assert title("记得周五交实验报告") == "交实验报告"
    assert title("下周五前交数据结构课程设计") == "交数据结构课程设计"


def test_no_date_gives_none():
    r = parse_text("买牛奶", NOW)
    assert r.due_at is None
    assert r.confidence < 0.5


def test_priority_words():
    assert parse_text("紧急！今晚之前交给老师", NOW).priority == 2
    assert parse_text("不急，下周再说", NOW).priority == 0