# ============================================================
# CPMAI Game — one-shot git setup
#
# Run this from PowerShell, in the project folder:
#
#   cd "C:\Users\billv\OneDrive\Documents\Claude\Projects\PMI-CPMAI Game"
#   powershell -ExecutionPolicy Bypass -File .\setup_git.ps1
#
# What it does:
#   1. Cleans up any partial .git folder
#   2. Initializes a fresh git repo on the 'main' branch
#   3. Sets your name/email
#   4. Stages and commits all tracked files
#   5. Adds GitHub as the 'origin' remote
#   6. Pushes — your first push will prompt for GitHub credentials
#      (via Git Credential Manager — usually a browser popup)
#
# After this runs once, every future push triggers GitHub Actions
# to run the full test suite automatically. You'll see green/red
# checkmarks on https://github.com/billv1084-netizen/pmi-cpmai-game
# ============================================================

$ErrorActionPreference = "Stop"

Write-Host "==> Removing any partial .git folder..." -ForegroundColor Cyan
if (Test-Path ".git") {
    # Remove read-only attributes that OneDrive sometimes leaves
    Get-ChildItem -Path .git -Recurse -Force | ForEach-Object {
        $_.Attributes = "Normal"
    }
    Remove-Item -Path .git -Recurse -Force
    Write-Host "    .git removed."
}

Write-Host "==> git init (branch: main)..." -ForegroundColor Cyan
git init -b main

Write-Host "==> Setting user name + email..." -ForegroundColor Cyan
git config user.email "billv1084@gmail.com"
git config user.name  "Bill V"

Write-Host "==> Staging files..." -ForegroundColor Cyan
git add .gitignore .github cpmai.html test.js test_ui.js package.json TESTING.md STORY_BIBLE.md setup_git.ps1

Write-Host "==> Status:" -ForegroundColor Cyan
git status --short

Write-Host "==> First commit..." -ForegroundColor Cyan
git commit -m "Initial commit: CPMAI study app v0.7 with full test suite"

Write-Host "==> Adding GitHub remote..." -ForegroundColor Cyan
git remote add origin https://github.com/billv1084-netizen/pmi-cpmai-game.git

Write-Host "==> Pushing to GitHub (you may be prompted to authenticate)..." -ForegroundColor Cyan
git push -u origin main

Write-Host ""
Write-Host "Done!" -ForegroundColor Green
Write-Host "    Repo:    https://github.com/billv1084-netizen/pmi-cpmai-game"
Write-Host "    Actions: https://github.com/billv1084-netizen/pmi-cpmai-game/actions"
Write-Host ""
Write-Host "Every future push will run the full test suite in CI automatically."
