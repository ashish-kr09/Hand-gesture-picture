import random


def fake_landmarks(label_idx: int, sample_idx: int = 0):
    """21 landmarks separable *after* wrist-normalisation: 'fist' fingertips fold
    toward the wrist, 'open_palm' fingertips extend away from it."""
    rng = random.Random(1234 + sample_idx * 77 + label_idx)
    tips = {8, 12, 16, 20}
    pts = []
    for i in range(21):
        x = i * 0.01 + rng.uniform(-0.003, 0.003)
        y = i * 0.005 + rng.uniform(-0.003, 0.003)
        if i in tips:
            if label_idx == 0:   # open palm: tips far from wrist
                x += 0.25; y += 0.15
            else:                # fist: tips folded back near wrist
                x -= 0.02; y += 0.01
        pts += [x, y, rng.uniform(-0.003, 0.003)]
    return pts


def test_samples_train_stats(client, auth_headers):
    samples = []
    for li, label in enumerate(["open_palm", "fist"]):
        for si in range(30):
            samples.append({"label": label, "landmarks": fake_landmarks(li, si)})
    r = client.post("/gestures/samples", headers=auth_headers, json={"samples": samples})
    assert r.status_code == 201 and r.json()["inserted"] == 60

    stats = client.get("/gestures/stats", headers=auth_headers)
    assert stats.json()["samples_per_label"]["open_palm"] == 30

    tr = client.post("/gestures/train", headers=auth_headers)
    assert tr.status_code == 200, tr.text
    body = tr.json()
    assert body["accuracy"] >= 0.8
    assert len(body["confusion_matrix"]) == 2
    assert body["model_url"]

    latest = client.get("/gestures/model/latest", headers=auth_headers)
    assert latest.json()["version"] == body["version"]
    f = client.get(body["model_url"], headers=auth_headers)
    assert f.status_code == 200 and "labels" in f.json()


def test_bad_sample_length_rejected(client, auth_headers):
    r = client.post("/gestures/samples", headers=auth_headers,
                    json={"samples": [{"label": "fist", "landmarks": [0.0] * 10}]})
    assert r.status_code == 422


def test_events_analytics_and_settings(client, auth_headers):
    assert client.post("/events", headers=auth_headers,
                       json={"type": "capture", "meta": {"duration_ms": 1200}}).status_code == 201
    a = client.get("/analytics/summary", headers=auth_headers)
    assert a.status_code == 200 and a.json()["average_countdown_ms"] == 1200
    s = client.put("/settings", headers=auth_headers, json={"hold_ms": 1500, "theme": "light"})
    assert s.json()["hold_ms"] == 1500 and s.json()["theme"] == "light"
    assert client.get("/settings", headers=auth_headers).json()["hold_ms"] == 1500
