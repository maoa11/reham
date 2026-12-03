# Local preview server:  powershell -ExecutionPolicy Bypass -File serve.ps1   ->  http://localhost:8080
param([int]$Port = 8080)
$root = $PSScriptRoot
$types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css'; '.js'='application/javascript; charset=utf-8'; '.json'='application/json';
  '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.png'='image/png'; '.svg'='image/svg+xml'; '.mp4'='video/mp4'; '.otf'='font/otf'; '.woff2'='font/woff2' }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start(); Write-Output "Serving $root on http://localhost:$Port/"
while ($l.IsListening) {
  $ctx = $l.GetContext(); $res = $ctx.Response
  try {
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ($path -eq '') { $path = 'index.html' }
    $file = Join-Path $root $path
    if (-not (Test-Path $file -PathType Leaf)) { $res.StatusCode = 404; $res.Close(); continue }
    $ext = [IO.Path]::GetExtension($file).ToLower()
    $res.ContentType = $(if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' })
    $res.Headers.Add('Accept-Ranges','bytes')
    $fs = [IO.File]::OpenRead($file); $len = $fs.Length; $start = 0; $end = $len - 1
    $range = $ctx.Request.Headers['Range']
    if ($range -match 'bytes=(\d*)-(\d*)') {
      if ($matches[1]) { $start = [long]$matches[1] }
      if ($matches[2]) { $end = [Math]::Min([long]$matches[2], $len - 1) }
      $end = [Math]::Min($end, $start + 2MB - 1)   # small chunks keep the single-threaded server responsive
      $res.StatusCode = 206; $res.Headers.Add('Content-Range', "bytes $start-$end/$len")
    }
    $res.ContentLength64 = $end - $start + 1
    $fs.Seek($start, 'Begin') | Out-Null
    $buf = New-Object byte[] 262144; $left = $end - $start + 1
    while ($left -gt 0) { $n = $fs.Read($buf, 0, [Math]::Min($buf.Length, $left)); if ($n -le 0) { break }; $res.OutputStream.Write($buf, 0, $n); $left -= $n }
    $fs.Close()
  } catch { } finally { try { $res.Close() } catch {} }
}
