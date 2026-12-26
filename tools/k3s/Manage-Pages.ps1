param(
    [ValidateSet('status','verify','restart','history','rollback','origin','on')]
    [string]$Action = 'status',
    [ValidateSet('home','tree','replays','player','winrates','market','missiles','missiles-3d','models','map','gamedata','blacklist','account','feedback')]
    [string]$Page
)
$ErrorActionPreference = 'Stop'
$key = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..\..\key\34.84.135.50')).Path
$k = '/usr/local/bin/k3s kubectl -n wt-prod'
if ($Action -in 'restart','history','rollback' -and !$Page) { throw 'Select a deployment with -Page.' }
if ($Page -and $Action -notin 'restart','history','rollback') { throw 'This command applies to the entire site. Omit -Page.' }
$command = switch ($Action) {
    'status' { "$k get deploy; $k top pods; systemctl is-active k3s wt-pages-sync.timer" }
    'verify' { '/usr/local/sbin/wt-pages verify' }
    'history' { "$k rollout history deployment/$Page" }
    'restart' { "$k rollout restart deployment/$Page && $k rollout status deployment/$Page --timeout=120s" }
    'rollback' { "$k rollout undo deployment/$Page && $k rollout status deployment/$Page --timeout=120s" }
    'origin' { '/usr/local/sbin/wt-pages off' }
    'on' { '/usr/local/sbin/wt-pages on' }
}
ssh.exe -T -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=10 -i $key root@34.84.135.50 $command
if ($LASTEXITCODE -ne 0) { throw "Remote operation failed ($LASTEXITCODE)." }
