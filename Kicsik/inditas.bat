@echo off
setlocal
cd /d "%~dp0"
set PORT=8765

echo Bemutato inditasa helyi szerverrol: http://localhost:%PORT%/index.html
start "" "http://localhost:%PORT%/index.html"

python --version >nul 2>nul
if %ERRORLEVEL%==0 (
  python -m http.server %PORT%
  goto :eof
)

node --version >nul 2>nul
if %ERRORLEVEL%==0 (
  node -e "const http=require('http'),fs=require('fs'),path=require('path');const m={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg','.txt':'text/plain; charset=utf-8'};http.createServer((q,s)=>{let u=decodeURIComponent((q.url||'/').split('?')[0]);if(u==='/')u='/index.html';const f=path.join(process.cwd(),u);if(fs.existsSync(f)&&fs.statSync(f).isFile()){s.writeHead(200,{'Content-Type':m[path.extname(f).toLowerCase()]||'application/octet-stream'});fs.createReadStream(f).pipe(s);}else{s.writeHead(404);s.end();}}).listen(%PORT%,()=>console.log('Fut: http://localhost:%PORT%/'));"
  goto :eof
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$root=(Get-Location).Path;$l=New-Object System.Net.HttpListener;$l.Prefixes.Add('http://localhost:%PORT%/');$l.Start();$m=@{'.html'='text/html; charset=utf-8';'.css'='text/css; charset=utf-8';'.js'='application/javascript; charset=utf-8';'.jpg'='image/jpeg';'.jpeg'='image/jpeg';'.png'='image/png';'.webp'='image/webp';'.svg'='image/svg+xml';'.mp3'='audio/mpeg';'.txt'='text/plain; charset=utf-8'};while($l.IsListening){$c=$l.GetContext();$r=$c.Request.Url.LocalPath.TrimStart('/');if([string]::IsNullOrWhiteSpace($r)){$r='index.html'};$f=Join-Path $root ($r -replace '/','\');if(Test-Path $f -PathType Leaf){$e=[IO.Path]::GetExtension($f).ToLowerInvariant();$c.Response.ContentType=if($m.ContainsKey($e)){$m[$e]}else{'application/octet-stream'};$b=[IO.File]::ReadAllBytes($f);$c.Response.ContentLength64=$b.Length;$c.Response.OutputStream.Write($b,0,$b.Length)}else{$c.Response.StatusCode=404};$c.Response.Close()}"
