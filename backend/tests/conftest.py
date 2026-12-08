"""Общая настройка тестов: отдельная база SQLite во временной папке и ИИ без сети.

Запуск из папки backend:  pip install pytest httpx && pytest
Настоящая база (Supabase) и ключ Gemini в тестах не используются.
"""
import os
import sys
import tempfile
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

_tmp = tempfile.mkdtemp(prefix="genetutor-tests-")
# переменные задаются до импорта приложения: load_dotenv не перезаписывает уже заданные
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["SECRET_KEY"] = "test-secret-key-that-is-long-enough-for-hs256"
os.environ["GEMINI_API_KEY"] = ""
os.environ["LIMITS_ENABLED"] = "1"


@pytest.fixture(scope="session")
def app():
    import main  # noqa: E402  (импорт после настройки окружения)

    return main.app


@pytest.fixture(autouse=True)
def no_llm(monkeypatch):
    """Gemini «недоступен»: проверяем, что сайт работает в резервном режиме."""
    import agent
    import llm

    def down(*args, **kwargs):
        raise llm.LLMError("ИИ недоступен в тестах")

    monkeypatch.setattr(llm, "_ask_models", down)
    monkeypatch.setattr(agent, "_run_agent_llm", down)


@pytest.fixture
def client(app):
    from fastapi.testclient import TestClient

    return TestClient(app)


_counter = [0]


@pytest.fixture
def make_user(client):
    """Регистрирует нового пользователя и возвращает заголовки с его токеном."""

    def _make(name="Тест"):
        _counter[0] += 1
        email = f"user{_counter[0]}@test.kz"
        r = client.post("/api/register", json={"name": name, "email": email, "password": "secret123"})
        assert r.status_code == 200, r.text
        return {"Authorization": f"Bearer {r.json()['token']}"}

    return _make
