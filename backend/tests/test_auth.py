def test_register_login_me_refresh(client):
    r = client.post("/auth/register", json={"email": "x@test.com", "password": "password123"})
    assert r.status_code == 201
    tok = r.json()
    assert tok["access_token"] and tok["refresh_token"]
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {tok['access_token']}"})
    assert me.status_code == 200 and me.json()["email"] == "x@test.com"
    bad = client.post("/auth/login", json={"email": "x@test.com", "password": "wrong-password"})
    assert bad.status_code == 401
    ok = client.post("/auth/login", json={"email": "x@test.com", "password": "password123"})
    assert ok.status_code == 200
    ref = client.post("/auth/refresh", json={"refresh_token": tok["refresh_token"]})
    assert ref.status_code == 200 and ref.json()["access_token"]


def test_me_requires_auth(client):
    assert client.get("/auth/me").status_code == 401


def test_register_duplicate_and_short_password(client):
    client.post("/auth/register", json={"email": "d@test.com", "password": "password123"})
    assert client.post("/auth/register", json={"email": "d@test.com", "password": "password123"}).status_code == 409
    assert client.post("/auth/register", json={"email": "e@test.com", "password": "short"}).status_code == 422
