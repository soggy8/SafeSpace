import hashlib
import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from safespace.errors import DomainError
from safespace.hours import WEEKDAYS, hours_to_ranges, quiet_from_grid
from safespace.mailer import Mailer
from safespace.models import Child, Device, FlagEvent, PairingCode, Parent, PolicyRecord, UsageDay
from safespace.schemas import EventsIn, Policy, QuietHours, TimeRange, UsageIn, empty_policy
from safespace.security import (
    hash_pairing_code,
    hash_password,
    new_device_token,
    new_pairing_code,
    new_pin,
    tokens_match,
    verify_password,
)


def _keywords_path() -> Path:
    bundled = Path(__file__).resolve().parent / "shared" / "keywords.json"
    if bundled.exists():
        return bundled
    return Path(__file__).resolve().parents[2] / "shared" / "keywords.json"


def keyword_ids() -> set[str]:
    payload = json.loads(_keywords_path().read_text())
    return {item["id"] for item in payload["categories"]}


def register_parent(
    session: Session, mailer: Mailer, public_url: str, secret: str, email: str, password: str
) -> None:
    normalized = email.strip().lower()
    if len(password) < 10:
        raise DomainError("weak_password", "Use at least 10 characters")
    if session.scalar(select(Parent).where(Parent.email == normalized)):
        raise DomainError("email_taken", "That email is already registered")
    parent = Parent(email=normalized, password_hash=hash_password(password))
    session.add(parent)
    session.commit()
    token = _serializer(secret).dumps(normalized, salt="verify")
    mailer.send(
        normalized,
        "Confirm your SafeSpace email",
        f"Open this link to confirm the account:\n{public_url}/app/verify/{token}\n",
    )


def verify_email(session: Session, secret: str, token: str) -> None:
    try:
        email = _serializer(secret).loads(token, salt="verify", max_age=60 * 60 * 24 * 3)
    except SignatureExpired as exc:
        raise DomainError("expired", "That confirmation link has expired") from exc
    except BadSignature as exc:
        raise DomainError("invalid", "That confirmation link is not valid") from exc
    parent = session.scalar(select(Parent).where(Parent.email == email))
    if parent is None:
        raise DomainError("not_found", "No account uses that link", 404)
    parent.verified_at = datetime.now(UTC)
    session.commit()


def authenticate(session: Session, email: str, password: str) -> Parent:
    parent = session.scalar(select(Parent).where(Parent.email == email.strip().lower()))
    if parent is None or not verify_password(password, parent.password_hash):
        raise DomainError("unauthorized", "Email or password did not match", 401)
    if parent.verified_at is None:
        raise DomainError("unverified", "Confirm the email before signing in", 403)
    return parent


def request_password_reset(
    session: Session, mailer: Mailer, public_url: str, secret: str, email: str
) -> None:
    normalized = email.strip().lower()
    parent = session.scalar(select(Parent).where(Parent.email == normalized))
    if parent is None:
        return
    token = _serializer(secret).dumps(normalized, salt="reset")
    mailer.send(
        normalized,
        "Reset your SafeSpace password",
        f"Open this link to choose a new password:\n{public_url}/app/reset/{token}\n",
    )


def reset_password(session: Session, secret: str, token: str, password: str) -> None:
    if len(password) < 10:
        raise DomainError("weak_password", "Use at least 10 characters")
    try:
        email = _serializer(secret).loads(token, salt="reset", max_age=60 * 60)
    except (SignatureExpired, BadSignature) as exc:
        raise DomainError("invalid", "That reset link is not valid") from exc
    parent = session.scalar(select(Parent).where(Parent.email == email))
    if parent is None:
        raise DomainError("not_found", "No account uses that link", 404)
    parent.password_hash = hash_password(password)
    session.commit()


def delete_parent(session: Session, parent: Parent, email: str) -> None:
    if email.strip().lower() != parent.email:
        raise DomainError("mismatch", "Type the account email to delete it")
    session.delete(parent)
    session.commit()


