"""Онлайн и лидеры. Запуск: python -m unittest discover tests"""
import shutil
import tempfile
import unittest
from pathlib import Path

from app import config
from app.services import game_service as gs
from app.services import social_service as social
from app.storage import db


class SocialTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self._old = (config.SAVES_DIR, config.DB_PATH)
        config.SAVES_DIR, config.DB_PATH = self.tmp, self.tmp / "t.db"
        db.init_db()

    def tearDown(self):
        config.SAVES_DIR, config.DB_PATH = self._old
        shutil.rmtree(self.tmp, ignore_errors=True)

    def add(self, pid, name, level=1, kills=0, won=False):
        p = gs.create_player(name, "warrior")
        p.level, p.kills, p.won = level, kills, won
        gs.save_player(pid, p)

    def test_leaderboard_order(self):
        self.add("a", "Слабый", level=2)
        self.add("b", "Сильный", level=9, kills=30)
        self.add("c", "Герой", level=5, won=True)           # победитель выше всех
        self.add("d", "Равный", level=9, kills=10)
        names = [e["name"] for e in social.snapshot("a")["leaders"]]
        self.assertEqual(names, ["Герой", "Сильный", "Равный", "Слабый"])

    def test_online_window(self):
        self.add("a", "Тут")
        self.add("b", "Ушёл")
        db.touch("a", ts=1000)
        db.touch("b", ts=1000 - 300)
        names = [e["name"] for e in social.snapshot("a", now=1010)["online"]]
        self.assertEqual(names, ["Тут"])

    def test_my_row_added_when_outside_top(self):
        for i in range(5):
            self.add(f"p{i}", f"Игрок{i}", level=10 - i)
        self.add("me", "Новичок", level=1)
        snap = social.snapshot("me", limit=3)
        self.assertEqual(len(snap["leaders"]), 4)
        self.assertTrue(snap["leaders"][-1]["is_me"])
        self.assertEqual(snap["me_rank"], 6)

    def test_ids_not_leaked(self):
        self.add("secret-id-123", "Аня")
        self.assertNotIn("secret-id-123", str(social.snapshot("secret-id-123")))

    def test_migration_adds_last_seen(self):
        import sqlite3
        old = self.tmp / "old.db"
        con = sqlite3.connect(old)
        con.execute("CREATE TABLE saves (player_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT)")
        con.commit(); con.close()
        config.DB_PATH = old
        db.init_db()
        con = sqlite3.connect(old)
        cols = [r[1] for r in con.execute("PRAGMA table_info(saves)")]
        con.close()
        self.assertIn("last_seen", cols)


if __name__ == "__main__":
    unittest.main()
