"""Инвентарь: предметы, экипировка, магазин, отдых."""
from app.game.loader import items_data
from app.game.models import Player

REST_PRICE = 10


def add_item(p: Player, item_id, count=1):
    p.inventory[item_id] = p.inventory.get(item_id, 0) + count


def remove_item(p: Player, item_id):
    p.inventory[item_id] -= 1
    if p.inventory[item_id] <= 0:
        del p.inventory[item_id]


def use_item(p: Player, item_id, log):
    """Использовать зелье. Возвращает True, если предмет потрачен."""
    if p.inventory.get(item_id, 0) <= 0:
        log.append("У вас нет такого предмета.")
        return False
    item = items_data()[item_id]
    if item["type"] != "potion":
        log.append("Этот предмет нельзя использовать, его можно надеть.")
        return False
    if item["effect"] == "heal_hp":
        if p.hp >= p.max_hp:
            log.append("Здоровье уже полное.")
            return False
        healed = min(item["value"], p.max_hp - p.hp)
        p.hp += healed
        log.append(f"Вы выпили «{item['name']}»: +{healed} HP.")
    else:
        if p.mp >= p.max_mp:
            log.append("Мана уже полная.")
            return False
        restored = min(item["value"], p.max_mp - p.mp)
        p.mp += restored
        log.append(f"Вы выпили «{item['name']}»: +{restored} MP.")
    remove_item(p, item_id)
    return True


def equip(p: Player, item_id, log):
    item = items_data().get(item_id)
    if not item or item["type"] not in ("weapon", "armor") or p.inventory.get(item_id, 0) <= 0:
        log.append("Это нельзя надеть.")
        return False
    if p.level < item.get("req_level", 1):
        log.append(f"Нужен уровень {item['req_level']}, чтобы надеть: {item['name']}.")
        return False
    slot = item["type"]            # поля Player называются так же: weapon / armor
    old = getattr(p, slot)
    remove_item(p, item_id)
    if old:
        add_item(p, old)
    setattr(p, slot, item_id)
    log.append(f"Вы надели: {item['name']}.")
    return True


def buy(p: Player, item_id, log):
    item = items_data()[item_id]
    if p.level < item.get("req_level", 1):
        log.append(f"Нужен уровень {item['req_level']}: {item['name']}.")
        return False
    if p.gold < item["price"]:
        log.append("Не хватает золота.")
        return False
    p.gold -= item["price"]
    add_item(p, item_id)
    log.append(f"Куплено: {item['name']} (-{item['price']} золота).")
    return True


def sell(p: Player, item_id, log):
    if p.inventory.get(item_id, 0) <= 0:
        log.append("У вас нет такого предмета.")
        return False
    item = items_data()[item_id]
    price = item["price"] // 2
    remove_item(p, item_id)
    p.gold += price
    log.append(f"Продано: {item['name']} (+{price} золота).")
    return True


def rest(p: Player, log):
    if p.gold < REST_PRICE:
        log.append(f"Ночлег стоит {REST_PRICE} золота.")
        return False
    p.gold -= REST_PRICE
    p.hp, p.mp = p.max_hp, p.max_mp
    log.append(f"Вы переночевали в таверне (-{REST_PRICE} золота). HP и MP восстановлены.")
    return True
