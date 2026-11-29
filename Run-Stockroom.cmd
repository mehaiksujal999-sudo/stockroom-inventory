@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto install
where py >nul 2>nul
if errorlevel 1 goto usepython
py -3 -m venv ".venv"
if errorlevel 1 goto failed
goto install
:usepython
python -m venv ".venv"
if errorlevel 1 goto failed
:install
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto failed
".venv\Scripts\python.exe" start.py %*
if errorlevel 1 goto failed
exit /b 0
:failed
echo.
echo Stockroom could not start. Check the message above.
echo Install Python 3.11 or newer and keep this file beside requirements.txt.
pause
exit /b 1
