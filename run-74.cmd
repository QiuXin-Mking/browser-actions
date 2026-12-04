@echo off
call "%~dp0run.cmd" --set high-frequency-74 %*
exit /b %ERRORLEVEL%
