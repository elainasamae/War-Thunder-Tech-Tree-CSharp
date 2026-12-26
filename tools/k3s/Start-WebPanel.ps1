param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
try {
    & (Join-Path $PSScriptRoot 'Start-Headlamp.ps1') -ConnectOnly
    $resources = Join-Path $env:LOCALAPPDATA 'Programs\Headlamp\resources'
    $server = Join-Path $resources 'headlamp-server.exe'
    $session = Join-Path $env:LOCALAPPDATA 'WTWiki\Headlamp\wtwiki.yaml'
    $url = 'http://127.0.0.1:14466/'
    $listener = Get-NetTCPConnection -State Listen -LocalPort 14466 -ErrorAction SilentlyContinue
    if ($listener) {
        if ($listener.LocalAddress -ne '127.0.0.1' -or (Get-Process -Id $listener.OwningProcess).Path -ne $server) {throw 'Local port 14466 is already in use.'}
    } else {
        $options = @('--listen-addr=127.0.0.1','--port=14466','--log-level=warn',('--kubeconfig="'+$session+'"'),('--html-static-dir="'+$resources+'\frontend"'))
        $backend = Start-Process -FilePath $server -WorkingDirectory $resources -ArgumentList $options -WindowStyle Hidden -PassThru -RedirectStandardError (Join-Path (Split-Path $session) 'web-error.log') -RedirectStandardOutput (Join-Path (Split-Path $session) 'web.log')
        for ($i=0;$i -lt 30;$i++) {
            if ($backend.HasExited) { throw 'The local Headlamp server did not start.' }
            if (Get-NetTCPConnection -State Listen -LocalPort 14466 -ErrorAction SilentlyContinue) { break }
            Start-Sleep -Milliseconds 300
        }
    }
    $null = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 8
    if (!$NoBrowser) { Start-Process -FilePath ($url+'#/c/WTWiki/deployments?namespace=wt-prod') }
} catch {
    if ($NoBrowser) { throw }
    Add-Type -AssemblyName PresentationFramework
    [void][System.Windows.MessageBox]::Show($_.Exception.Message,'WTWiki Web')
    exit 1
}
