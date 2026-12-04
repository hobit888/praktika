"""Фабрика Flask-приложения."""


def create_app():
    # импорты внутри функции: игровую логику можно тестировать без установленного Flask
    from flask import Flask

    from app import config
    from app.routes.api import api_bp
    from app.routes.pages import pages_bp
    from app.storage import db

    app = Flask(__name__)
    app.config["SECRET_KEY"] = config.SECRET_KEY
    db.init_db()
    app.register_blueprint(pages_bp)
    app.register_blueprint(api_bp, url_prefix="/api")
    return app
