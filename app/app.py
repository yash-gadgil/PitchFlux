from flask import Flask
from flask_cors import CORS
from lib.rate_limiter import limiter
from routes.blueprint import bp
from config import Config

def create_app():
    config = Config()
    
    app = Flask(__name__)
    app.config.from_object(config)
    
    limiter.init_app(app)

    app.register_blueprint(bp)
    
    origins = [o.strip() for o in config.FRONTEND_ORIGINS.split(',') if o.strip()]
    
    CORS(
        app,
        resources={r"/*": {"origins": origins}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization", "X-Requested-With"],
        methods=["GET", "POST", "OPTIONS"],
    )
    
    return app

app = create_app()

if __name__ == "__main__":
    app.run()