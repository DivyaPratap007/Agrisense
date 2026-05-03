@echo off
cd /d "%~dp0"
set DATABASE_URL=sqlite:///./agrisense_dev.db
.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000 > backend-dev.log 2>&1
