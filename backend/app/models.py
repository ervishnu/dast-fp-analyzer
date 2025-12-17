from pydantic import BaseModel, Field, validator
from typing import Optional, Dict, Any, List

class AnalysisRequest(BaseModel):
    vulnerability_name: str = Field(..., description="Name of the vulnerability")
    attack_request: str = Field(..., description="The attack request")
    server_response: str = Field(..., description="The server response")
    
    @validator('vulnerability_name', 'attack_request', 'server_response')
    def not_empty(cls, v):
        if not v or not v.strip():
            raise ValueError('Field cannot be empty')
        return v

class AnalysisResponse(BaseModel):
    success: bool
    result: Dict[str, Any]
    message: str

class ConfigRequest(BaseModel):
    lm_studio_url: str = Field(default="http://localhost:1234/v1", description="LM Studio base URL")
    model_name: str = Field(default="local-model", description="Model name to use")
    temperature: float = Field(default=0.1, ge=0.0, le=2.0, description="Temperature for generation")
    max_tokens: int = Field(default=2048, ge=100, description="Maximum tokens to generate (no upper limit)")
    timeout: int = Field(default=120, ge=10, description="Request timeout in seconds (no upper limit)")

class ConfigResponse(BaseModel):
    success: bool
    message: str
