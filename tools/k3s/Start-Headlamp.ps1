param([switch]$ConnectOnly)
$ErrorActionPreference = 'Stop'
try {
    $client = Join-Path $env:LOCALAPPDATA 'Programs\Headlamp\Headlamp.exe'
    $ssh = Join-Path $env:WINDIR 'System32\OpenSSH\ssh.exe'
    $key = if ($env:WTWIKI_SSH_KEY) { (Resolve-Path -LiteralPath $env:WTWIKI_SSH_KEY).Path } else { throw 'Set WTWIKI_SSH_KEY to your SSH private key path.' }
    $opts = @('-T','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','IdentitiesOnly=yes','-o','ConnectTimeout=10','-o','ServerAliveInterval=30','-o','ServerAliveCountMax=3')
    $target = if ($env:WTWIKI_SSH_TARGET) { $env:WTWIKI_SSH_TARGET } else { throw 'Set WTWIKI_SSH_TARGET (e.g. root@<host>).' }
    $tunnel = '127.0.0.1:16443:127.0.0.1:6443'
    $listener = Get-NetTCPConnection -LocalPort 16443 -State Listen -ErrorAction SilentlyContinue
    if ($listener) {
        $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
        if ($proc.Name -ne 'ssh.exe' -or !$proc.CommandLine.Contains($tunnel) -or !$proc.CommandLine.Contains($target)) { throw 'Port 16443 is already in use.' }
    } else {
        $params = $opts + @('-o','ExitOnForwardFailure=yes','-i', ('"'+$key+'"'),'-N','-L',$tunnel,$target)
        $proc = Start-Process -FilePath $ssh -ArgumentList $params -PassThru -WindowStyle Hidden
        for($i=0;$i -lt 25;$i++){
            if($proc.HasExited){ throw 'SSH closed. Check the network and try again.' }
            if(Get-NetTCPConnection -LocalPort 16443 -State Listen -ErrorAction SilentlyContinue){break}
            Start-Sleep -Milliseconds 400
        }
    }
    $auth = @(& $ssh @opts -i $key $target 'base64 -w0 /var/lib/rancher/k3s/server/tls/server-ca.crt; echo; /usr/local/bin/k3s kubectl -n wt-prod create token wt-desktop --duration=12h')
    if($LASTEXITCODE -ne 0 -or $auth.Count -ne 2 -or !$auth[1].StartsWith('eyJ')){throw 'Unable to issue a Kubernetes session.'}
    $folder = Join-Path $env:LOCALAPPDATA 'WTWiki\Headlamp'
    [void][IO.Directory]::CreateDirectory($folder)
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    & icacls.exe $folder /inheritance:r /grant:r "*$($sid):(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null
    if($LASTEXITCODE){throw 'Could not secure session folder.'}
    $env:KUBECONFIG = Join-Path $folder 'wtwiki.yaml'
    $cfg = @{
        apiVersion='v1';kind='Config';'current-context'='WTWiki'
        clusters=@(@{name='WTWiki';cluster=@{server='https://127.0.0.1:16443';'certificate-authority-data'=$auth[0]}})
        users=@(@{name='wt-desktop';user=@{token=$auth[1]}})
        contexts=@(@{name='WTWiki';context=@{cluster='WTWiki';user='wt-desktop';namespace='wt-prod'}})
    }
    [IO.File]::WriteAllText($env:KUBECONFIG,($cfg|ConvertTo-Json -Depth 9),[Text.UTF8Encoding]::new($false))
    if(!$ConnectOnly){
        if(!(Test-Path -LiteralPath $client)){throw 'Headlamp installation not found.'}
        Start-Process -FilePath $client -ArgumentList @('--kubeconfig',('"'+$env:KUBECONFIG+'"'))
    }
} catch {
    if($ConnectOnly){throw}
    Add-Type -AssemblyName PresentationFramework
    [void][System.Windows.MessageBox]::Show($_.Exception.Message,'WTWiki Headlamp')
    exit 1
}
