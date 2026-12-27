@echo off
chcp 65001 >nul
cd /d "%~dp0"

netstat -ano | findstr ":5179 " | findstr "LISTENING" >nul 2>&1
if %errorlevel%==0 (
  echo [千海大逃亡] 偵測到 http://localhost:5179 已在運行，直接開啟瀏覽器...
  start "" "http://localhost:5179"
  exit /b 0
)

if not exist "node_modules" (
  echo [千海大逃亡] 首次啟動，正在安裝依賴...
  call npm install
)

echo [千海大逃亡] 正在啟動本地伺服器 (port 5179)...
start "Chinhai Seafood Dodge Server" cmd /k "npm run dev"
timeout /t 2 /nobreak >nul
start "" "http://localhost:5179"
exit /b 0
