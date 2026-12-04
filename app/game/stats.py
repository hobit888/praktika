"""Расчёт характеристик и система опыта."""
from app.game.loader import items_data
from app.game.models import Player


def _bonus(item_id):
    return items_data()[item_id]["bonus"] if item_id else 0


def total_attack(p: Player):
    return p.attack + _bonus(p.weapon)


def total_defense(p: Player):
    return p.defense + _bonus(p.armor)


def xp_needed(level):
    return level * 50


def gain_xp(p: Player, amount, log):
    p.xp += amount
    while p.xp >= xp_needed(p.level):
        p.xp -= xp_needed(p.level)
        p.level += 1
        p.max_hp += 15
        p.max_mp += 5
        p.attack += 2
        p.defense += 1
        p.hp, p.mp = p.max_hp, p.max_mp
        log.append(f"Новый уровень: {p.level}! Здоровье и мана восстановлены.")
