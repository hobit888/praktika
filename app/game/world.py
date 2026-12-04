"""Перемещение по карте, исследование, вызов босса."""
from app.game import combat
from app.game.loader import locations_data
from app.game.models import Player
from app.game.inventory import add_item


def travel(p: Player, dest, log):
    locations = locations_data()
    if dest not in locations[p.location]["links"]:
        log.append("Туда нельзя пройти отсюда.")
        return
    target = locations[dest]
    if p.level < target["min_level"]:
        log.append(f"Слишком опасно! Нужен уровень {target['min_level']}.")
        return
    p.location = dest
    log.append(f"Вы пришли: {target['name']}.")


def explore(p: Player, log):
    loc = locations_data()[p.location]
    if loc.get("safe"):
        log.append("В деревне безопасно. Чтобы искать приключения, отправляйтесь в путь.")
        return
    roll = combat.rng.random()
    if roll < 0.70:
        combat.start_battle(p, combat.rng.choice(loc["enemies"]), log)
    elif roll < 0.85:
        gold = combat.rng.randint(5, 20)
        p.gold += gold
        log.append(f"Вы нашли кошелёк: +{gold} золота.")
    elif roll < 0.95:
        add_item(p, "health_potion")
        log.append("Вы нашли Зелье здоровья.")
    else:
        log.append("Вы долго бродили, но ничего не нашли.")


def challenge_boss(p: Player, log):
    boss = locations_data()[p.location].get("boss")
    if not boss:
        log.append("Здесь нет босса.")
        return
    log.append("Вы входите в главный зал...")
    combat.start_battle(p, boss, log)
