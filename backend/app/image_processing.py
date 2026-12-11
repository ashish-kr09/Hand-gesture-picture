"""Pillow thumbnails + enhance ops (denoise / auto-brightness / background blur).
Uses OpenCV when available; falls back to pure Pillow (e.g. 32-bit Windows without wheels)."""
import io

try:
    import cv2
    import numpy as np
except Exception:  # pragma: no cover
    cv2 = None
    np = None

from PIL import Image, ImageDraw, ImageFilter, ImageOps


def make_thumbnail(data: bytes, max_size: int = 360) -> bytes:
    img = Image.open(io.BytesIO(data)).convert("RGB")
    img.thumbnail((max_size, max_size))
    out = io.BytesIO()
    img.save(out, "JPEG", quality=82)
    return out.getvalue()


def _enhance_pillow(data: bytes, ops: set[str]) -> bytes:
    img = Image.open(io.BytesIO(data)).convert("RGB")
    if "denoise" in ops:
        img = img.filter(ImageFilter.MedianFilter(3))
    if "auto_brightness" in ops:
        img = ImageOps.autocontrast(img, cutoff=1)
    if "background_blur" in ops:
        w, h = img.size
        blurred = img.filter(ImageFilter.GaussianBlur(8))
        mask = Image.new("L", (w, h), 0)
        d = ImageDraw.Draw(mask)
        d.ellipse([w / 6, h / 6, 5 * w / 6, 5 * h / 6], fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(12))
        img = Image.composite(img, blurred, mask)
    out = io.BytesIO()
    img.save(out, "JPEG", quality=90)
    return out.getvalue()


def enhance(data: bytes, operations: list[str]) -> bytes:
    ops = {o.lower() for o in operations} or {"denoise", "auto_brightness", "background_blur"}
    if cv2 is None:
        return _enhance_pillow(data, ops)
    arr = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if arr is None:
        return data
    if "denoise" in ops:
        arr = cv2.fastNlMeansDenoisingColored(arr, None, 12, 12, 7, 21)
    if "auto_brightness" in ops:
        lab = cv2.cvtColor(arr, cv2.COLOR_BGR2LAB)
        l, a, b = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        arr = cv2.cvtColor(cv2.merge((clahe.apply(l), a, b)), cv2.COLOR_LAB2BGR)
    if "background_blur" in ops:
        h, w = arr.shape[:2]
        blurred = cv2.GaussianBlur(arr, (0, 0), 12)
        mask = np.zeros((h, w), np.uint8)
        cv2.ellipse(mask, (w // 2, h // 2), (w // 3, h // 3), 0, 0, 360, 255, -1)
        mask = cv2.GaussianBlur(mask, (0, 0), 15).astype(np.float32) / 255.0
        arr = (arr * mask[..., None] + blurred * (1 - mask[..., None])).astype(np.uint8)
    ok, buf = cv2.imencode(".jpg", arr, [cv2.IMWRITE_JPEG_QUALITY, 90])
    return buf.tobytes() if ok else data
