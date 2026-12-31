@echo off
setlocal
cd /d "%~dp0"
echo Starting AI Face Attendance Hub at http://localhost:8080
start http://localhost:8080
python -m http.server 8080
