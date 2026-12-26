param(
    [ValidateSet('status','verify','restart','history','rollback','origin','on')]
    [string]$Action = 'status',
    [ValidateSet('home','tree','replays','player','winrates','market','missiles','missiles-3d','models','map','gamedata','blacklist','account','feedback')]
    [string]$Page
)
$ErrorActionPreference = 'Stop'
$key = if ($env:WTWIKI_SSH_KEY) { (Resolve-Path -LiteralPath $env:WTWIKI_SSH_KEY).Path } else { throw 'Set WTWIKI_SSH_KEY to your SSH private key path.' }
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
$target = if ($env:WTWIKI_SSH_TARGET) { $env:WTWIKI_SSH_TARGET } else { throw 'Set WTWIKI_SSH_TARGET (e.g. root@<host>).' }
ssh.exe -T -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=10 -i $key $target $command
if ($LASTEXITCODE -ne 0) { throw "Remote operation failed ($LASTEXITCODE)." }
