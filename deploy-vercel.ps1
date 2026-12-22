param(
  [switch]$Preview,
  [string]$Url
)

$ErrorActionPreference = 'Stop'

function Assert-LastExit([string]$Step) {
  if ($LASTEXITCODE -ne 0) {
    throw "Gagal pada langkah: $Step (exit code $LASTEXITCODE)"
  }
}

Write-Host '1/4 Menjalankan lint...' -ForegroundColor Cyan
npm run lint
Assert-LastExit 'npm run lint'

Write-Host '2/4 Menjalankan unit test...' -ForegroundColor Cyan
npm test
Assert-LastExit 'npm test'

Write-Host '3/4 Membangun aplikasi Vite...' -ForegroundColor Cyan
npm run build
Assert-LastExit 'npm run build'

Write-Host '4/4 Deploy ke Vercel...' -ForegroundColor Cyan
if ($Preview) {
  npx vercel
} else {
  npx vercel --prod
}
Assert-LastExit 'npx vercel'

if ($Url) {
  $baseUrl = $Url.TrimEnd('/')
  Write-Host "`nMenguji deployment: $baseUrl" -ForegroundColor Cyan
  curl.exe -sS -i "$baseUrl/api/auth/me"
  Write-Host ''
  curl.exe -sS -o NUL -w "GET /login -> HTTP %{http_code}`n" "$baseUrl/login"
  curl.exe -sS -o NUL -w "GET /admin -> HTTP %{http_code}`n" "$baseUrl/admin"
}
