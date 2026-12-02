@echo off
chcp 65001 >nul
cd /d "%~dp0"
title TEEN PLAN - local dev server
echo.
echo   Starting TEEN PLAN...
echo   Open http://localhost:3000 in your browser.
echo   Close this window (or press Ctrl+C) to stop the server.
echo.
call npm run dev
echo.
echo   Server stopped. Press any key to close.
pause >nul
