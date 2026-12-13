# Reads configuration
from pydantic_settings import BaseSettings,SettingsConfigDict
from pathlib import Path

class Settings(BaseSettings):
    #project details
    PROJECT_NAME:str
    VERSION:str
    DEBUG:bool
    
    # API
    API_V1_PREFIX: str

     # Database
    DATABASE_URL: str  

    #jwt 
    jwt_secret_key: str
    jwt_algorithm:str
    access_token_expire_minutes:int  

    # Log directory
    LOG_DIR: str
    
    #AWS S3 config
    AWS_REGION:str
    AWS_S3_BUCKET:str
    
    # File upload validation
    MAX_ATTACHMENT_FILES: int
    MAX_ATTACHMENT_SIZE_MB:int 
    
    

    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=False,
        extra="ignore" # ignores any other values from .env file comparing with the Settings class.

    )

# creating object of Settings to get the values from the .env file.
# This object is used in other classes so that no new object is created for the same in other classes.     
settings = Settings()
