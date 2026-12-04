"""JSON API: интерфейс общается с игрой только через эти маршруты."""
from uuid import uuid4

from flask import Blueprint, jsonify, request, session

from app.services import game_service as gs
from app.services import social_service as social
from app.storage import db

api_bp = Blueprint("api", __name__)


def _player_id():
    """Каждый браузер получает свой id в cookie -> свой герой и сохранение."""
    if "pid" not in session:
        session["pid"] = uuid4().hex
    return session["pid"]


def _response(p, log):
    return jsonify({"has_player": True, "log": log, **gs.build_view(p)})


@api_bp.get("/state")
def state():
    p = gs.load_player(_player_id())
    if p is None:
        return jsonify({"has_player": False, "classes": gs.class_list()})
    return _response(p, ["Игра загружена."])


@api_bp.post("/new")
def new_game():
    data = request.get_json(silent=True) or {}
    try:
        p = gs.new_game(_player_id(), data.get("name"), data.get("char_class"))
    except ValueError as err:
        return jsonify({"error": str(err)}), 400
    return _response(p, [f"Начало приключения, {p.name}! Загляните в деревню и в лес."])


@api_bp.post("/action")
def action():
    pid = _player_id()
    p = gs.load_player(pid)
    if p is None:
        return jsonify({"error": "Сначала создайте героя."}), 400
    data = request.get_json(silent=True) or {}
    log = gs.perform(p, data.get("action"), data.get("target"))
    gs.save_player(pid, p)
    return _response(p, log)


@api_bp.post("/reset")
def reset():
    gs.reset(_player_id())
    return jsonify({"has_player": False, "classes": gs.class_list()})


@api_bp.get("/players")
def players():
    """Heartbeat + список онлайна и лидеров. Клиент вызывает раз в ~10 секунд."""
    pid = _player_id()
    db.touch(pid)
    return jsonify(social.snapshot(pid))
