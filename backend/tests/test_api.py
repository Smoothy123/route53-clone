def test_requires_auth(client):
    client.cookies.clear()
    assert client.get("/api/hostedzones").status_code == 401


def test_bad_login(client):
    r = client.post("/api/auth/login", json={"account": "demo", "username": "admin", "password": "nope"})
    assert r.status_code == 401
    assert r.json()["code"] == "InvalidCredentials"


def test_logout_invalidates_session(client):
    assert client.get("/api/auth/me").status_code == 200
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/auth/me").status_code == 401


def test_create_zone_creates_default_records(client, zone):
    assert zone["name"] == "test-zone.com"
    assert zone["record_count"] == 2
    assert len(zone["name_servers"]) == 4
    recs = client.get(f"/api/hostedzones/{zone['id']}/records").json()["items"]
    assert [r["type"] for r in recs] == ["NS", "SOA"]
    assert all(r["is_default"] for r in recs)


def test_invalid_zone_name(client):
    r = client.post("/api/hostedzones", json={"name": "-bad-.com"})
    assert r.status_code == 400
    assert r.json()["code"] == "InvalidDomainName"


def test_private_zone_requires_vpc(client):
    r = client.post("/api/hostedzones", json={"name": "priv.local", "type": "private"})
    assert r.status_code == 400


def test_search_and_paginate_zones(client, zone):
    r = client.get("/api/hostedzones", params={"search": "test-zone"}).json()
    assert r["total"] == 1 and r["items"][0]["id"] == zone["id"]
    r = client.get("/api/hostedzones", params={"page_size": 2, "page": 1}).json()
    assert len(r["items"]) == 2 and r["total"] >= 5


def test_update_zone_description_and_tags(client, zone):
    r = client.patch(f"/api/hostedzones/{zone['id']}", json={"description": "new", "tags": [{"key": "team", "value": "dns"}]})
    assert r.status_code == 200
    assert r.json()["description"] == "new"
    assert r.json()["tags"] == [{"key": "team", "value": "dns"}]


def test_record_crud(client, zone):
    zid = zone["id"]
    r = client.post(f"/api/hostedzones/{zid}/records", json={"records": [
        {"name": "www", "type": "A", "ttl": 60, "values": ["192.0.2.1", "192.0.2.2"]},
        {"name": "", "type": "MX", "ttl": 300, "values": ["10 mail.test-zone.com"]},
        {"name": "txt", "type": "TXT", "values": ["hello world"]},
        {"name": "_sip._tcp", "type": "SRV", "values": ["1 2 5060 sip.test-zone.com"]},
        {"name": "", "type": "CAA", "values": ['0 issue amazon.com']},
        {"name": "v6", "type": "AAAA", "values": ["2001:DB8::1"]},
    ]})
    assert r.status_code == 201, r.text
    created = {x["name"] + "/" + x["type"]: x for x in r.json()}
    assert created["txt.test-zone.com/TXT"]["values"] == ['"hello world"']
    assert created["test-zone.com/CAA"]["values"] == ['0 issue "amazon.com"']
    assert created["v6.test-zone.com/AAAA"]["values"] == ["2001:db8::1"]

    www = created["www.test-zone.com/A"]
    r = client.put(f"/api/hostedzones/{zid}/records/{www['id']}", json={"name": "www", "type": "A", "ttl": 120, "values": ["192.0.2.9"]})
    assert r.status_code == 200 and r.json()["ttl"] == 120 and r.json()["values"] == ["192.0.2.9"]

    listed = client.get(f"/api/hostedzones/{zid}/records", params={"search": "192.0.2.9"}).json()
    assert listed["total"] == 1
    listed = client.get(f"/api/hostedzones/{zid}/records", params={"type": ["MX", "SRV"]}).json()
    assert {x["type"] for x in listed["items"]} == {"MX", "SRV"}

    assert client.delete(f"/api/hostedzones/{zid}/records/{www['id']}").status_code == 204
    changes = client.get(f"/api/hostedzones/{zid}/changes").json()
    assert changes["items"][0]["action"] == "DELETE"


def test_record_validation(client, zone):
    zid = zone["id"]
    cases = [
        {"name": "a", "type": "A", "values": ["999.1.1.1"]},
        {"name": "", "type": "CNAME", "values": ["x.com"]},
        {"name": "c", "type": "CNAME", "values": ["a.com", "b.com"]},
        {"name": "m", "type": "MX", "values": ["mail.example.com"]},
        {"name": "s", "type": "SRV", "values": ["1 2 sip.example.com"]},
        {"name": "w", "type": "A", "values": ["1.1.1.1"], "routing_policy": "weighted", "set_identifier": "x"},
        {"name": "outside.other.com.", "type": "A", "values": ["1.1.1.1"]},
    ]
    for body in cases:
        r = client.post(f"/api/hostedzones/{zid}/records", json={"records": [body]})
        assert r.status_code == 400, (body, r.text)


