import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_file = tmp_path / "test_route53.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")

    # Reload database and app modules to bind to temp SQLite file
    import importlib
    import database
    import models
    import seed
    import main

    importlib.reload(database)
    importlib.reload(models)
    importlib.reload(seed)
    importlib.reload(main)

    with TestClient(main.app) as test_client:
        yield test_client


def get_auth_headers(client: TestClient):
    res = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "Route53@Demo2026"},
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_auth_flow_and_protection(client: TestClient):
    # Protected endpoint requires auth
    unauth = client.get("/api/hosted-zones")
    assert unauth.status_code == 401

    # Invalid credentials rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "WrongPassword!"},
    )
    assert bad_login.status_code == 401

    # Valid login works
    headers = get_auth_headers(client)
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["username"] == "admin"

    # Logout invalidates token
    logout = client.post("/api/auth/logout", headers=headers)
    assert logout.status_code == 200
    me_after = client.get("/api/auth/me", headers=headers)
    assert me_after.status_code == 401


def test_hosted_zones_crud_search_filter_pagination(client: TestClient):
    headers = get_auth_headers(client)

    # Seeded zones exist
    res = client.get("/api/hosted-zones", headers=headers)
    assert res.status_code == 200
    assert res.json()["total"] == 3

    # Create Public hosted zone
    created = client.post(
        "/api/hosted-zones",
        headers=headers,
        json={
            "domain_name": "testzone.example.org",
            "description": "Integration test zone",
            "zone_type": "Public",
        },
    )
    assert created.status_code == 201
    zone_id = created.json()["id"]
    assert zone_id.startswith("Z0")
    assert created.json()["record_count"] == 1  # Default NS record

    # Search
    search_res = client.get(
        "/api/hosted-zones?search=testzone",
        headers=headers,
    )
    assert search_res.status_code == 200
    assert search_res.json()["total"] == 1
    assert search_res.json()["items"][0]["id"] == zone_id

    # Filter by Private
    priv_res = client.get(
        "/api/hosted-zones?zone_type=Private",
        headers=headers,
    )
    assert priv_res.status_code == 200
    assert all(z["zone_type"] == "Private" for z in priv_res.json()["items"])

    # Pagination
    page1 = client.get("/api/hosted-zones?page=1&page_size=2", headers=headers)
    page2 = client.get("/api/hosted-zones?page=2&page_size=2", headers=headers)
    assert len(page1.json()["items"]) == 2
    assert len(page2.json()["items"]) == 2
    assert page1.json()["total_pages"] == 2

    # Update
    updated = client.put(
        f"/api/hosted-zones/{zone_id}",
        headers=headers,
        json={
            "description": "Updated description",
            "zone_type": "Private",
            "vpc_id": "vpc-12345678",
            "vpc_region": "us-west-2",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["description"] == "Updated description"
    assert updated.json()["zone_type"] == "Private"
    assert updated.json()["vpc_id"] == "vpc-12345678"

    # Clearing VPC ID on a Private zone persists null
    cleared_vpc = client.put(
        f"/api/hosted-zones/{zone_id}",
        headers=headers,
        json={
            "zone_type": "Private",
            "vpc_id": "",
            "vpc_region": "us-west-2",
        },
    )
    assert cleared_vpc.status_code == 200
    assert cleared_vpc.json()["zone_type"] == "Private"
    assert cleared_vpc.json()["vpc_id"] is None

    # Delete
    deleted = client.delete(f"/api/hosted-zones/{zone_id}", headers=headers)
    assert deleted.status_code == 200
    missing = client.get(f"/api/hosted-zones/{zone_id}", headers=headers)
    assert missing.status_code == 404


def test_all_nine_dns_record_types_and_cascade_delete(client: TestClient):
    headers = get_auth_headers(client)

    zone = client.post(
        "/api/hosted-zones",
        headers=headers,
        json={
            "domain_name": "records-test.io",
            "description": "All 9 DNS record types",
            "zone_type": "Public",
        },
    ).json()
    zone_id = zone["id"]

    records_payloads = [
        {
            "record_name": "web",
            "record_type": "A",
            "structured_value": {"ipv4": "203.0.113.15"},
            "ttl": 300,
            "routing_policy": "Simple",
        },
        {
            "record_name": "web6",
            "record_type": "AAAA",
            "structured_value": {"ipv6": "2001:db8::42"},
            "ttl": 300,
            "routing_policy": "Simple",
        },
        {
            "record_name": "blog",
            "record_type": "CNAME",
            "structured_value": {"target_domain": "blog-cdn.example.net"},
            "ttl": 600,
            "routing_policy": "Simple",
        },
        {
            "record_name": "",
            "record_type": "TXT",
            "structured_value": {"text_value": "google-site-verification=abc123"},
            "ttl": 300,
            "routing_policy": "Simple",
        },
        {
            "record_name": "",
            "record_type": "MX",
            "structured_value": {"priority": 10, "mail_server": "mail.records-test.io"},
            "ttl": 3600,
            "routing_policy": "Simple",
        },
        {
            "record_name": "sub",
            "record_type": "NS",
            "structured_value": {"name_server": "ns1.externaldns.org"},
            "ttl": 172800,
            "routing_policy": "Simple",
        },
        {
            "record_name": "15.113.0.203",
            "record_type": "PTR",
            "structured_value": {"target_domain": "web.records-test.io"},
            "ttl": 300,
            "routing_policy": "Simple",
        },
        {
            "record_name": "",
            "record_type": "SRV",
            "structured_value": {
                "service": "_xmpp",
                "protocol": "_tcp",
                "priority": 5,
                "weight": 50,
                "port": 5222,
                "target": "chat.records-test.io",
            },
            "ttl": 300,
            "routing_policy": "Weighted",
        },
        {
            "record_name": "",
            "record_type": "CAA",
            "structured_value": {"flags": 0, "tag": "issue", "value": "letsencrypt.org"},
            "ttl": 3600,
            "routing_policy": "Simple",
        },
    ]

    created_ids = []
    for payload in records_payloads:
        res = client.post(
            f"/api/hosted-zones/{zone_id}/records",
            headers=headers,
            json=payload,
        )
        assert res.status_code == 201, f"Failed {payload['record_type']}: {res.text}"
        created_ids.append(res.json()["id"])

    # Invalid IPv4 rejected
    bad_a = client.post(
        f"/api/hosted-zones/{zone_id}/records",
        headers=headers,
        json={
            "record_name": "bad",
            "record_type": "A",
            "structured_value": {"ipv4": "999.999.1.1"},
            "ttl": 300,
        },
    )
    assert bad_a.status_code == 422

    # Filter by record type SRV and routing policy Weighted
    srv_list = client.get(
        f"/api/hosted-zones/{zone_id}/records?record_type=SRV&routing_policy=Weighted",
        headers=headers,
    )
    assert srv_list.status_code == 200
    assert srv_list.json()["total"] == 1
    assert srv_list.json()["items"][0]["record_name"] == "_xmpp._tcp.records-test.io"

    # Test record DNS lookup simulation
    test_res = client.post(
        f"/api/hosted-zones/{zone_id}/test-record",
        headers=headers,
        json={"record_name": "web", "record_type": "A"},
    )
    assert test_res.status_code == 200
    assert test_res.json()["response_code"] == "NOERROR"
    assert len(test_res.json()["matched_records"]) == 1

    # Update A record
    first_id = created_ids[0]
    upd = client.put(
        f"/api/records/{first_id}",
        headers=headers,
        json={
            "structured_value": {"ipv4": "203.0.113.99"},
            "ttl": 60,
        },
    )
    assert upd.status_code == 200
    assert upd.json()["display_value"] == "203.0.113.99"
    assert upd.json()["ttl"] == 60

    # Export JSON and BIND
    exp_json = client.get(f"/api/hosted-zones/{zone_id}/export?format=json", headers=headers)
    assert exp_json.status_code == 200
    assert len(exp_json.json()["records"]) == 10  # 1 default NS + 9 created

    exp_bind = client.get(f"/api/hosted-zones/{zone_id}/export?format=bind", headers=headers)
    assert exp_bind.status_code == 200
    assert "$ORIGIN records-test.io." in exp_bind.text

    # Delete single record
    del_rec = client.delete(f"/api/records/{first_id}", headers=headers)
    assert del_rec.status_code == 200
    assert client.get(f"/api/records/{first_id}", headers=headers).status_code == 404

    # Delete hosted zone -> cascades remaining records
    del_zone = client.delete(f"/api/hosted-zones/{zone_id}", headers=headers)
    assert del_zone.status_code == 200
    assert client.get(f"/api/records/{created_ids[1]}", headers=headers).status_code == 404


def test_bind_import_and_persistence_across_restart(tmp_path, monkeypatch):
    db_file = tmp_path / "persist_route53.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")

    import importlib
    import database
    import models
    import seed
    import main

    importlib.reload(database)
    importlib.reload(models)
    importlib.reload(seed)
    importlib.reload(main)

    # First backend boot: login, create zone, import BIND records
    with TestClient(main.app) as c1:
        login_res = c1.post(
            "/api/auth/login",
            json={"username": "admin", "password": "Route53@Demo2026"},
        )
        assert login_res.status_code == 200
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        zone = c1.post(
            "/api/hosted-zones",
            headers=headers,
            json={
                "domain_name": "persist-check.io",
                "description": "Restart persistence test",
                "zone_type": "Public",
            },
        ).json()
        zone_id = zone["id"]

        bind_res = c1.post(
            f"/api/hosted-zones/{zone_id}/import-bind",
            headers=headers,
            json={
                "content": (
                    "$ORIGIN persist-check.io.\n"
                    "$TTL 300\n"
                    "app 300 IN A 198.51.100.42\n"
                    "cdn 600 IN CNAME edge.example.net.\n"
                    "@ 3600 IN TXT \"v=spf1 -all\"\n"
                )
            },
        )
        assert bind_res.status_code == 200
        assert bind_res.json()["imported_count"] == 3

    # Simulated backend restart: reload modules pointing to same SQLite file
    importlib.reload(database)
    importlib.reload(models)
    importlib.reload(seed)
    importlib.reload(main)

    with TestClient(main.app) as c2:
        headers = {"Authorization": f"Bearer {token}"}
        # Session token persists across backend restart
        me = c2.get("/api/auth/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["username"] == "admin"

        # Hosted zone & records persist across backend restart
        z = c2.get(f"/api/hosted-zones/{zone_id}", headers=headers)
        assert z.status_code == 200
        assert z.json()["domain_name"] == "persist-check.io"
        assert z.json()["record_count"] == 4  # 1 default NS + 3 imported


def test_dotenv_loading_respects_existing_env(tmp_path, monkeypatch):
    import database

    fake_backend = tmp_path / "backend"
    fake_backend.mkdir()
    (tmp_path / ".env").write_text(
        "TEST_R53_FROM_ENV=loaded-from-dotenv\nTEST_R53_EXISTING=should-not-override\n",
        encoding="utf-8",
    )
    monkeypatch.delenv("TEST_R53_FROM_ENV", raising=False)
    monkeypatch.setenv("TEST_R53_EXISTING", "keep-existing")
    monkeypatch.setattr(database, "BASE_DIR", fake_backend)

    database._load_env_files()

    assert os.environ["TEST_R53_FROM_ENV"] == "loaded-from-dotenv"
    assert os.environ["TEST_R53_EXISTING"] == "keep-existing"


def test_cors_trailing_slash_and_regex(tmp_path, monkeypatch):
    db_file = tmp_path / "cors_route53.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("CORS_ORIGINS", "https://custom-app.example.com/")
    monkeypatch.setenv("CORS_ORIGIN_REGEX", r"^https://.*\.onrender\.com$")

    import importlib
    import database
    import models
    import seed
    import main

    importlib.reload(database)
    importlib.reload(models)
    importlib.reload(seed)
    importlib.reload(main)

    with TestClient(main.app) as test_client:
        res1 = test_client.options(
            "/api/health",
            headers={
                "Origin": "https://aws-route53-web.onrender.com",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert res1.status_code == 200
        assert res1.headers.get("access-control-allow-origin") == "https://aws-route53-web.onrender.com"

        res2 = test_client.get(
            "/api/health",
            headers={"Origin": "https://custom-app.example.com"},
        )
        assert res2.status_code == 200
        assert res2.headers.get("access-control-allow-origin") == "https://custom-app.example.com"

