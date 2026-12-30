@echo off
setlocal enabledelayedexpansion
set FOUND=0
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173" ^| findstr "LISTENING"') do (
  echo [stop] 结束占用 5173 的进程 PID %%a
  taskkill /F /PID %%a >nul 2>&1
  set FOUND=1
)
taskkill /F /FI "WINDOWTITLE eq majsoul-dev*" >nul 2>&1
if "!FOUND!"=="0" echo [stop] 5173 端口当前没有服务在跑。
echo [stop] 完成。
endlocal
