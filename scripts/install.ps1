<#
.SYNOPSIS
    Web-Vision v2.0 — 1-Line Copy-Paste Bootstrapper (Windows PowerShell)
.DESCRIPTION
    Clones or updates Alves404/Web-Vision and launches the interactive agy-style
    Hybrid & Hardware Setup Panel.
    Quick Install:
      irm https://raw.githubusercontent.com/Alves404/Web-Vision/master/scripts/install.ps1 | iex
#>

$ErrorActionPreference = "Stop"

$RepoUrl = if ($env:WEB_VISION_REPO_URL) { $env:WEB_VISION_REPO_URL } else { "https://github.com/Alves404/Web-Vision.git" }
$InstallDir = if ($env:WEB_VISION_DIR) { $env:WEB_VISION_DIR } else { Join-Path $HOME "Web-Vision" }

Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host "  WEB-VISION v2.0 — QUICK INSTALLER (WINDOWS)" -ForegroundColor Cyan
Write-Host "============================================================================" -ForegroundColor Cyan

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Git is not installed or not in PATH. Install from https://git-scm.com" -ForegroundColor Red
    exit 1
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Node.js (v18+) is not installed. Install from https://nodejs.org" -ForegroundColor Red
    exit 1
}

$NodeMajor = [int](node -p "process.versions.node.split('.')[0]")
if ($NodeMajor -lt 18) {
    Write-Host "[ERROR] Detected Node.js $(node -v). Web-Vision requires Node.js v18 or newer." -ForegroundColor Red
    exit 1
}

if (Test-Path (Join-Path $InstallDir ".git")) {
    Write-Host "[*] Existing Web-Vision repository found at $InstallDir. Pulling latest changes..." -ForegroundColor Yellow
    git -C $InstallDir pull --ff-only
} else {
    Write-Host "[>] Cloning Web-Vision into $InstallDir..." -ForegroundColor Yellow
    git clone $RepoUrl $InstallDir
}

Set-Location $InstallDir

if ($env:WEB_VISION_AUTO -eq "1") {
    npm run setup:all
    npm run doctor
} else {
    node "$InstallDir\bin\web-vision.js" --setup
}

Write-Host ""
Write-Host "============================================================================" -ForegroundColor Green
Write-Host "  Web-Vision is installed at: $InstallDir" -ForegroundColor Green
Write-Host "  Open the interactive control panel anytime with:" -ForegroundColor Green
Write-Host "    cd `"$InstallDir`"; npm start" -ForegroundColor Green
Write-Host "============================================================================" -ForegroundColor Green
