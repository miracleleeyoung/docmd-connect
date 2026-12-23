@echo off
setlocal DisableDelayedExpansion
set "LOCAL_NODE=%LOCALAPPDATA%\Programs\DocMD-Connect\1.1.0\node\node.exe"
if exist "%LOCAL_NODE%" (
  "%LOCAL_NODE%" "%~dp0docmd.mjs" %*
) else (
  node.exe "%~dp0docmd.mjs" %*
)
exit /b %ERRORLEVEL%
