from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    auth_database_url: str = "postgresql+asyncpg://auth:auth@localhost:5433/auth"
    kafka_bootstrap_servers: str = "localhost:9092"

    jwt_private_key_path: Path = Path("./keys/jwt_private.pem")
    jwt_public_key_path: Path = Path("./keys/jwt_public.pem")
    jwt_issuer: str = "jobs-platform-auth"
    jwt_audience: str = "jobs-platform"
    jwt_access_ttl_seconds: int = 900
    jwt_refresh_ttl_seconds: int = 60 * 60 * 24 * 30

    auth_port: int = 8001
    log_level: str = "INFO"

    service_name: str = Field(default="auth-service")


@lru_cache
def get_settings() -> Settings:
    return Settings()
