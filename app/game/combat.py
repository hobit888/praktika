"""Пошаговый бой: ход игрока -> ход врага."""
import random

from app.game import inventory
from app.game.loader import classes_data, enemies_data
from app.game.models import Player
from app.game.stats import gain_xp, total_attack, total_defense

rng = random.Random()   # в тестах подменяется на random.Random(seed)


def calc_damage(attack, defense):
    """Урон = атака - половина защиты +-2, но не меньше 1."""
    return max(1, int(attack) - defense // 2 + rng.randint(-2, 2))


def start_battle(p: Player, enemy_id, log):
    base = enemies_data()[enemy_id]
    p.enemy = {
        "id": enemy_id, "name": base["name"], "hp": base["hp"], "max_hp": base["hp"],
        "attack": base["attack"], "defense": base["defense"],
        "xp": base["xp"], "gold": base["gold"], "boss": base.get("boss", False),
    }
    log.append(f"Появился враг: {base['name']}!")


def attack(p: Player, log):
    dmg = calc_damage(total_attack(p), p.enemy["defense"])
    if rng.random() < classes_data()[p.char_class]["crit"]:
        dmg *= 2
        log.append(f"Критический удар! Вы наносите {dmg} урона.")
    else:
        log.append(f"Вы наносите {dmg} урона.")
    _finish_player_turn(p, dmg, log)


def skill(p: Player, log):
    sk = classes_data()[p.char_class]["skill"]
    if p.mp < sk["cost"]:
        log.append("Недостаточно маны.")
        return
    p.mp -= sk["cost"]
    defense = 0 if sk["pierce"] else p.enemy["defense"]
    dmg = calc_damage(total_attack(p) * sk["multiplier"], defense)
    log.append(f"«{sk['name']}»: {dmg} урона!")
    _finish_player_turn(p, dmg, log)


def flee(p: Player, log):
    if p.enemy["boss"]:
        log.append("Дракон не даёт вам уйти!")
    elif rng.random() < 0.5:
        p.enemy = None
        log.append("Вам удалось сбежать.")
        return
    else:
        log.append("Побег не удался!")
    enemy_turn(p, log)


def use_item_in_battle(p: Player, item_id, log):
    if inventory.use_item(p, item_id, log):
        enemy_turn(p, log)


def _finish_player_turn(p: Player, dmg, log):
    p.enemy["hp"] = max(0, p.enemy["hp"] - dmg)
    if p.enemy["hp"] == 0:
        _victory(p, log)
    else:
        enemy_turn(p, log)


def enemy_turn(p: Player, log):
    e = p.enemy
    dmg = calc_damage(e["attack"], total_defense(p))
    p.hp -= dmg
    log.append(f"{e['name']} наносит вам {dmg} урона.")
    if p.hp <= 0:
        _defeat(p, log)


def _victory(p: Player, log):
    e, p.enemy = p.enemy, None
    p.gold += e["gold"]
    p.kills += 1
    log.append(f"Победа над «{e['name']}»! +{e['xp']} опыта, +{e['gold']} золота.")
    gain_xp(p, e["xp"], log)
    if e["boss"]:
        p.won = True
        log.append("Дракон повержен! Королевство спасено. ВЫ ПОБЕДИЛИ!")
    elif rng.random() < 0.3:
        inventory.add_item(p, "health_potion")
        log.append("С врага выпало: Зелье здоровья.")


def _defeat(p: Player, log):
    lost = p.gold // 2
    p.gold -= lost
    p.enemy = None
    p.location = "village"
    p.hp = max(1, p.max_hp // 2)
    log.append(f"Вы повержены... Жители принесли вас в деревню. Потеряно золота: {lost}.")
