import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(__file__).resolve().parent / "test.db")


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient

    from app.database import Base, engine
    from app.main import app

    Base.metadata.drop_all(engine)
    with TestClient(app) as c:
        r = c.post("/api/auth/login", json={"account": "demo", "username": "admin", "password": "route53demo"})
        assert r.status_code == 200
        yield c
    Base.metadata.drop_all(engine)


@pytest.fixture()
def zone(client):
    r = client.post("/api/hostedzones", json={"name": "Test-Zone.com.", "description": "tests"})
    assert r.status_code == 201, r.text
    return r.json()
