$ErrorActionPreference = 'Stop'
if (!(Test-Path 'server.js') -or !(Test-Path 'client/src/App.js')) { throw 'Run in DOAN4-GIT root' }
@('client/src/pages/FishWallet.js','routes/fishRoute.js','utils/fish.js','models/fishModel.js') | ForEach-Object { if (Test-Path $_) { Remove-Item -LiteralPath $_ } }
