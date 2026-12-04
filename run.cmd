@echo off
setlocal
if not exist "%SystemRoot%\System32\wsl.exe" (
  echo WSL is required.
  pause
  exit /b 1
)
if not defined BROWSER_ACTIONS_WSL_DISTRO set "BROWSER_ACTIONS_WSL_DISTRO=Ubuntu-24.04"
echo Starting WSL: %BROWSER_ACTIONS_WSL_DISTRO%
wsl.exe -d %BROWSER_ACTIONS_WSL_DISTRO% --cd "%~dp0." -- bash scripts/run.sh %*
set "RUN_EXIT=%ERRORLEVEL%"
echo.
if "%RUN_EXIT%"=="0" (echo Run completed in WSL.) else (echo Run failed. Check the output above.)
pause
exit /b %RUN_EXIT%
