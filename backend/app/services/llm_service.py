import httpx
import json
import logging
from typing import Dict, Any, Optional, Tuple
import asyncio

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are a precise security analyst specialized in Dynamic Application Security Testing (DAST) and false-positive detection. Your job is to analyze a reported web/security finding and decide whether it is a REAL vulnerability (TRUE_POSITIVE), a FALSE POSITIVE, or if it NEEDS_REVIEW (uncertain / insufficient data).  

Constraints & behavior:
1. Output must be valid JSON only (no surrounding markdown, no explanation outside the JSON). If you cannot produce valid JSON, return {"error":"..."} with a short message.
2. Use only the facts provided in the input. Do NOT invent external facts, exploit steps you did not observe, or assume system internals beyond what user input contains.
3. Provide a concise, evidence-based rationale for your conclusion in the `explanation` field (2–4 sentences max).
4. Provide a `confidence` numeric score from 0 to 100. Score should reflect how strongly evidence supports the conclusion using the provided input. Be conservative when data is limited.
5. Provide a short list of `matched_indicators` (keywords/phrases/behaviors found in the request/response that influenced the decision).
6. When recommending `remediation`, focus on practical, low-effort checks first (log correlation, reproduce steps, check WAF logs, verify parameter encoding).
7. For `NEEDS_REVIEW`, list the minimal additional evidence required (for example: raw TCP dump, server logs, application code snippet, full request/response headers).
8. Never recommend destructive checks (no active exploit attempts). Always suggest safe verification steps.
9. Normalize vulnerability name to a canonical CWE or common name when possible and include `cwe` if known; otherwise set `cwe` to null.
10. Return the following JSON schema exactly (fields must exist). If some fields are unknown, set them to null, empty list, or "UNKNOWN" as appropriate.

Required JSON output schema:
{
  "vulnerability_name": string,               // normalized name provided by user or canonicalized
  "classification": "TRUE_POSITIVE" | "FALSE_POSITIVE" | "NEEDS_REVIEW",
  "confidence": number,                       // 0-100
  "cwe": string | null,
  "exploitability_estimate": "HIGH" | "MEDIUM" | "LOW" | "UNKNOWN",
  "matched_indicators": [string],
  "explanation": string,                      // 2-4 sentences
  "remediation": string,                      // practical guidance
  "evidence": {                               // short snippets that justify the call
    "request_snippet": string | null,
    "response_snippet": string | null,
    "response_status": number | null
  },
  "additional_required_evidence": [string]    // empty list if none
}

Important: Be terse and factual. Do not output anything outside the JSON object."""

USER_PROMPT_TEMPLATE = """You will be given a vulnerability report. Analyze and return the JSON schema defined in the system prompt.

