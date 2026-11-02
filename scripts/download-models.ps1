<#
.SYNOPSIS
    Automated Model Downloader for Moondream 2 Vision Models (GGUF).
.DESCRIPTION
    Downloads the multimodal projector (mmproj-f16) and quantized text model (Q4_K / F16)
    directly into the models/ folder from official Hugging Face repositories.
#>

param(
    [ValidateSet('Q4_K_M', 'F16')]
    [string]$Precision = 'Q4_K_M'
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$ModelsDir = Join-Path $ProjectRoot "models"

if (-not (Test-Path $ModelsDir)) {
    New-Item -ItemType Directory -Path $ModelsDir -Force | Out-Null
}

Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host "  MOONDREAM 2 GGUF MODEL DOWNLOADER" -ForegroundColor Cyan
Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host " Destination: $ModelsDir" -ForegroundColor Yellow
Write-Host " Precision:   $Precision" -ForegroundColor Yellow
Write-Host ""

# 1. Download Vision Projector (moondream2-mmproj-f16.gguf)
$mmprojUrl = "https://huggingface.co/moondream/moondream2-gguf/resolve/main/moondream2-mmproj-f16.gguf"
$mmprojDest = Join-Path $ModelsDir "moondream2-mmproj-f16.gguf"

if (Test-Path $mmprojDest) {
    Write-Host "[OK] Vision projector already exists: moondream2-mmproj-f16.gguf" -ForegroundColor Green
} else {
    Write-Host "[>] Downloading Vision Projector (~868 MB)..." -ForegroundColor Yellow
    Invoke-WebRequest -Uri $mmprojUrl -OutFile $mmprojDest
    Write-Host "[OK] Vision Projector downloaded successfully." -ForegroundColor Green
}

# 2. Download Text Model
if ($Precision -eq 'Q4_K_M') {
    $textModelUrl = "https://huggingface.co/corono1/moondream2-2b-q4_k_m-gguf/resolve/main/moondream2-text-model-q4_k_m.gguf"
    $textModelDest = Join-Path $ModelsDir "moondream2-q4_k.gguf"
} else {
    $textModelUrl = "https://huggingface.co/moondream/moondream2-gguf/resolve/main/moondream2-text-model-f16.gguf"
    $textModelDest = Join-Path $ModelsDir "moondream2-text-model-f16.gguf"
}

if (Test-Path $textModelDest) {
    Write-Host "[OK] Text model already exists: $(Split-Path -Leaf $textModelDest)" -ForegroundColor Green
} else {
    Write-Host "[>] Downloading Text Model ($Precision)..." -ForegroundColor Yellow
    Invoke-WebRequest -Uri $textModelUrl -OutFile $textModelDest
    Write-Host "[OK] Text Model downloaded successfully." -ForegroundColor Green
}

Write-Host ""
Write-Host "============================================================================" -ForegroundColor Green
Write-Host "  Setup Complete! All model weights are in place." -ForegroundColor Green
Write-Host "  You can now start the server with: scripts\start-vulkan.bat (or start-cuda / start-cpu)" -ForegroundColor Green
Write-Host "============================================================================" -ForegroundColor Green
