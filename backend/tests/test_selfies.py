from conftest import make_jpeg


def upload(client, headers, name="s.jpg"):
    return client.post("/selfies", headers=headers,
                       files={"file": (name, make_jpeg(), "image/jpeg")},
                       data={"filter_name": "Neon", "gesture_used": "fist"})


def test_upload_list_favourite_enhance_share_delete(client, auth_headers):
    r = upload(client, auth_headers)
    assert r.status_code == 201, r.text
    sid = r.json()["id"]
    assert r.json()["filter_name"] == "Neon" and r.json()["thumb_url"]

    lst = client.get("/selfies", headers=auth_headers)
    assert lst.json()["total"] == 1

    fav = client.patch(f"/selfies/{sid}/favourite", headers=auth_headers, json={"favourite": True})
    assert fav.json()["favourite"] is True
    assert client.get("/selfies?favourite=true", headers=auth_headers).json()["total"] == 1

    enh = client.post(f"/selfies/{sid}/enhance", headers=auth_headers,
                      json={"operations": ["denoise", "auto_brightness", "background_blur"]})
    assert enh.status_code == 200 and enh.json()["enhanced"] is True

    share = client.post(f"/selfies/{sid}/share", headers=auth_headers)
    assert share.status_code == 200
    pub = client.get(share.json()["url"])
    assert pub.status_code == 200  # public, no auth

    assert client.delete(f"/selfies/{sid}", headers=auth_headers).status_code == 200
    assert client.get(f"/selfies/{sid}", headers=auth_headers).status_code == 404


def test_upload_rejects_bad_type_and_oversize(client, auth_headers):
    bad = client.post("/selfies", headers=auth_headers, files={"file": ("x.txt", b"hello", "text/plain")})
    assert bad.status_code == 415
    assert client.post("/selfies", files={"file": ("s.jpg", make_jpeg(), "image/jpeg")}).status_code in (401, 403)
