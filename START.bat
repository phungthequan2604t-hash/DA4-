@echo off
setlocal
cd /d "%~dp0"
title TutorBooking - Startup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0START-DOAN4.ps1"
if errorlevel 1 (
 echo Startup failed. Read the error above.
 pause
 exit /b 1
)
pause
