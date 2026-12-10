# Job Hunt Tracker - one-time setup on Windows.
# Run from the repo folder in PowerShell:   powershell -ExecutionPolicy Bypass -File .\setup.ps1
# (Developer tests are separate: see "Testing" in CLAUDE.md.)
Set-Location $PSScriptRoot

$ext = Join-Path $PSScriptRoot "extension"
Set-Clipboard -Value $ext
Write-Host "Install the Chrome extension:" -ForegroundColor Cyan
Write-Host "  - Chrome will open chrome://extensions"
Write-Host "  - Turn on 'Developer mode' (top right)"
Write-Host "  - Click 'Load unpacked' and paste this folder path (already copied):"
Write-Host "    $ext" -ForegroundColor Yellow
Write-Host "  - Pin the extension; shortcut to save a job: Alt+Shift+S"
Write-Host "  - Dashboard: click the extension icon -> 'Open dashboard', or right-click the icon -> 'Open job dashboard'"
Start-Process "chrome.exe" "chrome://extensions" -ErrorAction SilentlyContinue
