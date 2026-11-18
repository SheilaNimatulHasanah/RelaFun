"""Klien Gemini API. SATU-SATUNYA file yang menghubungi layanan Google Gemini.

Memakai REST `generateContent` lewat urllib (pustaka bawaan Python) agar tidak
menambah library di Vercel. Kunci API dikirim lewat header, tidak di URL.
"""

from __future__ import annotations

import json
import logging
import urllib.error
import urllib.request
from typing import Any

log = logging.getLogger(__name__)

ALAMAT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

# Saring konten berbahaya cukup ketat karena penggunanya siswa SMP.
PENGATURAN_KEAMANAN = [
    {"category": kategori, "threshold": "BLOCK_LOW_AND_ABOVE"}
    for kategori in (
        "HARM_CATEGORY_HARASSMENT",
        "HARM_CATEGORY_HATE_SPEECH",
        "HARM_CATEGORY_SEXUALLY_EXPLICIT",
        "HARM_CATEGORY_DANGEROUS_CONTENT",
    )
]


class GalatAI(Exception):
    """Gemini tidak bisa dipakai saat ini (kunci salah, kuota habis, lambat, diblokir, dll.)."""


class KlienGemini:
    """Memanggil Gemini dan mengembalikan teks JSON hasil model."""

    def __init__(self, kunci_api: str, model: str, batas_waktu: float = 15.0) -> None:
        self.kunci_api = kunci_api
        self.model = model
        self.batas_waktu = batas_waktu

    def _isi_permintaan(self, instruksi: str, isi: list[dict[str, Any]]) -> dict[str, Any]:
        konfigurasi: dict[str, Any] = {
            "temperature": 0.4,
            "maxOutputTokens": 700,
            "responseMimeType": "application/json",
        }
        if self.model.startswith(("gemini-3", "gemini-4")):
            # Model generasi 3+ mendukung tingkat "berpikir"; rendah = cepat & hemat kuota.
            konfigurasi["thinkingConfig"] = {"thinkingLevel": "LOW"}
        return {
            "systemInstruction": {"parts": [{"text": instruksi}]},
            "contents": isi,
            "generationConfig": konfigurasi,
            "safetySettings": PENGATURAN_KEAMANAN,
        }

    def buat_balasan(self, instruksi: str, isi: list[dict[str, Any]]) -> str:
        """Mengirim percakapan ke Gemini dan mengembalikan teks balasan (berformat JSON)."""
        data = json.dumps(self._isi_permintaan(instruksi, isi)).encode("utf-8")
        permintaan = urllib.request.Request(
            ALAMAT.format(model=self.model),
            data=data,
            method="POST",
            headers={"Content-Type": "application/json", "x-goog-api-key": self.kunci_api},
        )
        try:
            with urllib.request.urlopen(permintaan, timeout=self.batas_waktu) as respons:
                hasil = json.loads(respons.read().decode("utf-8"))
        except urllib.error.HTTPError as galat:
            # Isi galat dicatat ringkas; kunci API tidak pernah ikut tercatat.
            rincian = galat.read().decode("utf-8", "replace")[:300]
            log.warning("Gemini menolak permintaan (HTTP %s): %s", galat.code, rincian)
            raise GalatAI(f"HTTP {galat.code}") from galat
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as galat:
            log.warning("Gemini tidak terjangkau: %s", galat)
            raise GalatAI("tidak terjangkau") from galat

        if hasil.get("promptFeedback", {}).get("blockReason"):
            raise GalatAI(f"diblokir: {hasil['promptFeedback']['blockReason']}")
        kandidat = (hasil.get("candidates") or [{}])[0]
        bagian = kandidat.get("content", {}).get("parts") or []
        teks = "".join(p.get("text", "") for p in bagian if not p.get("thought"))
        if not teks.strip():
            raise GalatAI(f"balasan kosong ({kandidat.get('finishReason', '?')})")
        return teks
