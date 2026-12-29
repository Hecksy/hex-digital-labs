# installs the game on a real Windows machine, starts it, updates it with the game's own restart, starts it again and uninstalls it
param([string]$V)
$ErrorActionPreference='Stop';$d=(Get-Location).Path;$app="$env:LOCALAPPDATA\Programs\Slack Tide\Slack Tide.exe";$gl=@('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader')
function Closed{for($i=0;$i -lt 60 -and (Get-Process 'Slack Tide' -ErrorAction SilentlyContinue);$i++){Start-Sleep 1};if($i -ge 60){throw 'the game did not close'};Write-Host "closed after $i s"}
function Start-Check($name,$extra){Remove-Item "$d\$name.*" -ErrorAction SilentlyContinue;$null=Start-Process -FilePath $app -ArgumentList (@("--selftest=$d\$name")+$extra+$gl) -PassThru
  for($i=0;$i -lt 240 -and !(Test-Path "$d\$name.json");$i++){Start-Sleep 1}
  if(Test-Path "$d\$name.fetched"){Get-Content "$d\$name.fetched"|Write-Host}
  if(!(Test-Path "$d\$name.json")){Get-Content "$env:APPDATA\Slack Tide\errors.log","$env:APPDATA\Slack Tide\updates\state.json" -ErrorAction SilentlyContinue|Write-Host;throw "$name did not finish"}
  Closed;$t=Get-Content "$d\$name.json" -Raw;Write-Host "$name $t";return $t|ConvertFrom-Json}
$s=Start-Process -FilePath "$d\Slack-Tide-Setup-$V.exe" -ArgumentList '/S' -PassThru -Wait;Write-Host "installer exit $($s.ExitCode)"
if(!(Test-Path $app)){throw 'not installed'};if(!(Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Slack Tide.lnk")){throw 'no Start menu entry'}
$a=Start-Check 'first' @();if($a.running -ne $V){throw 'wrong version'}
$srv=Start-Process python -ArgumentList '-m','http.server','8123','--bind','127.0.0.1','-d',"$d\fake" -PassThru;Start-Sleep 3;$env:SLACK_TIDE_TEST_SITE='http://127.0.0.1:8123'
$u=Start-Check 'update' @('--fetch-update');if($u.running -ne '9.9.9'){throw 'the restart did not start the update'}
$b=Start-Check 'again' @();if($b.running -ne '9.9.9'){throw 'the update did not stick'};Stop-Process $srv.Id
$q=Start-Process -FilePath "$env:LOCALAPPDATA\Programs\Slack Tide\Uninstall.exe" -ArgumentList '/S' -PassThru -Wait;for($i=0;$i -lt 30 -and (Test-Path $app);$i++){Start-Sleep 1};if(Test-Path $app){throw 'uninstall left the game behind'};Write-Host 'all good'
