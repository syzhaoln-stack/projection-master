# Static fallback for a pre-built classroom copy. No Python, printer or AI.
param([ValidateRange(1024,65535)][int]$Port = 5187)
$ErrorActionPreference = 'Stop'
$webRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\dist\client'))
if (-not (Test-Path -LiteralPath (Join-Path $webRoot 'index.html') -PathType Leaf)) {
    throw 'Build the classroom package first.'
}
$files = [Collections.Generic.Dictionary[string,string]]::new([StringComparer]::Ordinal)
$types = @{
    '.js' = 'text/javascript; charset=utf-8'
    '.css' = 'text/css; charset=utf-8'
    '.html' = 'text/html; charset=utf-8'
    '.mp4' = 'video/mp4'
    '.srt' = 'text/plain; charset=utf-8'
    '.wasm' = 'application/wasm'
    '.webmanifest' = 'application/manifest+json'
    '.json' = 'application/json; charset=utf-8'
    '.glb' = 'model/gltf-binary'
    '.bin' = 'application/octet-stream'
    '.plz' = 'application/octet-stream'
    '.step' = 'application/step'
    '.txt' = 'text/plain; charset=utf-8'
    '.svg' = 'image/svg+xml'
    '.png' = 'image/png'
}
# Match only known assets. Never resolve a client-supplied path on disk.
function Add-ClassroomAssets([string]$Folder) {
    foreach ($item in Get-ChildItem -LiteralPath $Folder) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
        if ($item.PSIsContainer) { Add-ClassroomAssets -Folder $item.FullName }
        elseif ($types.ContainsKey($item.Extension)) {
            $key = $item.FullName.Substring($webRoot.Length).Replace('\','/')
            $files.Add($key, $item.FullName)
        }
    }
}
Add-ClassroomAssets -Folder $webRoot
$listener = [Net.HttpListener]::new()
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
try {
    $listener.Start()
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        try {
            if ($request.UserHostName -ne "127.0.0.1:$Port" -or
                -not [Net.IPAddress]::IsLoopback($request.RemoteEndPoint.Address)) {
                $response.StatusCode = 403
                continue
            }
            if ($request.HttpMethod -notin @('GET','HEAD')) {
                $response.StatusCode = 405
                continue
            }
            $key = [Uri]::UnescapeDataString($request.Url.AbsolutePath)
            if ($key.EndsWith('/')) { $key += 'index.html' }
            $response.Headers['X-Content-Type-Options'] = 'nosniff'
            $response.Headers['Cache-Control'] = 'no-cache'
            $response.Headers['Cross-Origin-Resource-Policy'] = 'same-origin'
            $response.Headers['X-Frame-Options'] = 'SAMEORIGIN'
            $response.Headers['Referrer-Policy'] = 'no-referrer'
            if ($key -eq '/_print/capabilities.json') {
                $response.ContentType = $types['.json']
                $bytes = [Text.Encoding]::UTF8.GetBytes('{"slice":false,"ai":false}')
            } elseif ($files.ContainsKey($key)) {
                $file = $files[$key]
                $response.ContentType = $types[[IO.Path]::GetExtension($file)]
                if ([IO.Path]::GetExtension($file) -eq '.mp4') {
                    $length = [IO.FileInfo]::new($file).Length
                    $offset = 0L
                    $last = $length - 1
                    $range = $request.Headers['Range']
                    $response.Headers['Accept-Ranges'] = 'bytes'
                    if ($range) {
                        if ($range.Trim() -match '^bytes=([0-9]{0,15})-([0-9]{0,15})
            } else {
                $response.StatusCode = 404
                continue
            }
            $response.ContentLength64 = $bytes.Length
            if ($request.HttpMethod -eq 'GET') {
                $response.OutputStream.Write($bytes,0,$bytes.Length)
            }
        } catch [Net.HttpListenerException] {
            # The tab may close or replace its document during a request.
        } catch {
            try { $response.StatusCode = 500 } catch {}
        } finally {
            try { $response.Close() } catch {}
        }
    }
} finally {
    $listener.Close()
}
) {
                            if ($Matches[1]) {
                                $offset = [long]$Matches[1]
                                if ($Matches[2]) { $last = [Math]::Min($last, [long]$Matches[2]) }
                            } elseif ($Matches[2]) {
                                $offset = [Math]::Max(0L, $length - [long]$Matches[2])
                            } else { $offset = $length }
                        } else { $offset = $length }
                        if ($offset -gt $last) {
                            $response.StatusCode = 416
                            $response.Headers['Content-Range'] = "bytes */$length"
                            $response.ContentLength64 = 0
                            continue
                        }
                        $response.StatusCode = 206
                        $response.Headers['Content-Range'] = "bytes $offset-$last/$length"
                    }
                    $left = $last - $offset + 1
                    $response.ContentLength64 = $left
                    if ($request.HttpMethod -eq 'GET') {
                        $video = [IO.File]::OpenRead($file)
                        try {
                            $video.Position = $offset
                            $buffer = [byte[]]::new(65536)
                            while ($left -gt 0) {
                                $count = $video.Read($buffer,0,[int][Math]::Min(65536L,$left))
                                if ($count -eq 0) { break }
                                $response.OutputStream.Write($buffer,0,$count)
                                $left -= $count
                            }
                        } finally { $video.Dispose() }
                    }
                    continue
                }
                $bytes = [IO.File]::ReadAllBytes($file)
            } else {
                $response.StatusCode = 404
                continue
            }
            $response.ContentLength64 = $bytes.Length
            if ($request.HttpMethod -eq 'GET') {
                $response.OutputStream.Write($bytes,0,$bytes.Length)
            }
        } catch [Net.HttpListenerException] {
            # The tab may close or replace its document during a request.
        } catch {
            try { $response.StatusCode = 500 } catch {}
        } finally {
            try { $response.Close() } catch {}
        }
    }
} finally {
    $listener.Close()
}
