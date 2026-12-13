<#
.SYNOPSIS
    Web-Vision v2.0 — Automated llama.cpp Engine Setup (Windows)
.DESCRIPTION
    Delegates to scripts/setup-engine.js to detect host GPU/CPU and download
    the matching official pre-built llama.cpp archive into engine/.
#>

param(
    [ValidateSet('auto', 'vulkan', 'cuda', 'cpu')]
    [string]$Backend = 'auto',
    [switch]$Force
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$NodeArgs = @((Join-Path $ScriptDir "setup-engine.js"), "--backend", $Backend)
if ($Force) { $NodeArgs += "--force" }

& node @NodeArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
