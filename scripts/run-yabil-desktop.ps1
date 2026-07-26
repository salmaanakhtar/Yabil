[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

function Invoke-CheckedCommand {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Description,
    [Parameter(Mandatory = $true)]
    [string]$Command,
    [string[]]$Arguments = @()
  )

  Write-Host "Yabil: $Description"
  & $Command @Arguments

  if ($LASTEXITCODE -ne 0) {
    throw "$Description failed with exit code $LASTEXITCODE."
  }
}

$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $repositoryRoot
$env:NODE_OPTIONS = "--use-system-ca"

$workingTree = & git status --porcelain
if ($LASTEXITCODE -ne 0) {
  throw "Unable to inspect the Yabil working tree."
}

if ($workingTree) {
  throw "Yabil has local changes, so the launcher will not overwrite them. Commit or stash the changes, then open Yabil again."
}

Invoke-CheckedCommand -Description "checking for updates" -Command "git" -Arguments @("fetch", "origin", "main")
Invoke-CheckedCommand -Description "switching to main" -Command "git" -Arguments @("switch", "main")
Invoke-CheckedCommand -Description "updating main" -Command "git" -Arguments @("pull", "--ff-only", "origin", "main")
Invoke-CheckedCommand -Description "restoring dependencies" -Command "corepack" -Arguments @("pnpm", "install", "--frozen-lockfile")

# Vite embeds this value into the renderer so the desktop app uses the shared production API.
$env:VITE_API_BASE_URL = "https://yabil-api.vercel.app/api/v1"
Invoke-CheckedCommand -Description "building the latest desktop app" -Command "corepack" -Arguments @("pnpm", "build")

$electronExecutable = Join-Path $repositoryRoot "apps\desktop\node_modules\electron\dist\electron.exe"
$electronMain = Join-Path $repositoryRoot "apps\desktop\dist-electron\main.js"

if (!(Test-Path -LiteralPath $electronExecutable) -or !(Test-Path -LiteralPath $electronMain)) {
  throw "The Electron build output is missing after a successful build."
}

Write-Host "Yabil: opening desktop app"
# Electron rejects Node runtime flags passed through NODE_OPTIONS. The flag above is
# only needed while Git/Corepack fetch and build the project.
Remove-Item Env:NODE_OPTIONS -ErrorAction SilentlyContinue
Start-Process -FilePath $electronExecutable -ArgumentList @($electronMain) -WorkingDirectory (Join-Path $repositoryRoot "apps\desktop")
