import os
import datetime
import secrets
from pathlib import Path

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from database import get_db
from models import User

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    # Раньше здесь был запасной ключ "dev-only-secret": он лежит в публичном репозитории,
    # и с ним любой мог бы подделать токен. Теперь без ключа создаётся случайный на время работы
    # сервера (после перезапуска нужно войти заново). Для деплоя задайте SECRET_KEY в .env.
    SECRET_KEY = secrets.token_urlsafe(48)
    print("ВНИМАНИЕ: SECRET_KEY не задан в .env, используется временный ключ. Входы сбросятся после перезапуска.")
bearer = HTTPBearer()


def hash_password(password: str) -> str:
    """Превращает пароль в хеш. Исходный пароль восстановить нельзя."""
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    """Проверяет, подходит ли введённый пароль к хешу из базы."""
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def create_token(user_id: int) -> str:
    """Создаёт токен (JWT), действующий 12 часов."""
    payload = {
        "sub": str(user_id),
        "exp": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=12),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm="HS256")


def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    """Достаёт пользователя по токену. Используется в защищённых эндпоинтах."""
    try:
        data = jwt.decode(creds.credentials, SECRET_KEY, algorithms=["HS256"])
        user_id = int(data["sub"])
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Недействительный токен")
    # ошибка базы данных — это 500, а не «выйдите из аккаунта», поэтому запрос вне try
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="Пользователь не найден")
    return user