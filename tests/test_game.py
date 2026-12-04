"""Запуск: python -m unittest discover tests"""
import random
import unittest

from app.game import combat, inventory
from app.game.stats import gain_xp, total_attack
from app.services import game_service as gs


class GameTests(unittest.TestCase):
    def setUp(self):
        combat.rng = random.Random(42)
        self.p = gs.create_player("Тест", "warrior")

    def test_damage_is_at_least_one(self):
        self.assertGreaterEqual(combat.calc_damage(1, 100), 1)

    def test_invalid_name_and_class(self):
        with self.assertRaises(ValueError):
            gs.create_player("", "warrior")
        with self.assertRaises(ValueError):
            gs.create_player("Имя", "paladin")

    def test_level_up(self):
        log = []
        gain_xp(self.p, 60, log)
        self.assertEqual(self.p.level, 2)
        self.assertEqual(self.p.hp, self.p.max_hp)

    def test_buy_and_equip(self):
        log = []
        self.assertFalse(inventory.buy(self.p, "steel_sword", log))   # не хватает золота
        self.p.gold = 500
        self.assertTrue(inventory.buy(self.p, "iron_sword", log))
        before = total_attack(self.p)
        inventory.equip(self.p, "iron_sword", log)
        self.assertEqual(total_attack(self.p), before + 5)

    def test_victory_gives_reward(self):
        log = []
        combat.start_battle(self.p, "goblin", log)
        self.p.enemy["hp"] = 1
        gold = self.p.gold
        combat.attack(self.p, log)
        self.assertIsNone(self.p.enemy)
        self.assertGreater(self.p.gold, gold)

    def test_defeat_returns_to_village(self):
        log = []
        self.p.location = "forest"
        combat.start_battle(self.p, "orc", log)
        self.p.hp = 1
        self.p.gold = 100
        combat.attack(self.p, log)
        self.assertEqual(self.p.location, "village")
        self.assertEqual(self.p.gold, 50)

    def test_no_travel_below_required_level(self):
        self.p.location = "forest"
        log = gs.perform(self.p, "travel", "cave")
        self.assertEqual(self.p.location, "forest")
        self.assertIn("уровень", log[0])

    def test_actions_blocked_during_battle(self):
        self.p.location = "forest"
        combat.start_battle(self.p, "goblin", [])
        log = gs.perform(self.p, "travel", "village")
        self.assertEqual(self.p.location, "forest")
        self.assertIn("бой", log[0])


if __name__ == "__main__":
    unittest.main()


class ShopItemsTests(unittest.TestCase):
    def setUp(self):
        self.p = gs.create_player("Тест", "warrior")

    def test_items_are_consistent(self):
        from app.game.loader import items_data, locations_data
        items = items_data()
        for item_id in locations_data()["village"]["shop"]:
            self.assertIn(item_id, items)
        for item_id, it in items.items():
            self.assertIn(it["type"], ("potion", "weapon", "armor"), item_id)
            self.assertGreaterEqual(it["req_level"], 1, item_id)
            self.assertIn("bonus" if it["type"] != "potion" else "value", it, item_id)

    def test_cannot_buy_above_level(self):
        log = []
        self.p.gold = 5000
        self.assertFalse(inventory.buy(self.p, "dragon_slayer", log))   # нужен 9 уровень
        self.assertEqual(self.p.gold, 5000)
        self.p.level = 9
        self.assertTrue(inventory.buy(self.p, "dragon_slayer", log))

    def test_new_sword_raises_attack(self):
        log = []
        self.p.gold, self.p.level = 1000, 5
        inventory.buy(self.p, "knight_sword", log)
        before = total_attack(self.p)
        inventory.equip(self.p, "knight_sword", log)
        self.assertEqual(total_attack(self.p), before + 16)

    def test_big_potion_heals_more(self):
        log = []
        self.p.hp = 10
        inventory.add_item(self.p, "big_health_potion")
        inventory.use_item(self.p, "big_health_potion", log)
        self.assertEqual(self.p.hp, 110)