def test_duplicate_and_cname_conflicts(client, zone):
    zid = zone["id"]
    url = f"/api/hostedzones/{zid}/records"
    assert client.post(url, json={"records": [{"name": "dup", "type": "A", "values": ["1.1.1.1"]}]}).status_code == 201
    assert client.post(url, json={"records": [{"name": "dup", "type": "A", "values": ["1.1.1.2"]}]}).status_code == 400
    assert client.post(url, json={"records": [{"name": "dup", "type": "CNAME", "values": ["x.com"]}]}).status_code == 400
    # Batch is atomic: one bad record means nothing is created
    r = client.post(url, json={"records": [{"name": "ok", "type": "A", "values": ["1.1.1.1"]}, {"name": "bad", "type": "A", "values": ["x"]}]})
    assert r.status_code == 400 and r.json()["index"] == 1
    assert client.get(url, params={"search": "ok.test-zone"}).json()["total"] == 0


def test_default_records_and_zone_delete(client, zone):
    zid = zone["id"]
    recs = client.get(f"/api/hostedzones/{zid}/records").json()["items"]
    soa = next(r for r in recs if r["type"] == "SOA")
    assert client.delete(f"/api/hostedzones/{zid}/records/{soa['id']}").status_code == 400

    r = client.post(f"/api/hostedzones/{zid}/records", json={"records": [{"name": "x", "type": "A", "values": ["1.1.1.1"]}]})
    rid = r.json()[0]["id"]
    r = client.delete(f"/api/hostedzones/{zid}")
    assert r.status_code == 400 and r.json()["code"] == "HostedZoneNotEmpty"
    client.post(f"/api/hostedzones/{zid}/records/batch-delete", json={"ids": [rid]})
    assert client.delete(f"/api/hostedzones/{zid}").status_code == 204
    assert client.get(f"/api/hostedzones/{zid}").status_code == 404


def test_record_protection(client, zone):
    zid = zone["id"]
    rid = client.post(f"/api/hostedzones/{zid}/records", json={"records": [{"name": "p", "type": "A", "values": ["1.1.1.1"]}]}).json()[0]["id"]
    client.post(f"/api/hostedzones/{zid}/records/protection", json={"ids": [rid], "protected": True})
    assert client.delete(f"/api/hostedzones/{zid}/records/{rid}").status_code == 400
    client.post(f"/api/hostedzones/{zid}/records/protection", json={"ids": [rid], "protected": False})
    assert client.delete(f"/api/hostedzones/{zid}/records/{rid}").status_code == 204


def test_zone_file_import_and_export(client, zone):
    zid = zone["id"]
    text = """$TTL 1h
@   IN SOA ns1.test-zone.com. admin.test-zone.com. ( 1 7200 900 1209600 86400 )
@   IN NS ns1.test-zone.com.
www 300 IN A 10.0.0.1
    300 IN A 10.0.0.2
blog IN CNAME www
@ IN MX 10 mail.test-zone.com.
@ IN TXT "v=spf1 -all"
"""
    preview = client.post(f"/api/hostedzones/{zid}/zonefile/preview", json={"zone_file": text}).json()
    assert len(preview["records"]) == 4 and len(preview["skipped"]) == 2
    r = client.post(f"/api/hostedzones/{zid}/zonefile/import", json={"zone_file": text})
    assert r.status_code == 201 and r.json()["created"] == 4
    # Importing again fails because the records already exist
    assert client.post(f"/api/hostedzones/{zid}/zonefile/import", json={"zone_file": text}).status_code == 400

    bind = client.get(f"/api/hostedzones/{zid}/export", params={"format": "bind"}).text
    assert "www.test-zone.com.\t300\tIN\tA\t10.0.0.2" in bind
    as_json = client.get(f"/api/hostedzones/{zid}/export", params={"format": "json"}).json()
    assert as_json["HostedZone"]["Name"] == "test-zone.com."

    bad = client.post(f"/api/hostedzones/{zid}/zonefile/preview", json={"zone_file": "www IN A not-an-ip"}).json()
    assert bad["errors"]


def test_multi_term_search_and_sorting(client, zone):
    zid = zone["id"]
    client.post(f"/api/hostedzones/{zid}/records", json={"records": [
        {"name": "alpha", "type": "A", "values": ["10.0.0.1"]},
        {"name": "alpha-mail", "type": "MX", "values": ["10 mx.test-zone.com"]},
        {"name": "beta", "type": "A", "values": ["10.0.0.2"]},
    ]})
    r = client.get(f"/api/hostedzones/{zid}/records", params=[("search", "alpha"), ("search", "10.0.0")]).json()
    assert [x["name"] for x in r["items"]] == ["alpha.test-zone.com"]
    for key in ["alias", "differentiator", "health_check_id", "evaluate", "set_identifier", "protected", "ttl", "value"]:
        assert client.get(f"/api/hostedzones/{zid}/records", params={"sort_by": key, "sort_dir": "desc"}).status_code == 200
    z = client.get("/api/hostedzones", params=[("search", "test"), ("search", "zone"), ("sort_by", "created_by")]).json()
    assert z["total"] == 1