def add_child(session: Session, parent: Parent, name: str, time_zone: str) -> Child:
    cleaned = name.strip()
    if not cleaned or len(cleaned) > 40:
        raise DomainError("invalid_name", "Use a name up to 40 characters")
    child = Child(parent_id=parent.id, name=cleaned)
    session.add(child)
    session.flush()
    record = PolicyRecord(
        child_id=child.id,
        document=empty_policy(time_zone, cleaned).model_dump(),
    )
    session.add(record)
    session.commit()
    return child


def owned_child(session: Session, parent: Parent, child_id: int) -> Child:
    child = session.get(Child, child_id)
    if child is None or child.parent_id != parent.id:
        raise DomainError("not_found", "That child is not on this account", 404)
    return child


def issue_pairing_code(session: Session, child: Child) -> str:
    now = datetime.now(UTC)
    for existing in child.pairing_codes:
        if existing.used_at is None and existing.expires_at > now:
            existing.expires_at = now
    code, digest = new_pairing_code()
    session.add(
        PairingCode(child_id=child.id, code_hash=digest, expires_at=now + timedelta(minutes=10))
    )
    session.commit()
    return code


def pair_device(session: Session, code: str) -> str:
    digest = hash_pairing_code(code)
    now = datetime.now(UTC)
    row = session.scalar(
        select(PairingCode).where(
            PairingCode.code_hash == digest,
            PairingCode.used_at.is_(None),
            PairingCode.expires_at > now,
        )
    )
    if row is None or not tokens_match(digest, row.code_hash):
        raise DomainError("unauthorized", "That pairing code did not work", 401)
    row.used_at = now
    token, token_hash = new_device_token()
    session.add(Device(child_id=row.child_id, token_hash=token_hash, last_seen_at=now))
    session.commit()
    return token


def device_from_token(session: Session, header: str | None) -> Device:
    if not header or not header.lower().startswith("bearer "):
        raise DomainError("unauthorized", "Sign in with a device token", 401)
    token = header.split(" ", 1)[1].strip()
    digest = hashlib.sha256(token.encode()).hexdigest()
    device = session.scalar(select(Device).where(Device.token_hash == digest))
    if device is None or not tokens_match(digest, device.token_hash):
        raise DomainError("unauthorized", "That device token is not valid", 401)
    return device


def policy_document(session: Session, device: Device) -> Policy:
    child = device.child
    record = child.policy
    if record is None:
        raise DomainError("not_found", "This child has no rules yet", 404)
    document = dict(record.document)
    document["locked"] = True
    document["childName"] = child.name
    document["pinHash"] = record.pin_hash
    document["pinSalt"] = record.pin_salt
    return Policy.model_validate(document)


def touch_device(
    session: Session,
    device: Device,
    version: str | None,
    incognito: bool | None,
    time_zone: str | None,
) -> None:
    device.last_seen_at = datetime.now(UTC)
    device.offline_alerted_at = None
    if version:
        device.extension_version = version[:32]
    if incognito is not None:
        device.incognito_allowed = incognito
    if time_zone:
        device.time_zone = time_zone[:64]
    session.commit()


def update_policy_from_form(session: Session, child: Child, form: dict[str, list[str]]) -> None:
    record = child.policy
    if record is None:
        raise DomainError("not_found", "This child has no rules yet", 404)
    current = Policy.model_validate(record.document)
    grid = {
        day: {int(value) for value in form.get(f"hours-{day}", []) if value.isdigit()}
        for day in WEEKDAYS
    }
    limit_values = form.get("dailyLimitMinutes", ["120"])
    limit = (
        int(limit_values[0])
        if limit_values and limit_values[0].isdigit()
        else current.dailyLimitMinutes
    )
    presets = [item for item in form.get("presets", []) if item in {"social", "games", "video"}]
    updated = current.model_copy(
        update={
            "dailyLimitMinutes": max(0, min(1440, limit)),
            "blockedSites": _sites(form.get("blockedSites", [""])[0]),
            "allowlist": _sites(form.get("allowlist", [""])[0]),
            "presets": presets,
            "blur": "blur" in form,
            "shareSnippets": "shareSnippets" in form,
            "quietHours": quiet_from_grid(grid),
            "locked": True,
            "childName": child.name,
            "pinHash": record.pin_hash,
            "pinSalt": record.pin_salt,
        }
    )
    record.document = updated.model_dump()
    record.updated_at = datetime.now(UTC)
    session.commit()


