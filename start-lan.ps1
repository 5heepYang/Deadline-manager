# 局域网模式：让同一 Wi-Fi 下的 iPhone 访问
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$web = Join-Path $root "apps\web"
$api = Join-Path $root "services\api"
$py = Join-Path $api ".venv\Scripts\python.exe"

if (!(Test-Path $py)) {
    Write-Host "首次运行：请先执行 .\start.ps1 完成依赖安装" -ForegroundColor Yellow
    exit 1
}

if (!(Test-Path (Join-Path $web "dist\index.html"))) {
    Write-Host "构建前端..." -ForegroundColor Cyan
    Push-Location $web
    npm run build | Out-Null
    Pop-Location
}

if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) {
    Write-Host "端口 8000 已被占用，请先关闭正在运行的 Deadline 服务（或另一个终端里的 uvicorn）。" -ForegroundColor Yellow
    exit 1
}

$ip = (Get-NetIPAddress -AddressFamily IPv4 -AddressState Preferred |
    Where-Object {
        $_.IPAddress -notlike "127.*" -and
        $_.IPAddress -notlike "169.254.*" -and
        $_.InterfaceAlias -notmatch "vEthernet|WSL|Loopback|Tailscale|docker"
    } |
    Sort-Object InterfaceAlias |
    Select-Object -First 1).IPAddress

if (!$ip) {
    Write-Host "没有检测到局域网 IP，将只监听本机。" -ForegroundColor Yellow
    $ip = "127.0.0.1"
}

$url = "http://${ip}:8000"
$qr = "$url/api/qr.png?url=$([uri]::EscapeDataString($url))"

$server = Start-Process -WindowStyle Hidden -FilePath $py `
    -ArgumentList @("-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000") `
    -WorkingDirectory $api -PassThru
Start-Sleep -Seconds 3
Start-Process $qr

Write-Host ""
Write-Host "  iPhone（连接同一个 Wi-Fi）打开：" -NoNewline
Write-Host $url -ForegroundColor Green
Write-Host "  或用相机扫描已弹出的二维码" -ForegroundColor Green
Write-Host ""
Write-Host "  首次运行若出现 Windows 防火墙提示，请勾选「专用网络」并允许访问。" -ForegroundColor Yellow
Write-Host "  在 iPhone 上打开后，用 Safari 分享菜单选择「添加到主屏幕」。" -ForegroundColor Yellow
Write-Host ""
Read-Host "按回车键停止服务"
Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue