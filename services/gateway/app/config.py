from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    auth_upstream: str = "http://localhost:8001"
    jobs_upstream: str = "http://localhost:8002"
    notification_upstream: str = "http://localhost:8003"

    auth_jwks_url: str = "http://localhost:8001/auth/.well-known/jwks.json"
    jwt_issuer: str = "jobs-platform-auth"
    jwt_audience: str = "jobs-platform"

    gateway_port: int = 8080
    log_level: str = "INFO"
    service_name: str = "api-gateway"

    rate_limit_per_minute: int = 120

    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    cors_allow_credentials: bool = False

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
