"""OCR and text extraction for lab reports."""

from __future__ import annotations

import base64
from pathlib import Path
from typing import Any

import httpx

from ..config import GOOGLE_VISION_API_KEY, OCR_SPACE_API_KEY, OPENAI_API_KEY


def _extract_pdf_text(path: Path) -> str:
    try:
        import fitz  # pymupdf
    except ImportError:
        return ""
    try:
        doc = fitz.open(path)
        parts: list[str] = []
        for page in doc:
            parts.append(page.get_text("text"))
        doc.close()
        return "\n".join(parts).strip()
    except Exception:
        return ""


def _extract_image_text_tesseract(path: Path) -> str:
    try:
        import pytesseract
        from PIL import Image
    except ImportError:
        return ""
    try:
        img = Image.open(path)
        return (pytesseract.image_to_string(img) or "").strip()
    except Exception:
        return ""


def _ocr_space(path: Path) -> str:
    if not OCR_SPACE_API_KEY:
        return ""
    try:
        with path.open("rb") as f:
            files = {"file": (path.name, f)}
            data = {
                "apikey": OCR_SPACE_API_KEY,
                "language": "eng",
                "isOverlayRequired": "false",
                "detectOrientation": "true",
                "scale": "true",
                "OCREngine": "2",
            }
            r = httpx.post(
                "https://api.ocr.space/parse/image",
                files=files,
                data=data,
                timeout=60.0,
            )
        payload = r.json()
        if not payload.get("IsErroredOnProcessing"):
            parsed = payload.get("ParsedResults") or []
            return "\n".join(p.get("ParsedText", "") for p in parsed).strip()
    except Exception:
        pass
    return ""


def _google_vision(path: Path) -> str:
    if not GOOGLE_VISION_API_KEY:
        return ""
    try:
        content = base64.b64encode(path.read_bytes()).decode("ascii")
        suffix = path.suffix.lower()
        mime = "application/pdf" if suffix == ".pdf" else "image/jpeg"
        if suffix in (".png",):
            mime = "image/png"
        body = {
            "requests": [
                {
                    "image": {"content": content},
                    "features": [{"type": "DOCUMENT_TEXT_DETECTION"}],
                }
            ]
        }
        url = f"https://vision.googleapis.com/v1/images:annotate?key={GOOGLE_VISION_API_KEY}"
        r = httpx.post(url, json=body, timeout=60.0)
        data = r.json()
        responses = data.get("responses") or []
        if responses and "fullTextAnnotation" in responses[0]:
            return responses[0]["fullTextAnnotation"].get("text", "").strip()
    except Exception:
        pass
    return ""


def extract_text_from_file(path: Path, mime_type: str = "") -> dict[str, Any]:
    """
    Extract text using best available method.
    Returns { text, method, ok }.
    """
    suffix = path.suffix.lower()
    is_pdf = suffix == ".pdf" or "pdf" in (mime_type or "").lower()
    is_image = suffix in (".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff") or (
        (mime_type or "").startswith("image/")
    )

    if is_pdf:
        text = _extract_pdf_text(path)
        if len(text) > 40:
            return {"text": text, "method": "pymupdf", "ok": True}
        ocr = _ocr_space(path) or _google_vision(path)
        if ocr:
            return {"text": ocr, "method": "ocr_api_pdf", "ok": True}
        return {"text": text, "method": "pymupdf_partial", "ok": bool(text)}

    if is_image:
        for fn, name in (
            (_ocr_space, "ocr_space"),
            (_google_vision, "google_vision"),
            (_extract_image_text_tesseract, "tesseract"),
        ):
            text = fn(path)
            if len(text) > 20:
                return {"text": text, "method": name, "ok": True}
        return {"text": "", "method": "none", "ok": False}

    # fallback: try reading as text
    try:
        raw = path.read_text(encoding="utf-8", errors="ignore")
        if len(raw) > 10:
            return {"text": raw, "method": "plain_text", "ok": True}
    except Exception:
        pass
    return {"text": "", "method": "unsupported", "ok": False}


def ai_enhance_parse(ocr_text: str, partial_metrics: dict[str, Any]) -> dict[str, Any]:
    """Optional OpenAI pass to refine structured metrics from OCR text."""
    if not OPENAI_API_KEY or not ocr_text.strip():
        return partial_metrics
    try:
        prompt = (
            "Extract medical lab values from this report text as JSON only. "
            "Keys: hemoglobin, sugar, cholesterol, platelets, bp (string 120/80), "
            "creatinine, alt, ast, tsh, hba1c, vitamin_d, vitamin_b12. "
            "Use numbers only where applicable. Omit missing keys.\n\n"
            f"Text:\n{ocr_text[:6000]}"
        )
        r = httpx.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {OPENAI_API_KEY}"},
            json={
                "model": "gpt-4o-mini",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.1,
                "response_format": {"type": "json_object"},
            },
            timeout=45.0,
        )
        if not r.is_success:
            return partial_metrics
        import json

        content = r.json()["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        merged = {**partial_metrics, **{k: v for k, v in parsed.items() if k != "_units" and v is not None}}
        return merged
    except Exception:
        return partial_metrics
