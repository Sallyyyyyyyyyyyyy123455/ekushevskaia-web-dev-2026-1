@echo off
cd /d "%~dp0"
where py >nul 2>&1
if not errorlevel 1 (
    py -3 demo_server.py
) else (
    python demo_server.py
)
pause
