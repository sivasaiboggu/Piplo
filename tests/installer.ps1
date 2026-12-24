# Only for a fresh, disposable GitHub-hosted Windows runner. NSIS writes
# shortcuts and a per-user uninstall entry, so never run over a user install.
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\.."
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:PIPLO_RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Use a disposable GitHub-hosted runner for installer testing.'
}
$dir=Join-Path $env:LOCALAPPDATA 'Programs\Piplo'
$arp='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Piplo'
$links=@('Programs','Desktop') | ForEach-Object { Join-Path ([Environment]::GetFolderPath($_)) 'Piplo.lnk' }
foreach($path in @($dir,$arp)+$links) {
    if (Test-Path $path) { throw "Existing Piplo installation at $path" }
}
$setup=Start-Process 'web\Piplo-Setup.exe' -ArgumentList '/S' -PassThru -Wait
if ($setup.ExitCode) { throw "Installer exited with $($setup.ExitCode)" }
if ((Get-ItemProperty $arp).DisplayVersion -ne '0.5.0') { throw 'Incorrect installed version' }
foreach($link in $links) { if (!(Test-Path $link)) { throw "Missing shortcut $link" } }
function Test-PiploPayload($Source,$Destination) {
    if ((Get-FileHash $Source).Hash -ne (Get-FileHash $Destination).Hash) { throw "Installer changed $Source" }
}
foreach($file in Get-ChildItem artifacts\* -Include Piplo.exe,*.dll,*.txt -File) {
    Test-PiploPayload $file.FullName (Join-Path $dir $file.Name)
}
$web=(Resolve-Path web).Path
foreach($file in Get-ChildItem web\app -File -Recurse) {
    Test-PiploPayload $file.FullName (Join-Path $dir $file.FullName.Substring($web.Length+1))
}
$app=Start-Process (Join-Path $dir 'Piplo.exe') -PassThru
try {
    Start-Sleep -Seconds 6
    $app.Refresh()
    if ($app.HasExited -or !$app.Responding -or $app.MainWindowTitle -ne 'Piplo') { throw 'Installed browser failed to launch' }
    if (!$app.CloseMainWindow() -or !$app.WaitForExit(15000)) { throw 'Installed browser did not close' }
} finally {
    if (!$app.HasExited) { $app.Kill() }
}
$uninstaller=Start-Process (Join-Path $dir 'Uninstall.exe') -ArgumentList '/S' -PassThru -Wait
if ($uninstaller.ExitCode) { throw 'Uninstaller failed' }
foreach($path in @($dir,$arp)+$links) {
    if (Test-Path $path) { throw "Leftover installer file or entry at $path" }
}
Write-Host 'PASS install, payload integrity, browser launch, exit, shortcuts and uninstall'
