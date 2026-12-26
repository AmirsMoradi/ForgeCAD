@echo off
setlocal
cd /d "%~dp0"
python -m venv .venv || goto fail
.venv\Scripts\python.exe -m pip install -r requirements.txt || goto fail
call native.cmd || goto fail
call npm.cmd ci --no-fund --no-audit || goto fail
node -e "require('electron')" || goto fail
node bundle.mjs || goto fail
exit /b 0
:fail
echo Setup failed. See README.md
pause
exit /b 1
