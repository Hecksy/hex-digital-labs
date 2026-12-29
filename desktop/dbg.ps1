$d=(Get-Location).Path;$app="$env:LOCALAPPDATA\Programs\Slack Tide\Slack Tide.exe";$gl=@('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-logging=stderr')
$env:ELECTRON_ENABLE_LOGGING='1'
Start-Process "$d\Slack-Tide-Setup-0.7.0.exe" -ArgumentList '/S' -Wait
$srv=Start-Process python -ArgumentList '-m','http.server','8123','--bind','127.0.0.1','-d',"$d\fake" -PassThru;Start-Sleep 3;$env:SLACK_TIDE_TEST_SITE='http://127.0.0.1:8123'
function Run($n,$x,$s){$t=Get-Date;$p=Start-Process $app -ArgumentList (@("--selftest=$d\$n")+$x+$gl) -PassThru -RedirectStandardError "$d\$n.err" -RedirectStandardOutput "$d\$n.out";$null=$p.Handle
 for($i=0;$i -lt $s -and !$p.HasExited;$i++){Start-Sleep 1};Write-Host "== $n exited=$($p.HasExited) code=$($p.ExitCode) after $([int]((Get-Date)-$t).TotalSeconds)s json=$(Test-Path "$d\$n.json") procs=$((Get-Process 'Slack Tide' -ErrorAction SilentlyContinue).Count)"
 if(Test-Path "$d\$n.json"){Get-Content "$d\$n.json"};Get-Content "$d\$n.err","$d\$n.out" -ErrorAction SilentlyContinue|Select-Object -Last 14|ForEach-Object{$_.Substring(0,[Math]::Min(400,$_.Length))}
 Get-Content "$env:APPDATA\Slack Tide\updates\state.json" -ErrorAction SilentlyContinue;Get-Content "$env:APPDATA\Slack Tide\errors.log" -ErrorAction SilentlyContinue|Select-Object -Last 5}
Run 'fetch' @('--fetch-update') 120
Get-ChildItem "$env:APPDATA\Slack Tide\updates"
Run 'second' @() 100
Get-Process 'Slack Tide' -ErrorAction SilentlyContinue|Stop-Process -Force;Start-Sleep 3
Run 'third' @() 100
