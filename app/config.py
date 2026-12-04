"""Все пути и настройки в одном месте."""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "app" / "data"      # JSON с врагами, предметами, локациями
SAVES_DIR = BASE_DIR / "saves"            # база сохранений
DB_PATH = SAVES_DIR / "game.db"
SECRET_KEY = "change-me-before-deploy"
