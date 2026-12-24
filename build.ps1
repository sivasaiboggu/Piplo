param([switch]$RequireTrustedSignature)
# Build in Windows PowerShell 5.1 or PowerShell 7 with NSIS 3 installed.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if ($RequireTrustedSignature -and !$env:PIPLO_SIGNING_THUMBPRINT) { throw "A trusted signing identity is required." }
function Set-PiploSignature([string]$Path) {
  if (!$env:PIPLO_SIGNING_THUMBPRINT) { return }
  if (!$env:PIPLO_TIMESTAMP_URL) { throw 'Set PIPLO_TIMESTAMP_URL to your timestamp provider URL.' }
  $tool = (Get-Command signtool.exe -ErrorAction Stop).Source
  & $tool sign /sha1 $env:PIPLO_SIGNING_THUMBPRINT /fd SHA256 /tr $env:PIPLO_TIMESTAMP_URL /td SHA256 $Path
  if ($LASTEXITCODE -ne 0) { throw "Signing failed for $Path" }
  & $tool verify /pa /all $Path
  if ($LASTEXITCODE -ne 0) { throw "Signature verification failed for $Path" }
  $verified = Get-AuthenticodeSignature $Path
  if ($verified.Status -ne "Valid" -or !$verified.TimeStamperCertificate -or $verified.SignerCertificate.Thumbprint -ne $env:PIPLO_SIGNING_THUMBPRINT) { throw "Unexpected signing identity or missing timestamp" }
}
$version = "1.0.3537.50"
$base = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version"
$hash = '5ea526bbd728adda0da4d31219267e96460494a427e4894c4e09d9f320f4b9aa'
New-Item -Type Directory -Path artifacts -Force | Out-Null
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$nsis = "${env:ProgramFiles(x86)}\NSIS\makensis.exe"
if (!(Test-Path $nsis)) { $nsis = (Get-Command makensis.exe).Source }
Invoke-WebRequest -UseBasicParsing -Uri "$base/microsoft.web.webview2.$version.nupkg" -OutFile 'artifacts\sdk.zip'
if ((Get-FileHash 'artifacts\sdk.zip').Hash -ne $hash) { throw "SDK checksum mismatch" }
Expand-Archive 'artifacts\sdk.zip' 'artifacts\sdk' -Force
foreach ($name in 'Core','WinForms') {
  Copy-Item "artifacts\sdk\lib\net462\Microsoft.Web.WebView2.$name.dll" artifacts -Force
}
Copy-Item 'artifacts\sdk\runtimes\win-x64\native\WebView2Loader.dll' artifacts -Force
Copy-Item 'artifacts\sdk\LICENSE.txt','artifacts\sdk\NOTICE.txt' artifacts -Force
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /win32icon:native\Piplo.ico /win32manifest:native\app.manifest /out:artifacts\Piplo.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll /r:artifacts\Microsoft.Web.WebView2.Core.dll /r:artifacts\Microsoft.Web.WebView2.WinForms.dll native\Piplo.cs native\Workbench.cs
if ($LASTEXITCODE -ne 0) { throw "C# build failed" }
Set-PiploSignature 'artifacts\Piplo.exe'
& $nsis 'native\setup.nsi'
if ($LASTEXITCODE -ne 0) { throw "Installer build failed" }
Set-PiploSignature 'web\Piplo-Setup.exe'
if ($env:PIPLO_SIGNING_THUMBPRINT) {
  $cert = (Get-AuthenticodeSignature 'web\Piplo-Setup.exe').SignerCertificate
  $hashAlg = [System.Security.Cryptography.SHA256]::Create()
  try {
    $fingerprint = [BitConverter]::ToString($hashAlg.ComputeHash($cert.RawData)).Replace('-',':')
    Set-Content -Encoding ascii web\SIGNER.txt "sha256 Fingerprint=$fingerprint"
  } finally { $hashAlg.Dispose() }
} else {
  Set-Content -Encoding ascii web\SIGNER.txt 'Unsigned local build'
}
$checksum = (Get-FileHash web\Piplo-Setup.exe).Hash.ToLowerInvariant()
Set-Content -Encoding ascii web\SHA256.txt "$checksum  Piplo-Setup.exe"
