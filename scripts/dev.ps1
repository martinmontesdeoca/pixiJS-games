$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$taskLocalNode = Join-Path $taskRoot '.runtime/node/node_modules/node/bin/node.exe'
$taskNode = if (Test-Path -LiteralPath $taskLocalNode) { $taskLocalNode } else { (Get-Command node -ErrorAction Stop).Source }
$taskVersion = & $taskNode -p 'process.versions.node.split(".")[0]'
if ([int]$taskVersion -ne 24) { throw 'Este proyecto requiere Node 24 LTS. Instálalo y ejecuta npm install antes de iniciar.' }
$env:Path = (Split-Path -Parent $taskNode) + ';' + $env:Path
Push-Location -LiteralPath $taskRoot
try { & $taskNode --import tsx scripts/dev.ts; exit $LASTEXITCODE }
finally { Pop-Location }
