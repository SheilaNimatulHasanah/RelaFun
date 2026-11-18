import pytest

from backend.app import create_app
from backend.db import RepoMemori
from backend.routes import pembatas_bimbingan, pembatas_masuk


@pytest.fixture
def repo():
    return RepoMemori()


@pytest.fixture
def app(repo):
    pembatas_masuk._catatan.clear()
    pembatas_bimbingan._catatan.clear()
    # Tanpa klien AI (AI_AKTIF=False) agar tes tidak pernah menghubungi Gemini sungguhan.
    return create_app({"TESTING": True, "SECRET_KEY": "kunci-tes", "AI_AKTIF": False}, repo=repo)


@pytest.fixture
def klien(app):
    return app.test_client()


@pytest.fixture
def klien_masuk(klien):
    respons = klien.post("/api/masuk", json={"nama": "Rina"})
    assert respons.status_code == 201
    return klien
