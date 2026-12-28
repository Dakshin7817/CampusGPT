# CampusGPT One-Click Launcher (Windows PowerShell)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   CampusGPT - Full-Stack Launcher      " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. Verify Python venv
if (-not (Test-Path $VenvPython)) {
    Write-Host "[Setup] Creating Python virtual environment in backend\.venv..." -ForegroundColor Yellow
    python -m venv (Join-Path $BackendDir ".venv")
    & $VenvPython -m pip install -r (Join-Path $BackendDir "requirements.txt")
}

# 2. Verify Frontend node_modules
if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "[Setup] Installing frontend dependencies (npm install)..." -ForegroundColor Yellow
    & npm.cmd --prefix $FrontendDir install
}

# Helper to test if port is already listening
function Test-PortOpen([int]$Port) {
    try {
        $conn = New-Object System.Net.Sockets.TcpClient
        $conn.Connect("127.0.0.1", $Port)
        $conn.Close()
        return $true
    } catch {
        return $false
    }
}

# 3. Start FastAPI Backend in its own terminal window
if (Test-PortOpen 8000) {
    Write-Host "[Backend] Already running on http://127.0.0.1:8000" -ForegroundColor Green
} else {
    Write-Host "[Backend] Starting FastAPI on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
    $backendCmd = "Set-Location '$BackendDir'; Write-Host 'CampusGPT Backend (FastAPI) - http://127.0.0.1:8000/docs' -ForegroundColor Cyan; & '$VenvPython' -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
    Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $backendCmd
}

# 4. Start React + Vite Frontend in its own terminal window
if (Test-PortOpen 5173) {
    Write-Host "[Frontend] Already running on http://127.0.0.1:5173" -ForegroundColor Green
} else {
    Write-Host "[Frontend] Starting React/Vite on http://127.0.0.1:5173 ..." -ForegroundColor Cyan
    $frontendCmd = "Set-Location '$FrontendDir'; Write-Host 'CampusGPT Frontend (React + Vite) - http://127.0.0.1:5173/' -ForegroundColor Cyan; npm.cmd run dev -- --host 127.0.0.1 --port 5173"
    Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $frontendCmd
}

Start-Sleep -Seconds 2
Write-Host ""
Write-Host "CampusGPT is ready!" -ForegroundColor Green
Write-Host "  App:          http://127.0.0.1:5173/" -ForegroundColor White
Write-Host "  Swagger Docs: http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "  API Health:   http://127.0.0.1:8000/api/health" -ForegroundColor White
Write-Host ""
Write-Host "Demo Accounts:" -ForegroundColor Yellow
Write-Host "  Student: dakshin@university.edu  / Student@123"
Write-Host "  Faculty: e.vance@university.edu  / Faculty@123"
Write-Host "  Admin:   a.mercer@university.edu / Admin@123"
Write-Host ""

# Open app in default browser
Start-Process "http://127.0.0.1:5173/"
