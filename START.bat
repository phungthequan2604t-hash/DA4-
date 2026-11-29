
@echo off
title DO AN 4 - START WEBSITE
cd /d "%~dp0"

echo =====================================
echo       KHOI DONG WEBSITE DO AN 4
echo =====================================

echo [1/2] Dang khoi dong Backend...
start "DOAN4 - Backend" cmd /k "node node26-fix.js"

timeout /t 5 /nobreak >nul

echo [2/2] Dang khoi dong Frontend...
start "DOAN4 - Frontend" /D "%~dp0client" cmd /k "npm start"

echo =====================================
echo Website: http://localhost:3000
echo =====================================

exit
