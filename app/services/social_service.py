"""Список онлайна и таблица лидеров.

Наружу отдаются только отображаемые данные (имя, класс, уровень), идентификаторы игроков не раскрываются."""
import time

from app.game.loader import classes_data, locations_data
from app.game.models import Player
from app.storage import db

ONLINE_WINDOW = 45      # секунд: клиент шлёт heartbeat каждые ~10 с, значит 45 с = «на связи»
TOP_LIMIT = 10


def _entry(pid, data, seen, me_id):
    try:
        p = Player.from_dict(data)
    except TypeError:                    # запись старого формата пропускаем, а не ломаем всю таблицу
        return None
    return {
        "name": p.name,
        "class_name": classes_data().get(p.char_class, {}).get("name", p.char_class),
        "level": p.level, "kills": p.kills, "won": p.won, "xp": p.xp,
        "location": locations_data().get(p.location, {}).get("name", ""),
        "in_battle": p.enemy is not None,
        "is_me": pid == me_id, "_seen": seen,
    }


def _public(e, rank=None):
    out = {k: v for k, v in e.items() if not k.startswith("_")}
    if rank is not None:
        out["rank"] = rank
    return out


def snapshot(me_id, now=None, limit=TOP_LIMIT):
    now = int(time.time()) if now is None else now
    entries = [e for e in (_entry(pid, d, s, me_id) for pid, d, s in db.all_saves()) if e]
    # победители выше, затем уровень, убийства, опыт; при равенстве по имени (порядок стабильный)
    ranked = sorted(entries, key=lambda e: (not e["won"], -e["level"], -e["kills"], -e["xp"], e["name"].lower()))
    leaders = [_public(e, i + 1) for i, e in enumerate(ranked[:limit])]
    me_rank = next((i + 1 for i, e in enumerate(ranked) if e["is_me"]), None)
    if me_rank and me_rank > limit:      # если я не в топе, показываем свою строку внизу
        leaders.append(_public(ranked[me_rank - 1], me_rank))
    online = sorted((e for e in entries if now - e["_seen"] <= ONLINE_WINDOW),
                    key=lambda e: (-e["level"], e["name"].lower()))
    return {"online": [_public(e) for e in online], "leaders": leaders,
            "total": len(entries), "me_rank": me_rank}
