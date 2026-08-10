@echo off
setlocal
cd /d "%~dp0"
set PORT=3000

echo Opening browser in 2s (server starting in foreground)...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:%PORT%/chaptermarker.html"

echo Server running on http://localhost:%PORT% — press Ctrl+C to stop
node server.js
endlocal
