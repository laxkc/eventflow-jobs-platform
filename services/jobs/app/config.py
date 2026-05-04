from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    jobs_database_url: str = "postgresql+asyncpg://jobs:jobs@localhost:5434/jobs"
    kafka_bootstrap_servers: str = "localhost:9092"

    auth_jwks_url: str = "http://localhost:8001/auth/.well-known/jwks.json"
    jwt_issuer: str = "jobs-platform-auth"
    jwt_audience: str = "jobs-platform"

    jobs_port: int = 8002
    log_level: str = "INFO"
    service_name: str = "jobs-service"


@lru_cache
def get_settings() -> Settings:
    return Settings()
