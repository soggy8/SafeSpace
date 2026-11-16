import re
from datetime import UTC, datetime

from safespace.services import add_child, issue_pairing_code, register_parent


def _csrf(html: str) -> str:
    match = re.search(r'name="csrf_token" value="([^"]+)"', html)
    assert match is not None
    return match.group(1)


def _confirm(client, app) -> None:
    mail = app.extensions["mailer"].sent[-1].body
    token = mail.rsplit("/", 1)[-1].strip()
    client.get(f"/app/verify/{token}")


def test_policy_requires_a_device_token(client) -> None:
    response = client.get("/api/v1/policy")
    assert response.status_code == 401
    assert response.get_json()["error"]["code"] == "unauthorized"


def test_pair_rejects_an_unknown_code(client) -> None:
    response = client.post("/api/v1/pair", json={"code": "000000"})
    assert response.status_code == 401


def test_device_flow_and_snippet_default(client, app) -> None:
    with app.app_context():
        register_parent(
            app.extensions["db_session"](),
            app.extensions["mailer"],
            "http://127.0.0.1:5000",
            "test-secret",
            "parent@example.com",
            "correct-horse",
        )
        _confirm(client, app)
        verify_page = client.post(
            "/app/login",
            data={
                "email": "parent@example.com",
                "password": "correct-horse",
                "csrf_token": _csrf(client.get("/app/login").text),
            },
        )
        assert verify_page.status_code in {302, 200}
        session = app.extensions["db_session"]()
        from safespace.models import Parent

        parent = session.query(Parent).filter_by(email="parent@example.com").one()
        child = add_child(session, parent, "Ana", "UTC")
        code = issue_pairing_code(session, child)

    paired = client.post("/api/v1/pair", json={"code": code})
    assert paired.status_code == 200
    token = paired.get_json()["deviceToken"]
    headers = {"Authorization": f"Bearer {token}"}

    policy = client.get("/api/v1/policy?version=1.0.0&incognito=0&timeZone=UTC", headers=headers)
    assert policy.status_code == 200
    body = policy.get_json()["policy"]
    assert body["locked"] is True
    assert body["childName"] == "Ana"
    assert body["shareSnippets"] is False
    etag = policy.headers["ETag"]

    again = client.get("/api/v1/policy", headers={**headers, "If-None-Match": etag})
    assert again.status_code == 304

    missing = client.post("/api/v1/usage", json={"timeZone": "UTC", "days": []})
    assert missing.status_code == 401

    usage = client.post(
        "/api/v1/usage",
        headers=headers,
        json={
            "timeZone": "UTC",
            "days": [{"localDate": "2026-03-13", "domains": {"example.com": 120}}],
        },
    )
    assert usage.status_code == 200
    repeat = client.post(
        "/api/v1/usage",
        headers=headers,
        json={
            "timeZone": "UTC",
            "days": [{"localDate": "2026-03-13", "domains": {"example.com": 60}}],
        },
    )
    assert repeat.status_code == 200

    flagged = client.post(
        "/api/v1/events",
        headers=headers,
        json={
            "events": [
                {
                    "clientId": "client-123456",
                    "category": "self-harm",
                    "severity": "high",
                    "domain": "example.com",
                    "occurredAt": datetime.now(UTC).isoformat(),
                    "snippet": "should not be stored",
                }
            ]
        },
    )
    assert flagged.status_code == 200

    with app.app_context():
        from safespace.models import FlagEvent, UsageDay

        session = app.extensions["db_session"]()
        stored = session.query(UsageDay).one()
        assert stored.seconds == 120
        event = session.query(FlagEvent).one()
        assert event.snippet is None
        assert any("self-harm" in mail.subject for mail in app.extensions["mailer"].sent)

    removed = client.delete("/api/v1/device", headers=headers)
    assert removed.status_code == 200
    denied = client.get("/api/v1/policy", headers=headers)
    assert denied.status_code == 401


def test_signup_login_export_and_delete(client) -> None:
    signup = client.get("/app/signup")
    created = client.post(
        "/app/signup",
        data={
            "csrf_token": _csrf(signup.text),
            "email": "ada@example.com",
            "password": "correct-horse",
        },
    )
    assert created.status_code == 302
    _confirm(client, client.application)
    login_page = client.get("/app/login")
    signed_in = client.post(
        "/app/login",
        data={
            "csrf_token": _csrf(login_page.text),
            "email": "ada@example.com",
            "password": "wrong-password",
        },
    )
    assert signed_in.status_code == 302
    signed_in = client.post(
        "/app/login",
        data={
            "csrf_token": _csrf(client.get("/app/login").text),
            "email": "ada@example.com",
            "password": "correct-horse",
        },
    )
    assert signed_in.status_code == 302
    home = client.get("/app/")
    added = client.post(
        "/app/children",
        data={"csrf_token": _csrf(home.text), "name": "Ana"},
    )
    assert added.status_code == 302
    child = client.get(added.headers["Location"])
    assert b"Quiet hours" in child.data
    saved = client.post(
        added.headers["Location"] + "/policy",
        data={
            "csrf_token": _csrf(child.text),
            "dailyLimitMinutes": "90",
            "blockedSites": "example.com",
            "blur": "on",
        },
    )
    assert saved.status_code == 302
    exported = client.get("/app/export.json")
    assert exported.status_code == 200
    assert exported.get_json()["children"][0]["name"] == "Ana"
    account = client.get("/app/account")
    deleted = client.post(
        "/app/account/delete",
        data={"csrf_token": _csrf(account.text), "email": "ada@example.com"},
    )
    assert deleted.status_code == 302
    assert client.get("/app/").status_code == 302
