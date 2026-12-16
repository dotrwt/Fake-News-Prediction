@echo off
setlocal
cd /d "%~dp0"

if not exist "venv\Scripts\python.exe" (
    echo Virtual environment not found in "%~dp0venv".
    echo Run: python -m venv venv ^&^& venv\Scripts\pip install -r requirements.txt
    pause
    exit /b 1
)

netstat -ano | findstr /R ":5000 .*LISTENING" >nul 2>&1
if %errorlevel%==0 (
    echo TruthLens server is already running on http://127.0.0.1:5000
    start "" http://127.0.0.1:5000
    exit /b 0
)

echo Starting TruthLens server at http://127.0.0.1:5000 ...
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:5000"
"venv\Scripts\python.exe" server.py
pause
