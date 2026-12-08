$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$mutex = New-Object System.Threading.Mutex($false, 'Local\TutorBooking-DA4-Startup')
$ownsMutex = $false
try { $ownsMutex = $mutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $ownsMutex = $true }
if (!$ownsMutex) { Write-Host 'Startup already running.'; $mutex.Dispose(); exit 0 }
function Rpc($method, $params = @()) {
    $body = @{jsonrpc='2.0'; id=1; method=$method; params=$params} | ConvertTo-Json -Compress -Depth 8
    $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8545' -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 3
    if ($r.error) { throw $r.error.message }
    return $r.result
}
function Listening($port) { return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) }
function Wait-Port($port, $seconds) {
    for ($i=0; $i -lt $seconds; $i++) { if (Listening $port) { return }; Start-Sleep -Seconds 1 }
    throw "Port $port did not start. Check its terminal."
}
function Launch($title, $command, $folder) {
    Start-Process cmd.exe -WorkingDirectory $folder -ArgumentList @('/k', "title $title && $command")
}
function Contracts-Ready {
    if (!(Test-Path 'config/deployedContracts.json')) { return $false }
    $cfg = Get-Content 'config/deployedContracts.json' -Raw | ConvertFrom-Json
    if ($cfg.chainId -ne 31337) { throw 'Deployment config is not local chain 31337.' }
    foreach ($name in @('DA4TestUSDC','DA4TutorPayment','DA4CertificateRegistry')) {
        $addr = $cfg.contracts.$name.address
        if (!$addr -or (Rpc 'eth_getCode' @($addr,'latest')) -eq '0x') { return $false }
    }
    return $true
}
try {
    foreach ($f in @('.env','node26-fix.js','node_modules/hardhat/package.json','client/node_modules/react-scripts/package.json')) { if (!(Test-Path $f)) { throw "Missing $f. Configure or install dependencies first." } }
    & node -e "require('dotenv').config(); const e=process.env; if(!e.MONGO_URI?.startsWith('mongodb+srv://') || !e.JWT_SECRET || !e.OTP_HASH_SECRET || (e.BLOCKCHAIN_CHAIN_ID && e.BLOCKCHAIN_CHAIN_ID !== '31337') || (e.BLOCKCHAIN_RPC_URL && !['http://127.0.0.1:8545','http://localhost:8545'].includes(e.BLOCKCHAIN_RPC_URL))) process.exit(1)"
    if ($LASTEXITCODE -ne 0) { throw 'Check .env: MongoDB, JWT, OTP and local blockchain settings.' }
    Write-Host '[1/5] Hardhat'
    if (!(Listening 8545)) { Launch 'DA4 Hardhat' 'npx hardhat node' $PSScriptRoot; Wait-Port 8545 90 }
    if ((Rpc 'eth_chainId') -ne '0x7a69') { throw 'Unexpected chain ID on port 8545.' }
    # Hardhat-only RPC prevents funding on an unrelated network.
    $null = Rpc 'hardhat_metadata'
    Write-Host '[2/5] Smart contracts'
    $deployed = $false
    if (!(Contracts-Ready)) {
        & npm.cmd run deploy:local
        if ($LASTEXITCODE -ne 0 -or !(Contracts-Ready)) { throw 'Contract deployment failed.' }
        $deployed = $true
    }
    $cfg = Get-Content 'config/deployedContracts.json' -Raw | ConvertFrom-Json
    foreach ($pair in @(@('TEST_USDC_ADDRESS','DA4TestUSDC'),@('PAYMENT_CONTRACT_ADDRESS','DA4TutorPayment'),@('CERTIFICATE_CONTRACT_ADDRESS','DA4CertificateRegistry'))) {
        $line = Get-Content '.env' | Where-Object { $_ -match ('^\s*'+$pair[0]+'\s*=') } | Select-Object -Last 1
        if ($line) { $v = ($line -split '=',2)[1].Trim().Trim('"').Trim("'"); if ($v -and $v -ne $cfg.contracts.($pair[1]).address) { throw "Stale $($pair[0]) in .env. Clear its value to use deployedContracts.json, then restart backend." } }
    }
    Write-Host '[3/5] Demo ETH'
    $wallet = '0x94d27d0ac81c91e7cd42046282313c4e27b704f1'
    & node -e "const {JsonRpcProvider,parseEther,toQuantity}=require('ethers'); (async()=>{const p=new JsonRpcProvider('http://127.0.0.1:8545'); if(await p.getBalance('$wallet')<parseEther('1')) await p.send('hardhat_setBalance',['$wallet',toQuantity(parseEther('10000'))]); p.destroy()})().catch(e=>{console.error(e.message);process.exit(1)})"
    if ($LASTEXITCODE -ne 0) { throw 'Demo ETH funding failed.' }
    Write-Host '[4/5] Backend'
    if (!(Listening 5000)) { Launch 'DA4 Backend' 'node node26-fix.js' $PSScriptRoot; Wait-Port 5000 90 } else { Write-Host 'Port 5000 already listening. Reusing existing service.'; if ($deployed) { Write-Warning 'Contracts redeployed: restart existing backend if configuration is stale.' } }
    Write-Host '[5/5] Frontend'
    if (!(Listening 3000)) { Launch 'DA4 Frontend' 'set BROWSER=none&& npm start' (Join-Path $PSScriptRoot 'client'); Wait-Port 3000 180 } else { Write-Host 'Port 3000 already listening. Reusing existing service.' }
    Write-Host 'Open http://localhost:3000 manually in your existing browser tab.'
    Write-Host 'Startup complete. Keep Hardhat, Backend and Frontend windows open.'
    Write-Host 'Local chain resets when Hardhat stops. Old MongoDB transactions are not restored.'
} catch { Write-Host $_.Exception.Message -ForegroundColor Red; exit 1 } finally { if ($ownsMutex) { $mutex.ReleaseMutex() }; $mutex.Dispose() }
