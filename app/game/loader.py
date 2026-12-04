"""Загрузка игровых данных из JSON (с кэшем, файлы читаются один раз)."""
import json
from functools import lru_cache

from app import config


@lru_cache(maxsize=None)
def _load(name):
    with open(config.DATA_DIR / f"{name}.json", encoding="utf-8") as f:
        return json.load(f)


def classes_data():
    return _load("classes")


def items_data():
    return _load("items")


def enemies_data():
    return _load("enemies")


def locations_data():
    return _load("locations")
