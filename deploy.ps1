param([string]$msg = "chore: update")
git add -A
if (-not (git diff --cached --quiet)) {
  git commit -m $msg
  git push origin main
  Write-Host "Pushed to main. Vercel is building now..." -ForegroundColor Green
  Write-Host "Watch progress: https://vercel.com/dashboard" -ForegroundColor Cyan
} else {
  Write-Host "Nothing to commit." -ForegroundColor Yellow
}
