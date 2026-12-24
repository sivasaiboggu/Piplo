$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot\.."
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
Copy-Item web\app artifacts\app -Recurse -Force
& $compiler /nologo /target:exe /platform:x64 /out:artifacts\HostChecks.exe /r:System.Web.Extensions.dll tests\HostChecks.cs
if ($LASTEXITCODE) { throw 'Host check compilation failed' }
& $compiler /nologo /target:exe /platform:x64 /main:RuntimeChecks /out:artifacts\RuntimeChecks.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll /r:artifacts\Microsoft.Web.WebView2.Core.dll /r:artifacts\Microsoft.Web.WebView2.WinForms.dll native\Piplo.cs native\Workbench.cs tests\RuntimeChecks.cs
if ($LASTEXITCODE) { throw 'Runtime check compilation failed' }
Push-Location artifacts
try {
  .\HostChecks.exe
  if ($LASTEXITCODE) { throw 'Domain or host checks failed' }
  .\RuntimeChecks.exe
  if ($LASTEXITCODE) { throw 'WebView2 integration failed' }
} finally { Pop-Location }
$expected = (Get-Content web\SHA256.txt -Raw).Split(' ')[0]
if ((Get-FileHash web\Piplo-Setup.exe).Hash -ne $expected) { throw 'Installer digest mismatch' }
