"""
Configuration settings loaded from environment variables.
Copy .env.example to .env and fill in your actual credentials.
"""
from pydantic_settings import BaseSettings
from pydantic import Field
import os


class Settings(BaseSettings):
    # Wazuh API connection
    wazuh_url: str = Field(default="https://192.168.0.104", env="WAZUH_URL")
    wazuh_username: str = Field(default="admin", env="WAZUH_USERNAME")
    wazuh_password: str = Field(default="", env="WAZUH_PASSWORD")

    # SSL verification — set to false ONLY for self-signed certs in dev
    wazuh_verify_ssl: bool = Field(default=False, env="WAZUH_VERIFY_SSL")

    # Wazuh Indexer (OpenSearch) connection
    indexer_url: str = Field(default="https://192.168.56.10:9200", env="INDEXER_URL")
    indexer_username: str = Field(default="admin", env="INDEXER_USERNAME")
    indexer_password: str = Field(default="", env="INDEXER_PASSWORD")
    indexer_verify_ssl: bool = Field(default=False, env="INDEXER_VERIFY_SSL")

    # Token cache TTL (Wazuh tokens last 900s, we refresh at 800s to be safe)
    token_ttl: int = Field(default=800, env="TOKEN_TTL")

    # Backend server
    backend_host: str = Field(default="0.0.0.0", env="BACKEND_HOST")
    backend_port: int = Field(default=8000, env="BACKEND_PORT")

    class Config:
        env_file = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
        env_file_encoding = "utf-8"


settings = Settings()
