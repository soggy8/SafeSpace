from flask import Blueprint, Response, jsonify, request

from safespace.errors import DomainError
from safespace.schemas import EventsIn, PairIn, UsageIn
from safespace.services import (
    device_from_token,
    forget_device,
    ingest_events,
    ingest_usage,
    pair_device,
    policy_document,
    policy_etag,
    touch_device,
)

api = Blueprint("api", __name__, url_prefix="/api/v1")


def _session():
    from flask import current_app

    return current_app.extensions["db_session"]()


def _mailer():
    from flask import current_app

    return current_app.extensions["mailer"]


@api.post("/pair")
def pair():
    payload = PairIn.model_validate(request.get_json(silent=True) or {})
    token = pair_device(_session(), payload.code)
    return jsonify({"deviceToken": token})


@api.get("/policy")
def policy():
    session = _session()
    device = device_from_token(session, request.headers.get("Authorization"))
    incognito_raw = request.args.get("incognito")
    incognito = None if incognito_raw is None else incognito_raw == "1"
    touch_device(
        session,
        device,
        request.args.get("version"),
        incognito,
        request.args.get("timeZone"),
    )
    document = policy_document(session, device)
    etag = policy_etag(document)
    if request.headers.get("If-None-Match") == etag:
        response = Response(status=304)
        response.headers["ETag"] = etag
        return response
    response = jsonify({"policy": document.model_dump()})
    response.headers["ETag"] = etag
    return response


@api.post("/usage")
def usage():
    if request.content_length and request.content_length > 65_536:
        raise DomainError("too_large", "Usage uploads are limited to 64 KB", 413)
    session = _session()
    device = device_from_token(session, request.headers.get("Authorization"))
    payload = UsageIn.model_validate(request.get_json(silent=True) or {})
    ingest_usage(session, device, payload)
    return jsonify({"ok": True})


@api.post("/events")
def events():
    if request.content_length and request.content_length > 65_536:
        raise DomainError("too_large", "Event uploads are limited to 64 KB", 413)
    session = _session()
    device = device_from_token(session, request.headers.get("Authorization"))
    payload = EventsIn.model_validate(request.get_json(silent=True) or {})
    ingest_events(session, _mailer(), device, payload)
    return jsonify({"ok": True})


@api.delete("/device")
def forget():
    session = _session()
    device = device_from_token(session, request.headers.get("Authorization"))
    forget_device(session, device)
    return jsonify({"ok": True})
