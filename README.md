# 🛡️ DAST False Positive Analyzer

An AI-powered application for analyzing DAST vulnerabilities and detecting false positives using Large Language Models via LM Studio.

## 🎯 What It Does

Analyzes security vulnerability reports and classifies them as:
- ✅ **TRUE_POSITIVE** - Real vulnerability
- ❌ **FALSE_POSITIVE** - Not a security issue  
- ⚠️ **NEEDS_REVIEW** - Needs investigation

## ✨ Features

- 🤖 AI-powered vulnerability analysis
- 📊 Confidence scoring and CWE mapping
- 🎨 Modern web UI with tabbed interface
- 📝 View prompts sent to LLM
- 🐳 Docker-ready deployment
- 🔌 Local LM Studio integration

## 📋 Prerequisites

- Docker & Docker Compose
- LM Studio with a loaded model (Mistral 7B, LLaMA 2, etc.)
- 16GB RAM minimum

## 🚀 Quick Start

Clone the repository
   git clone <repository-url>
   cd dast-fp-analyzer
Start LM Studio

Launch LM Studio
Load a model (e.g., Mistral 7B Instruct)
Start the local server (port 1234)

# Run the application

docker compose up --build

# Access the app

Frontend: http://localhost:6767
Backend API: http://localhost:7878

## 📖 Usage
1. Configure LM Studio (Configuration Tab)
Click "Fetch Available Models"
Select your model
Click "Test Connection"
Click "Save Configuration"
2. Analyze Vulnerability (Analysis Tab)
Enter vulnerability name (e.g., "SQL Injection")
Paste attack request
Paste server response
Click "Analyze Vulnerability"
3. Review Results
View classification and confidence score
Read explanation and remediation guidance
Check matched indicators and evidence
Click "Show Prompts" to see what was sent to LLM

## 🔧 Configuration
Default ports:

Frontend: 6767
Backend: 7878
LM Studio: 1234
Configurable via UI:

LM Studio URL
Model name
Temperature (0.0-2.0)
Max tokens (100+)
Timeout (10+ seconds)

## 🔌 API Endpoints

# Health check
GET http://localhost:7878/health

# Get config
GET http://localhost:7878/api/config

# Analyze vulnerability
POST http://localhost:7878/api/analyze
{
  "vulnerability_name": "SQL Injection",
  "attack_request": "GET /api?id=1' OR '1'='1",
  "server_response": "HTTP/1.1 400 Bad Request"
}
Full API docs: http://localhost:7878/docs

## 🐛 Troubleshooting
Can't connect to LM Studio:

# Test LM Studio
curl http://localhost:1234/v1/models

# If in Docker, use:
http://host.docker.internal:1234/v1
Port already in use:

# Check what's using the port
lsof -i :6767
lsof -i :7878

# Kill the process
kill -9 <PID>
Analysis fails with 400 error:

Click "Fetch Available Models" in UI
Use the exact model ID shown
Make sure model is loaded in LM Studio
View logs:

docker-compose logs -f
docker-compose logs -f backend

## 🏗️ Architecture

Browser (6767) → Nginx → FastAPI (7878) → LM Studio (1234)

Tech Stack:

Backend: Python 3.11, FastAPI, httpx
Frontend: HTML/CSS/JS, Nginx
Infrastructure: Docker, LM Studio

## 📁 Project Structure

dast-fp-analyzer/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── models.py
│   │   └── services/
│   │       └── llm_service.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── static/
│   │   ├── css/style.css
│   │   └── js/app.js
│   ├── templates/index.html
│   └── Dockerfile
├── docker-compose.yml
└── README.md

## 💡 Example

# Input:
Vulnerability: SQL Injection
Request: GET /search?q='; DROP TABLE users--
Response: 400 Bad Request - Invalid input

# Output:
Classification: FALSE_POSITIVE
Confidence: 90%
Reason: Input validation properly rejects malicious input

## 🛠️ Development
Run without Docker:

# Backend
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 7878

# Frontend
cd frontend
python -m http.server 6767

## 📄 License
MIT License

## 🤝 Contributing
Fork the repository
Create feature branch
Make changes
Submit pull request

## 💬 Support
Report issues on GitHub
Check existing issues for solutions
View API docs at /docs endpoint
