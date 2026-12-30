@echo off
cd /d "%~dp0backend"
if not exist .venv\Scripts\python.exe python -m venv .venv
.venv\Scripts\python.exe -c "import fastapi, uvicorn, sqlalchemy" 2>nul || .venv\Scripts\python.exe -m pip install -r requirements.txt
start "" cmd /c "timeout /t 5 >nul & start http://127.0.0.1:8000"
.venv\Scripts\python.exe -m uvicorn app.main:app
pause
