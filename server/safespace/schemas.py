from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Weekday = Literal["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
Preset = Literal["social", "games", "video"]
Severity = Literal["low", "medium", "high"]


class TimeRange(BaseModel):
    start: str = Field(pattern=r"^\d{2}:\d{2}$")
    end: str = Field(pattern=r"^\d{2}:\d{2}$")


class QuietHours(BaseModel):
    mon: list[TimeRange] = []
    tue: list[TimeRange] = []
    wed: list[TimeRange] = []
    thu: list[TimeRange] = []
    fri: list[TimeRange] = []
    sat: list[TimeRange] = []
    sun: list[TimeRange] = []


class Policy(BaseModel):
    model_config = ConfigDict(extra="ignore")

    version: Literal[1]
    timeZone: str
    dailyLimitMinutes: int = Field(ge=0, le=1440)
    blockedSites: list[str]
    presets: list[Preset]
    quietHours: QuietHours
    blur: bool
    shareSnippets: bool
    allowlist: list[str]
    locked: bool
    pinHash: str | None = None
    pinSalt: str | None = None
    childName: str | None = None


class PairIn(BaseModel):
    code: str = Field(pattern=r"^\d{6}$")


class UsageDayIn(BaseModel):
    localDate: date
    domains: dict[str, int]


class UsageIn(BaseModel):
    timeZone: str
    days: list[UsageDayIn]


class FlagEventIn(BaseModel):
    clientId: str = Field(min_length=8, max_length=64)
    category: str = Field(max_length=40)
    severity: Severity
    domain: str = Field(max_length=253)
    occurredAt: datetime
    snippet: str | None = Field(default=None, max_length=200)


class EventsIn(BaseModel):
    events: list[FlagEventIn] = Field(max_length=500)


def empty_policy(time_zone: str, child_name: str) -> Policy:
    return Policy(
        version=1,
        timeZone=time_zone,
        dailyLimitMinutes=120,
        blockedSites=[],
        presets=[],
        quietHours=QuietHours(),
        blur=True,
        shareSnippets=False,
        allowlist=[],
        locked=True,
        pinHash=None,
        pinSalt=None,
        childName=child_name,
    )
