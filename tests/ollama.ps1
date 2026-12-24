# Opt-in CI inference on disposable Windows runners. No browser data or cloud API keys.
$ErrorActionPreference='Stop'
$dir=Join-Path $env:RUNNER_TEMP 'piplo-inference'
New-Item -ItemType Directory -Force $dir | Out-Null
$package=Join-Path $dir 'ollama.zip'
$expected='200af8fb0c11526e1f35fff6302edd18908e571da77d30a228eeed49a73b0ec1'
curl.exe -fLsS --retry 2 -o $package https://github.com/ollama/ollama/releases/download/v0.40.25/ollama-windows-amd64.zip
if ($LASTEXITCODE -or (Get-FileHash $package).Hash -ne $expected) { throw 'Ollama package verification failed' }
Expand-Archive $package -DestinationPath $dir -Force
$cli=Join-Path $dir 'ollama.exe'
$env:OLLAMA_HOST='127.0.0.1:11434'
$env:OLLAMA_MODELS=Join-Path $dir 'models'
$env:OLLAMA_NO_CLOUD='1'
$process=Start-Process $cli -ArgumentList 'serve' -PassThru
try {
  Start-Sleep -Seconds 4
  if ($process.HasExited) { throw 'Local model server stopped' }
  & $cli pull smollm2:135m
  if ($LASTEXITCODE) { throw 'Model download failed' }
  $env:PIPLO_TEST_OLLAMA='1'
  Push-Location artifacts
  try {
    .\RuntimeChecks.exe
    if ($LASTEXITCODE) { throw 'Inference integration failed' }
  } finally { Pop-Location }
} finally {
  Stop-Process -InputObject $process -ErrorAction SilentlyContinue
}
