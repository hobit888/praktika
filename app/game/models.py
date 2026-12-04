"""Модель игрока. Враг в бою хранится как обычный dict внутри Player.enemy."""
from dataclasses import asdict, dataclass, field
from typing import Optional


@dataclass
class Player:
    name: str
    char_class: str
    level: int = 1
    xp: int = 0
    hp: int = 1
    max_hp: int = 1
    mp: int = 0
    max_mp: int = 0
    attack: int = 1
    defense: int = 0
    gold: int = 50
    location: str = "village"
    inventory: dict = field(default_factory=dict)   # {item_id: количество}
    weapon: Optional[str] = None
    armor: Optional[str] = None
    enemy: Optional[dict] = None                    # текущий враг, если идёт бой
    kills: int = 0
    won: bool = False

    def to_dict(self):
        return asdict(self)

    @classmethod
    def from_dict(cls, data):
        return cls(**data)
