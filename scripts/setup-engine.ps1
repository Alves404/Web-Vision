<#
.SYNOPSIS
    Automated llama.cpp Engine Setup & Downloader for Moondream Vision QA
.DESCRIPTION
    Detects the host machine's GPU and hardware capabilities (or takes a manual backend selection),
    fetches the official matching pre-built llama.cpp binaries from GitHub, extracts them into the
    engine/ directory, and verifies executable functionality.
.PARAMETER Backend
    Target acceleration backend: 'auto' (default), 'vulkan', 'cuda', or 'cpu'.
.PARAMETER Force
    Overwrites existing engine binaries even if already installed.
#>

param(
    [ValidateSet('auto', 'vulkan', 'cuda', 'cpu')]
    [string]$Backend = 'auto',

    [switch]$Force
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$EngineDir = Join-Path $ProjectRoot "engine"

Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host "  MOONDREAM VISION QA - AUTOMATED ENGINE INSTALLER" -ForegroundColor Cyan
Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host " Target Engine Directory: $EngineDir" -ForegroundColor Yellow

if (-not (Test-Path $EngineDir)) {
    New-Item -ItemType Directory -Path $EngineDir -Force | Out-Null
}

$llamaServerExe = Join-Path $EngineDir "llama-server.exe"
if ((Test-Path $llamaServerExe) -and (-not $Force)) {
    Write-Host "[OK] llama-server.exe already exists in engine/." -ForegroundColor Green
    Write-Host "     Use -Force if you wish to re-download and overwrite." -ForegroundColor DarkGray
    exit 0
}

# 1. Hardware backend detection if 'auto'
$selectedBackend = $Backend
if ($selectedBackend -eq 'auto') {
    Write-Host "[*] Detecting host GPU configuration..." -ForegroundColor Cyan
    try {
        $videoControllers = Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue
        $hasNvidia = $false
        $hasAmdOrIntel = $false

        foreach ($vc in $videoControllers) {
            $name = $vc.Name
            if ($name -match 'NVIDIA|GeForce|Quadro|RTX|GTX') {
                $hasNvidia = $true
                Write-Host "    Found NVIDIA GPU: $name" -ForegroundColor Green
            } elseif ($name -match 'AMD|Radeon|Intel|Arc|Iris|Vega') {
                $hasAmdOrIntel = $true
                Write-Host "    Found AMD/Intel GPU: $name" -ForegroundColor Green
            }
        }

        if ($hasNvidia) {
            $selectedBackend = 'cuda'
        } elseif ($hasAmdOrIntel) {
            $selectedBackend = 'vulkan'
        } else {
            $selectedBackend = 'cpu'
        }
    } catch {
        Write-Host "    [!] Could not query GPU directly, defaulting to Vulkan/CPU." -ForegroundColor Yellow
        $selectedBackend = 'vulkan'
    }
}

Write-Host "[*] Selected Acceleration Backend: $($selectedBackend.ToUpper())" -ForegroundColor Magenta

# 2. Query latest release from GitHub
Write-Host "[*] Fetching latest release information from ggml-org/llama.cpp..." -ForegroundColor Cyan
$headers = @{ "User-Agent" = "Moondream-Vision-QA-Installer/1.1" }
$releasesUrl = "https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=1"

$latestRelease = $null
try {
    $response = Invoke-RestMethod -Uri $releasesUrl -Headers $headers -TimeoutSec 15
    if ($response -and $response.Count -gt 0) {
        $latestRelease = $response[0]
    }
} catch {
    Write-Host "    [!] GitHub API query warning: $_" -ForegroundColor Yellow
}

if (-not $latestRelease -or -not $latestRelease.assets) {
    Write-Host "    Fallback: Querying specific build tag..." -ForegroundColor DarkGray
    $latestRelease = Invoke-RestMethod -Uri "https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/b12032" -Headers $headers
}

$releaseTag = $latestRelease.tag_name
Write-Host "    Target llama.cpp Build: $releaseTag" -ForegroundColor Green

# 3. Match asset by backend
$assetFilter = ""
switch ($selectedBackend) {
    'cuda' {
        # Prefer CUDA 12.4 x64
        $targetAsset = $latestRelease.assets | Where-Object { $_.name -like '*bin-win-cuda-12.4-x64.zip' } | Select-Object -First 1
        if (-not $targetAsset) {
            $targetAsset = $latestRelease.assets | Where-Object { $_.name -like '*bin-win-cuda*-x64.zip' } | Select-Object -First 1
        }
    }
    'vulkan' {
        $targetAsset = $latestRelease.assets | Where-Object { $_.name -like '*bin-win-vulkan-x64.zip' } | Select-Object -First 1
    }
    'cpu' {
        $targetAsset = $latestRelease.assets | Where-Object { $_.name -like '*bin-win-cpu-x64.zip' } | Select-Object -First 1
        if (-not $targetAsset) {
            $targetAsset = $latestRelease.assets | Where-Object { $_.name -like '*bin-win-avx2-x64.zip' } | Select-Object -First 1
        }
    }
}

if (-not $targetAsset) {
    # Fallback to Vulkan x64 as universal default
    $targetAsset = $latestRelease.assets | Where-Object { $_.name -like '*bin-win-vulkan-x64.zip' } | Select-Object -First 1
}

if (-not $targetAsset) {
    Write-Host "[ERROR] Could not find a compatible pre-built archive in release $releaseTag." -ForegroundColor Red
    Write-Host "Please visit: https://github.com/ggml-org/llama.cpp/releases and download the binary manually."
    exit 1
}

$assetName = $targetAsset.name
$downloadUrl = $targetAsset.browser_download_url
$tempZip = Join-Path ([System.IO.Path]::GetTempPath()) $assetName

Write-Host "[>] Downloading engine package ($assetName)..." -ForegroundColor Yellow
Write-Host "    Source: $downloadUrl" -ForegroundColor DarkGray
Invoke-WebRequest -Uri $downloadUrl -OutFile $tempZip -Headers $headers

Write-Host "[>] Extracting binaries to $EngineDir..." -ForegroundColor Yellow
Expand-Archive -Path $tempZip -DestinationPath $EngineDir -Force

if (Test-Path $tempZip) {
    Remove-Item -Path $tempZip -Force
}

# 4. Verify installation
if (Test-Path $llamaServerExe) {
    Write-Host ""
    Write-Host "============================================================================" -ForegroundColor Green
    Write-Host "  Engine Setup Complete! Verified llama-server.exe in engine/" -ForegroundColor Green
    Write-Host "  Backend configured: $($selectedBackend.ToUpper()) ($assetName)" -ForegroundColor Green
    Write-Host "  You can start the server with: npm run start:auto  or  scripts\start-auto.bat" -ForegroundColor Green
    Write-Host "============================================================================" -ForegroundColor Green
} else {
    Write-Host "[WARNING] Archive extracted, but llama-server.exe was not found directly in engine/." -ForegroundColor Yellow
    Write-Host "Checking for subfolders..." -ForegroundColor DarkGray
    $subExe = Get-ChildItem -Path $EngineDir -Filter "llama-server.exe" -Recurse | Select-Object -First 1
    if ($subExe) {
        Copy-Item -Path (Join-Path $subExe.DirectoryName "*") -Destination $EngineDir -Recurse -Force
        Write-Host "[OK] Moved binaries to root of engine/ successfully." -ForegroundColor Green
    } else {
        Write-Host "[ERROR] Extraction verification failed." -ForegroundColor Red
        exit 1
    }
}
