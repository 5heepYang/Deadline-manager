# 一键启动：安装依赖 -> 构建前端 -> 启动服务 -> 打开浏览器
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$web = Join-Path $root "apps\web"
$api = Join-Path $root "services\api"
$py = Join-Path $api ".venv\Scripts\python.exe"

if (!(Test-Path $py)) {
    Write-Host "首次运行：创建 Python 虚拟环境..." -ForegroundColor Cyan
    python -m venv (Join-Path $api ".venv")
    & $py -m pip install --upgrade pip
    & $py -m pip install -r (Join-Path $api "requirements.txt")
}

if (!(Test-Path (Join-Path $web "node_modules"))) {
    Write-Host "首次运行：安装前端依赖..." -ForegroundColor Cyan
    Push-Location $web
    npm install
    Pop-Location
}

Write-Host "构建前端..." -ForegroundColor Cyan
Push-Location $web
npm run build | Out-Null
Pop-Location

Write-Host ""
Write-Host "Deadline 已启动：http://127.0.0.1:8000" -ForegroundColor Green
Write-Host "按 Ctrl+C 停止服务" -ForegroundColor DarkGray
Write-Host ""
Start-Process "http://127.0.0.1:8000"
Set-Location $api
& $py -m uvicorn app.main:app --host 127.0.0.1 --port 8000