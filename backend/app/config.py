"""Central pydantic-settings loader for root .env and database URL construction."""

from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL

REPO_ROOT: Path = Path(__file__).resolve().parents[2]
ENV_FILE: Path = REPO_ROOT / ".env"


class Settings(BaseSettings):
    database_hostname: str
    database_port: int
    database_username: str
    database_password: str
    database_name: str

    secret_key: str
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 480

    yolo_weights_path: str = "ml/weights/yolo26n.pt"
    clips_dir: str = "ml/clips"
    snapshots_dir: str = "ml/snapshots"
    timing_config_path: str = "ml/config/timing_config.json"
    zones_config_path: str = "ml/config/zones.json"

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def database_url(self) -> str:
        """Build URL-encoded async PostgreSQL connection string for psycopg v3."""
        return URL.create(
            drivername="postgresql+psycopg",
            username=self.database_username,
            password=self.database_password,
            host=self.database_hostname,
            port=self.database_port,
            database=self.database_name,
        ).render_as_string(hide_password=False)

    def resolve_repo_path(self, configured_path: str) -> Path:
        """Resolve a configured relative path against the repository root."""
        path = Path(configured_path)
        return path if path.is_absolute() else REPO_ROOT / path


settings = Settings()
