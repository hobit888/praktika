"""Связующий слой между HTTP (routes) и игровой логикой (game)."""
from app.game import combat, inventory, world
from app.game.loader import classes_data, items_data, locations_data
from app.game.models import Player
from app.game.stats import total_attack, total_defense, xp_needed
from app.storage import db

BATTLE_ACTIONS = {"attack", "skill", "flee", "use"}


def class_list():
    return [{"id": cid, **data} for cid, data in classes_data().items()]


def create_player(name, char_class):
    name = (name or "").strip()
    if not 1 <= len(name) <= 20:
        raise ValueError("Имя должно быть от 1 до 20 символов.")
    if char_class not in classes_data():
        raise ValueError("Неизвестный класс.")
    cd = classes_data()[char_class]
    p = Player(name=name, char_class=char_class, hp=cd["hp"], max_hp=cd["hp"],
               mp=cd["mp"], max_mp=cd["mp"], attack=cd["attack"], defense=cd["defense"])
    inventory.add_item(p, "health_potion", 2)
    return p


def new_game(player_id, name, char_class):
    p = create_player(name, char_class)
    save_player(player_id, p)
    return p


def load_player(player_id):
    data = db.load(player_id)
    return Player.from_dict(data) if data else None


def save_player(player_id, p):
    db.save(player_id, p.to_dict())


def reset(player_id):
    db.delete(player_id)


def perform(p, action, target=None):
    """Выполнить действие игрока. Возвращает список строк для журнала."""
    log = []
    if p.won:
        return ["Вы уже победили! Начните новую игру."]
    in_battle = p.enemy is not None
    if in_battle and action not in BATTLE_ACTIONS:
        return ["Сначала закончите бой!"]
    if not in_battle and action in {"attack", "skill", "flee"}:
        return ["Сейчас не с кем сражаться."]

    shop = locations_data()[p.location].get("shop", [])
    if action == "attack":
        combat.attack(p, log)
    elif action == "skill":
        combat.skill(p, log)
    elif action == "flee":
        combat.flee(p, log)
    elif action == "use":
        if in_battle:
            combat.use_item_in_battle(p, target, log)
        else:
            inventory.use_item(p, target, log)
    elif action == "equip":
        inventory.equip(p, target, log)
    elif action == "travel":
        world.travel(p, target, log)
    elif action == "explore":
        world.explore(p, log)
    elif action == "boss":
        world.challenge_boss(p, log)
    elif action == "buy" and target in shop:
        inventory.buy(p, target, log)
    elif action == "sell" and shop:
        inventory.sell(p, target, log)
    elif action == "rest" and shop:
        inventory.rest(p, log)
    else:
        log.append("Это действие сейчас недоступно.")
    return log


def build_view(p):
    """Всё, что нужно интерфейсу для отрисовки текущего состояния."""
    items = items_data()
    loc = locations_data()[p.location]
    cd = classes_data()[p.char_class]
    return {
        "player": p.to_dict(),
        "derived": {
            "attack": total_attack(p), "defense": total_defense(p),
            "xp_needed": xp_needed(p.level), "class_name": cd["name"], "skill": cd["skill"],
            "weapon_name": items[p.weapon]["name"] if p.weapon else "нет",
            "armor_name": items[p.armor]["name"] if p.armor else "нет",
        },
        "location": {
            "id": p.location, "name": loc["name"], "desc": loc["desc"],
            "has_boss": "boss" in loc,
            "shop": [{"id": i, **items[i]} for i in loc.get("shop", [])],
        },
        "links": [{"id": l, "name": locations_data()[l]["name"],
                   "min_level": locations_data()[l]["min_level"]} for l in loc["links"]],
        "inventory": [{"id": i, "count": c, "sell_price": items[i]["price"] // 2, **items[i]}
                      for i, c in p.inventory.items()],
    }