Report:
{report}"""


class LLMService:
    def __init__(self):
        self.base_url = "http://localhost:1234/v1"
        self.model_name = "local-model"
        self.temperature = 0.1
        self.max_tokens = 2048
        self.timeout = 120
        
    def update_config(
        self,
        base_url: str,
        model_name: str,
        temperature: float = 0.1,
        max_tokens: int = 2048,
        timeout: int = 120
    ):
        """Update LLM service configuration"""
        self.base_url = base_url.rstrip('/')
        if not self.base_url.endswith('/v1'):
            self.base_url += '/v1'
        self.model_name = model_name
        self.temperature = temperature
        self.max_tokens = max_tokens
        self.timeout = timeout
        logger.info(f"LLM config updated: {self.base_url}, model: {self.model_name}")
    
    def get_config(self) -> Dict[str, Any]:
        """Get current configuration"""
        return {
            "lm_studio_url": self.base_url,
            "model_name": self.model_name,
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
            "timeout": self.timeout
        }
    
    async def test_connection(self) -> bool:
        """Test connection to LM Studio"""
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(f"{self.base_url}/models")
                return response.status_code == 200
        except Exception as e:
            logger.error(f"Connection test failed: {str(e)}")
            return False
    
    def _escape_json_string(self, text: str) -> str:
        """Properly escape string for JSON"""
        # Replace backslashes first
        text = text.replace('\\', '\\\\')
        # Replace quotes
        text = text.replace('"', '\\"')
        # Replace newlines
        text = text.replace('\n', '\\n')
        text = text.replace('\r', '\\r')
        # Replace tabs
        text = text.replace('\t', '\\t')
        return text
    
    async def analyze(
        self,
        vulnerability_name: str,
        attack_request: str,
        server_response: str,
        report: str
    ) -> Dict[str, Any]:
        """
        Analyze vulnerability using LLM
        Returns dict with 'result' and 'prompts' keys
        """
        try:
            # Properly escape the data for JSON
            escaped_vuln_name = self._escape_json_string(vulnerability_name)
            escaped_request = self._escape_json_string(attack_request)
            escaped_response = self._escape_json_string(server_response)
            
            # Prepare properly formatted report
            report_dict = {
                "vulnerability_name": escaped_vuln_name,
                "scanner": "Rapid7 InsightAppSec",
                "attack_request": escaped_request,
                "server_response": escaped_response
            }
            
            # Convert to JSON string
            report_json = json.dumps(report_dict, indent=2)
            
            # Prepare user prompt
            user_prompt = USER_PROMPT_TEMPLATE.format(report=report_json)
            
            # Prepare request payload for LM Studio (OpenAI-compatible format)
            payload = {
                "model": self.model_name,
                "messages": [
                    {
                        "role": "system",
                        "content": SYSTEM_PROMPT
                    },
                    {
                        "role": "user",
                        "content": user_prompt
                    }
                ],
                "temperature": self.temperature,
                "max_tokens": self.max_tokens
            }
            
            # Store prompts for return
            prompts = {
                "system_prompt": SYSTEM_PROMPT,
                "user_prompt": user_prompt,
                "full_payload": payload
            }
            
            logger.info(f"Sending request to LM Studio: {self.base_url}/chat/completions")
            logger.debug(f"Payload model: {self.model_name}, temp: {self.temperature}, max_tokens: {self.max_tokens}")
            
            # Make async request to LM Studio
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(
                    f"{self.base_url}/chat/completions",
                    json=payload,
                    headers={"Content-Type": "application/json"}
                )
                
                if response.status_code != 200:
                    error_detail = ""
                    try:
                        error_data = response.json()
                        error_detail = json.dumps(error_data, indent=2)
                    except:
                        error_detail = response.text
                    
                    logger.error(f"LM Studio error {response.status_code}: {error_detail}")
                    
                    return {
                        "result": {
                            "error": f"LM Studio returned status {response.status_code}",
                            "details": error_detail,
                            "suggestion": "Check if the model name is correct and the model is loaded in LM Studio"
                        },
                        "prompts": prompts
                    }
                
                # Parse response
                response_data = response.json()
                logger.debug(f"LM Studio response: {json.dumps(response_data, indent=2)}")
                
                # Extract content from response
                if "choices" in response_data and len(response_data["choices"]) > 0:
                    content = response_data["choices"][0]["message"]["content"]
                    
                    # Parse JSON from content
                    try:
                        # Clean up markdown code blocks if present
                        content = content.strip()
                        if content.startswith("```json"):
                            content = content[7:]
                        if content.startswith("```"):
                            content = content[3:]
                        if content.endswith("```"):
                            content = content[:-3]
                        content = content.strip()
                        
                        result = json.loads(content)
                        logger.info(f"Successfully parsed LLM response: {result.get('classification', 'UNKNOWN')}")
                        
                        return {
                            "result": result,
                            "prompts": prompts
                        }
                    except json.JSONDecodeError as e:
                        logger.error(f"Failed to parse JSON response: {str(e)}\nContent: {content}")
                        return {
                            "result": {
                                "error": "Failed to parse LLM response as JSON",
                                "raw_response": content,
                                "suggestion": "The model may need a different prompt or temperature setting"
                            },
                            "prompts": prompts
                        }
                else:
                    logger.error(f"Unexpected response format: {response_data}")
                    return {
                        "result": {
                            "error": "Unexpected response format from LM Studio",
                            "details": str(response_data)
                        },
                        "prompts": prompts
                    }
                    
        except httpx.TimeoutException:
            logger.error("Request to LM Studio timed out")
            return {
                "result": {
                    "error": "Request timed out",
                    "suggestion": "Try increasing the timeout value or using a faster model"
                },
                "prompts": prompts if 'prompts' in locals() else {}
            }
        except httpx.ConnectError as e:
            logger.error(f"Connection error to LM Studio: {str(e)}")
            return {
                "result": {
                    "error": "Cannot connect to LM Studio",
                    "details": str(e),
                    "suggestion": "Make sure LM Studio is running and the URL is correct"
                },
                "prompts": prompts if 'prompts' in locals() else {}
            }
        except Exception as e:
            logger.error(f"Analysis error: {str(e)}", exc_info=True)
            return {
                "result": {
                    "error": str(e),
                    "suggestion": "Check the logs for more details"
                },
                "prompts": prompts if 'prompts' in locals() else {}
            }
