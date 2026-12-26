@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  call Setup.cmd || exit /b 1
)
".venv\Scripts\python.exe" launch.py
if errorlevel 1 pause
