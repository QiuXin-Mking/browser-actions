@echo off
setlocal
if not exist "C:\Program Files\Git\bin\bash.exe" (
  echo Git for Windows is required.
  pause
  exit /b 1
)
pushd "%~dp0" || exit /b 1
"C:\Program Files\Git\bin\bash.exe" scripts/run.sh %*
set "RUN_EXIT=%ERRORLEVEL%"
popd
echo.
if "%RUN_EXIT%"=="0" (echo Run completed.) else (echo Run failed. Check the output above.)
pause
exit /b %RUN_EXIT%
