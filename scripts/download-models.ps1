<#
.SYNOPSIS
    Web-Vision v2.0 — Pinned Official Moondream 2 Q4_K Downloader (Windows)
.DESCRIPTION
    Downloads the official pinned Moondream 2 Q4_K text model (~877 MB),
    multimodal projector (~868 MB), and verifies templates/moondream.jinja
    using the cross-platform Node.js Hardware Safety downloader.
#>

param(
    [switch]$Force,
    [switch]$ForceDownload
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$NodeArgs = @((Join-Path $ScriptDir "download-models.js"))
if ($Force) { $NodeArgs += "--force" }
if ($ForceDownload) { $NodeArgs += "--force-download" }

& node @NodeArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
