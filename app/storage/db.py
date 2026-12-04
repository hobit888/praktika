"""Сохранения игроков в SQLite (одна строка = один игрок, состояние в JSON)."""
import json
import sqlite3
import time
from contextlib import closing

from app import config


def _connect():
    config.SAVES_DIR.mkdir(exist_ok=True)
    return sqlite3.connect(config.DB_PATH)


def init_db():
    with closing(_connect()) as conn, conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS saves ("
            "player_id TEXT PRIMARY KEY, data TEXT NOT NULL, "
            "updated_at TEXT DEFAULT CURRENT_TIMESTAMP)"
        )
        # миграция: колонка last_seen нужна для списка «онлайн» (в старых базах её нет)
        columns = [row[1] for row in conn.execute("PRAGMA table_info(saves)")]
        if "last_seen" not in columns:
            conn.execute("ALTER TABLE saves ADD COLUMN last_seen INTEGER NOT NULL DEFAULT 0")


def save(player_id, data):
    now = int(time.time())
    with closing(_connect()) as conn, conn:
        conn.execute(
            "INSERT INTO saves (player_id, data, updated_at, last_seen) VALUES (?, ?, CURRENT_TIMESTAMP, ?) "
            "ON CONFLICT(player_id) DO UPDATE SET data = excluded.data, "
            "updated_at = CURRENT_TIMESTAMP, last_seen = excluded.last_seen",
            (player_id, json.dumps(data, ensure_ascii=False), now),
        )


def load(player_id):
    with closing(_connect()) as conn:
        row = conn.execute("SELECT data FROM saves WHERE player_id = ?", (player_id,)).fetchone()
    return json.loads(row[0]) if row else None


def delete(player_id):
    with closing(_connect()) as conn, conn:
        conn.execute("DELETE FROM saves WHERE player_id = ?", (player_id,))


def touch(player_id, ts=None):
    """Отметка «игрок на связи» (heartbeat). Если сохранения нет, ничего не делает."""
    with closing(_connect()) as conn, conn:
        conn.execute("UPDATE saves SET last_seen = ? WHERE player_id = ?",
                     (int(time.time()) if ts is None else ts, player_id))


def all_saves():
    """Все игроки: [(player_id, data, last_seen)]."""
    with closing(_connect()) as conn:
        rows = conn.execute("SELECT player_id, data, last_seen FROM saves").fetchall()
    return [(pid, json.loads(data), seen) for pid, data, seen in rows]
