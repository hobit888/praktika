"""Точка входа: python run.py"""
from app import create_app

app = create_app()

if __name__ == "__main__":
    # host=0.0.0.0 -> игра доступна другим устройствам в одной Wi-Fi сети
    app.run(host="0.0.0.0", port=5000, debug=False)
