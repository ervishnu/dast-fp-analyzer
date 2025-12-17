from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    # App settings
    APP_NAME: str = "DAST FP Analyzer"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    
    # LM Studio defaults
    DEFAULT_LM_STUDIO_URL: str = "http://localhost:1234/v1"
    DEFAULT_MODEL_NAME: str = "local-model"
    DEFAULT_TEMPERATURE: float = 0.1
    DEFAULT_MAX_TOKENS: int = 2048
    DEFAULT_TIMEOUT: int = 120
    
    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
