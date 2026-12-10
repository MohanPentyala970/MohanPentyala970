# Job Hunt Tracker - one-time setup on Windows.
# Run from the repo folder in PowerShell:   powershell -ExecutionPolicy Bypass -File .\setup.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "1/3  Installing Playwright for the tests..." -ForegroundColor Cyan
python -m pip install --quiet playwright
python -m playwright install chromium

Write-Host "2/3  Running tests..." -ForegroundColor Cyan
python tests\run_tests.py
if ($LASTEXITCODE -ne 0) { Write-Host "Some tests failed - see above." -ForegroundColor Red }

Write-Host "3/3  Install the Chrome extension:" -ForegroundColor Cyan
$ext = Join-Path $PSScriptRoot "extension"
Set-Clipboard -Value $ext
Write-Host "  - Chrome will open chrome://extensions"
Write-Host "  - Turn on 'Developer mode' (top right)"
Write-Host "  - Click 'Load unpacked' and paste this folder path (already copied):"
Write-Host "    $ext" -ForegroundColor Yellow
Write-Host "  - Pin the extension; shortcut to save a job: Alt+Shift+S"
Start-Process "chrome.exe" "chrome://extensions" -ErrorAction SilentlyContinue

Write-Host "Done. Start Claude Code here with:  claude" -ForegroundColor Green
