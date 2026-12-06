import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

PRODUCTION = os.getenv("APP_ENV") == "production"

data_dir = os.getenv("DATA_DIR")

if PRODUCTION and not data_dir:
    raise RuntimeError("DATA_DIR is required in production.")

DATA_DIR = Path(data_dir) if data_dir else BASE_DIR

DATA_DIR.mkdir(parents=True, exist_ok=True)


def get_jwt_secret():

    secret = os.getenv("JWT_SECRET")

    if not secret and not PRODUCTION:
        secret = (BASE_DIR / ".jwt_secret").read_text().strip()

    if not secret or len(secret) < 32:
        raise RuntimeError("A strong JWT_SECRET is required.")

    return secret
