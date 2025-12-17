from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
import logging
import httpx
from .services.llm_service import LLMService
from .models import AnalysisRequest, AnalysisResponse, ConfigRequest, ConfigResponse

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="DAST False Positive Analyzer",
    description="Agentic AI workflow for analyzing DAST false positives using LLM",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global LLM service instance
llm_service = LLMService()

@app.get("/")
async def root():
    return {
        "message": "DAST False Positive Analyzer API",
        "status": "running",
        "version": "1.0.0"
    }

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy"}

@app.post("/api/config", response_model=ConfigResponse)
async def update_config(config: ConfigRequest):
    """Update LM Studio configuration"""
    try:
        llm_service.update_config(
            base_url=config.lm_studio_url,
            model_name=config.model_name,
            temperature=config.temperature,
            max_tokens=config.max_tokens,
            timeout=config.timeout
        )
        logger.info(f"Configuration updated: {config.lm_studio_url}, model: {config.model_name}")
        return ConfigResponse(
            success=True,
            message="Configuration updated successfully"
        )
    except Exception as e:
        logger.error(f"Configuration update failed: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/config", response_model=Dict[str, Any])
async def get_config():
    """Get current configuration"""
    return llm_service.get_config()

@app.post("/api/analyze")
async def analyze_vulnerability(request: AnalysisRequest):
    """
    Analyze vulnerability for false positive detection
    """
    try:
        logger.info(f"Analyzing vulnerability: {request.vulnerability_name}")
        logger.debug(f"Request length: {len(request.attack_request)}, Response length: {len(request.server_response)}")
        
        # Call LLM service - returns both result and prompts
        response_data = await llm_service.analyze(
            vulnerability_name=request.vulnerability_name,
            attack_request=request.attack_request,
            server_response=request.server_response,
            report=""  # Not used anymore, kept for compatibility
        )
        
        result = response_data.get("result", {})
        prompts = response_data.get("prompts", {})
        
        # Check if there's an error in the result
        if "error" in result:
            logger.error(f"Analysis returned error: {result.get('error')}")
            return {
                "success": False,
                "result": result,
                "prompts": prompts,
                "message": f"Analysis failed: {result.get('error')}"
            }
        
        logger.info(f"Analysis completed successfully: {result.get('classification', 'UNKNOWN')}")
        
        return {
            "success": True,
            "result": result,
            "prompts": prompts,
            "message": "Analysis completed successfully"
        }
        
    except Exception as e:
        logger.error(f"Analysis failed with exception: {str(e)}", exc_info=True)
        return {
            "success": False,
            "result": {"error": str(e)},
            "prompts": {},
            "message": f"Analysis failed: {str(e)}"
        }

@app.post("/api/test-connection")
async def test_connection():
    """Test LM Studio connection"""
    try:
        is_connected = await llm_service.test_connection()
        if is_connected:
            return {
                "success": True,
                "message": "Successfully connected to LM Studio"
            }
        else:
            return {
                "success": False,
                "message": "Failed to connect to LM Studio. Please check if LM Studio is running and the URL is correct."
            }
    except Exception as e:
        logger.error(f"Connection test failed: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/models")
async def list_models():
    """List available models from LM Studio"""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            config = llm_service.get_config()
            response = await client.get(f"{config['lm_studio_url']}/models")
            if response.status_code == 200:
                return response.json()
            else:
                return {
                    "error": f"Failed to fetch models: {response.status_code}",
                    "detail": response.text
                }
    except Exception as e:
        logger.error(f"Failed to list models: {str(e)}")
        return {"error": str(e)}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=7878)