def set_pin(session: Session, child: Child, pin: str) -> None:
    if not pin.isdigit() or not 4 <= len(pin) <= 8:
        raise DomainError("invalid_pin", "Use a PIN of 4 to 8 digits")
    record = child.policy
    if record is None:
        raise DomainError("not_found", "This child has no rules yet", 404)
    pin_hash, pin_salt = new_pin(pin)
    record.pin_hash = pin_hash
    record.pin_salt = pin_salt
    document = dict(record.document)
    document["pinHash"] = pin_hash
    document["pinSalt"] = pin_salt
    record.document = document
    record.updated_at = datetime.now(UTC)
    session.commit()


def revoke_device(session: Session, child: Child, device_id: int) -> None:
    device = session.get(Device, device_id)
    if device is None or device.child_id != child.id:
        raise DomainError("not_found", "That device is not paired here", 404)
    session.delete(device)
    session.commit()


def forget_device(session: Session, device: Device) -> None:
    session.delete(device)
    session.commit()


def ingest_usage(session: Session, device: Device, payload: UsageIn) -> None:
    count = sum(len(day.domains) for day in payload.days)
    if count > 500:
        raise DomainError("too_large", "Send at most 500 domain rows", 413)
    device.time_zone = payload.timeZone[:64]
    for day in payload.days:
        for domain, seconds in day.domains.items():
            if not domain or len(domain) > 253:
                continue
            safe_seconds = max(0, min(int(seconds), 86400))
            statement = insert(UsageDay).values(
                device_id=device.id,
                local_date=day.localDate,
                domain=domain.lower(),
                seconds=safe_seconds,
            )
            statement = statement.on_conflict_do_update(
                constraint="uq_usage_day",
                set_={"seconds": func.greatest(UsageDay.seconds, statement.excluded.seconds)},
            )
            session.execute(statement)
    session.commit()


def ingest_events(session: Session, mailer: Mailer, device: Device, payload: EventsIn) -> None:
    known = keyword_ids()
    record = device.child.policy
    share = bool(record and Policy.model_validate(record.document).shareSnippets)
    parent_email = device.child.parent.email
    for event in payload.events:
        if event.category not in known:
            continue
        snippet = event.snippet if share else None
        already = session.scalar(
            select(FlagEvent.id).where(
                FlagEvent.device_id == device.id,
                FlagEvent.client_id == event.clientId,
            )
        )
        if already is not None:
            continue
        session.add(
            FlagEvent(
                device_id=device.id,
                client_id=event.clientId,
                category=event.category,
                severity=event.severity,
                domain=event.domain.lower(),
                occurred_at=event.occurredAt,
                snippet=snippet,
            )
        )
        if event.severity == "high":
            mailer.send(
                parent_email,
                f"SafeSpace flagged {event.category}",
                f"{device.child.name}'s browser matched {event.category} on {event.domain}.\n",
            )
    session.commit()


