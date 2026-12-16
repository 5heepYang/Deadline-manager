# 开发模式：后端热重载（后台窗口）+ 前端 Vite（当前窗口）
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$web = Join-Path $root "apps\web"
$api = Join-Path $root "services\api"
$py = Join-Path $api ".venv\Scripts\python.exe"

if (!(Test-Path $py)) {
    Write-Host "请先运行 .\start.ps1 完成初始化" -ForegroundColor Yellow
    exit 1
}

Start-Process -WindowStyle Hidden powershell -ArgumentList @(
    "-NoProfile", "-Command",
    "cd '$api'; & '$py' -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
)

Write-Host "后端：http://127.0.0.1:8000   前端：http://127.0.0.1:5173" -ForegroundColor Green
Set-Location $web
npm run dev