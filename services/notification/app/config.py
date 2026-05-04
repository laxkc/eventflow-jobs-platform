from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    redis_url: str = "redis://localhost:6379/0"
    kafka_bootstrap_servers: str = "localhost:9092"

    auth_jwks_url: str = "http://localhost:8001/auth/.well-known/jwks.json"
    jwt_issuer: str = "jobs-platform-auth"
    jwt_audience: str = "jobs-platform"

    notification_port: int = 8003
    log_level: str = "INFO"
    service_name: str = "notification-service"

    ws_heartbeat_seconds: int = 30


@lru_cache
def get_settings() -> Settings:
    return Settings()
