@echo off
cd /d "%~dp0"
python -B lab_overlay.py %*
if errorlevel 1 pause
