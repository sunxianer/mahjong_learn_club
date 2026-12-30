@echo off
setlocal
cd /d "%~dp0app"

rem 1) 优先用系统 PATH 里的 node；2) 再找常见安装位置；3) 最后找 WorkBuddy 自带的 node
set "NODE_DIR="
where node >nul 2>&1 && set "NODE_DIR=PATH"
if not defined NODE_DIR if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_DIR=%ProgramFiles%\nodejs"
if not defined NODE_DIR if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE_DIR=%LOCALAPPDATA%\Programs\nodejs"
if not defined NODE_DIR (
  for /d %%d in ("%USERPROFILE%\.workbuddy\binaries\node\versions\*") do (
    if exist "%%~fd\node.exe" set "NODE_DIR=%%~fd"
  )
)
if not defined NODE_DIR (
  echo [start] 找不到 node.exe：请先安装 Node.js 20+，或从 WorkBuddy 里启动。
  pause
  exit /b 1
)
if not "%NODE_DIR%"=="PATH" set "PATH=%NODE_DIR%;%PATH%"
echo [start] node 位置：%NODE_DIR%

if not exist "node_modules" (
  echo [start] 首次运行，先安装依赖...
  call npm install
)

echo [start] 启动开发服务器：http://localhost:5173
echo [start] 关闭：运行 stop-dev.bat，或直接关掉弹出的黑窗口。
start "majsoul-dev" cmd /k "npm run dev -- --port 5173 --strictPort"
endlocal