def child_report(session: Session, child: Child) -> dict[str, object]:
    device_ids = [device.id for device in child.devices]
    today = datetime.now(UTC).date()
    start = today - timedelta(days=6)
    days = []
    top: dict[str, int] = {}
    if device_ids:
        rows = session.scalars(
            select(UsageDay).where(
                UsageDay.device_id.in_(device_ids),
                UsageDay.local_date >= start,
            )
        ).all()
        by_date: dict[str, int] = {}
        for row in rows:
            key = row.local_date.isoformat()
            by_date[key] = by_date.get(key, 0) + row.seconds
            top[row.domain] = top.get(row.domain, 0) + row.seconds
        flags = session.scalars(
            select(FlagEvent)
            .where(
                FlagEvent.device_id.in_(device_ids),
                FlagEvent.occurred_at >= datetime.now(UTC) - timedelta(days=7),
            )
            .order_by(FlagEvent.occurred_at.desc())
        ).all()
    else:
        by_date = {}
        flags = []
    for offset in range(6, -1, -1):
        day = today - timedelta(days=offset)
        days.append(
            {
                "date": day.isoformat(),
                "seconds": by_date.get(day.isoformat(), 0),
                "today": day == today,
            }
        )
    ranked = sorted(top.items(), key=lambda item: item[1], reverse=True)[:8]
    return {
        "days": days,
        "domains": [{"domain": domain, "seconds": seconds} for domain, seconds in ranked],
        "flags": flags[:50],
        "today_minutes": round((by_date.get(today.isoformat(), 0)) / 60),
        "device_count": len(child.devices),
        "flag_count": len(flags),
    }


def export_parent(session: Session, parent: Parent) -> dict[str, object]:
    children = []
    for child in parent.children:
        record = child.policy
        children.append(
            {
                "name": child.name,
                "policy": record.document if record else None,
                "devices": [
                    {
                        "lastSeenAt": device.last_seen_at.isoformat()
                        if device.last_seen_at
                        else None,
                        "extensionVersion": device.extension_version,
                        "incognitoAllowed": device.incognito_allowed,
                        "timeZone": device.time_zone,
                    }
                    for device in child.devices
                ],
            }
        )
    return {"email": parent.email, "children": children}


def alert_offline_devices(session: Session, mailer: Mailer) -> int:
    cutoff = datetime.now(UTC) - timedelta(hours=24)
    rows = session.scalars(
        select(Device).where(Device.last_seen_at.is_not(None), Device.last_seen_at < cutoff)
    ).all()
    sent = 0
    for device in rows:
        if device.offline_alerted_at and device.offline_alerted_at >= (
            device.last_seen_at or cutoff
        ):
            continue
        mailer.send(
            device.child.parent.email,
            f"{device.child.name}'s browser has not checked in",
            "This browser has not checked in for 24 hours. The extension may have been removed.\n",
        )
        device.offline_alerted_at = datetime.now(UTC)
        sent += 1
    session.commit()
    return sent


def purge_old_reports(session: Session, days: int) -> None:
    cutoff_date = datetime.now(UTC).date() - timedelta(days=days)
    cutoff_time = datetime.now(UTC) - timedelta(days=days)
    session.execute(delete(UsageDay).where(UsageDay.local_date < cutoff_date))
    session.execute(delete(FlagEvent).where(FlagEvent.occurred_at < cutoff_time))
    session.commit()


def policy_etag(policy: Policy) -> str:
    raw = json.dumps(policy.model_dump(), sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode()).hexdigest()


def bedtime_ranges(start: str, end: str) -> list[TimeRange]:
    if not start or not end:
        return []
    return hours_to_ranges(_hours_between(int(start[:2]), int(end[:2])))


def _hours_between(start: int, end: int) -> set[int]:
    hours: set[int] = set()
    hour = start
    for _ in range(24):
        if hour == end:
            break
        hours.add(hour)
        hour = (hour + 1) % 24
    return hours


def _sites(value: str) -> list[str]:
    return [part.strip().lower() for part in value.split(",") if part.strip()]


def _serializer(secret: str) -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(secret)


# Re-export for templates that want the weekday order.
QUIET_DAYS = WEEKDAYS
EMPTY_QUIET = QuietHours()
