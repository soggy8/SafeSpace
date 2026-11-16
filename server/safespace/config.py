from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://safespace:safespace@localhost:5433/safespace"
    secret_key: str = "dev-only-change-me"
    public_url: str = "http://127.0.0.1:5000"
    support_url: str = "http://127.0.0.1:8080/donate.html"
    extension_origin: str = "chrome-extension://development"
    cookie_secure: bool = False
    testing: bool = False
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from: str = "safespace@localhost"
    retention_days: int = 90

    def assert_production_safe(self) -> None:
        if self.cookie_secure and self.secret_key == "dev-only-change-me":
            raise RuntimeError("Set SECRET_KEY before serving over HTTPS")
