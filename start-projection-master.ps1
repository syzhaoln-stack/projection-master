param(
    [switch]$NoOpen,
    [switch]$CheckOnly,
    [switch]$Lesson,
    [switch]$Vise,
    [switch]$Section,
    [switch]$Reading,
    [switch]$Construct,
    [switch]$Align,
    [switch]$Faces,
    [switch]$Cut,
    [switch]$ProjectionGuide,
    [switch]$Guide,
    [switch]$Bracket,
    [switch]$Point,
    [switch]$Plot,
    [switch]$Practice,
    [ValidateRange(0,13)][int]$Chapter = 0,
    [switch]$Classroom,
    [ValidateRange(1024,65535)][int]$Port = 5187
)

$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$webRoot = Join-Path $projectRoot 'dist\client'
$entryPath = Join-Path $webRoot 'index.html'
$previewPort = $Port
$pageUrl = "http://127.0.0.1:$previewPort/index.html"
if ($Lesson) { $pageUrl += '?lesson=hinge' }
elseif ($Guide) { $pageUrl = "http://127.0.0.1:$previewPort/course/index.html" }
elseif ($ProjectionGuide) { $pageUrl = "http://127.0.0.1:$previewPort/course/index.html?film=projection" }
elseif ($Faces) { $pageUrl += '?mode=compound&model=textbook51&stage=3&face=1&part=1' }
elseif ($Cut) { $pageUrl += '?mode=compound&model=textbook56&stage=1&cut=1' }
elseif ($Bracket) { $pageUrl += '?mode=explore&model=textbook13C' }
elseif ($Plot) { $pageUrl += '?mode=compound&model=textbook51&stage=4&task=side' }
elseif ($Construct) { $pageUrl += '?mode=compound&model=textbook51&stage=1&view=free' }
elseif ($Align) { $pageUrl += '?mode=compound&model=textbook51&stage=4&view=free&guides=1' }
elseif ($Reading) { $pageUrl += '?mode=compound&model=textbook51&stage=1' }
elseif ($Point) { $pageUrl += '?mode=lab&lesson=point' }
elseif ($Practice) { $pageUrl += '?mode=quiz' }
elseif ($Chapter) { $pageUrl += "?mode=lab&lesson=point&chapter=$Chapter" }
elseif ($Section) { $pageUrl += '?mode=assembly&kit=vice&cut=1' }
elseif ($Vise) { $pageUrl += '?mode=assembly&kit=vice' }
$serverProcess = $null

function Test-PreviewPort {
    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        $attempt = $client.ConnectAsync('127.0.0.1', $previewPort)
        return ($attempt.Wait(500) -and $client.Connected)
    } catch {
        return $false
    } finally {
        $client.Dispose()
    }
}

function Test-ExpectedPreview {
    $hasher = $null
    try {
        $response = Invoke-WebRequest -Uri $pageUrl -UseBasicParsing -TimeoutSec 3
        if ($response.StatusCode -ne 200) { return $false }
        # Compare bytes so Windows PowerShell's text-encoding defaults cannot
        # mistake a UTF-8 Chinese page for a different build.
        $hasher = [System.Security.Cryptography.SHA256]::Create()
        $response.RawContentStream.Position = 0
        $servedHash = [Convert]::ToBase64String($hasher.ComputeHash($response.RawContentStream))
        $pageFile = if ($Guide -or $ProjectionGuide) { Join-Path $webRoot 'course\index.html' } else { $entryPath }
        $expectedHash = [Convert]::ToBase64String($hasher.ComputeHash([System.IO.File]::ReadAllBytes($pageFile)))
        return ($servedHash -ceq $expectedHash)
    } catch {
        return $false
    } finally {
        if ($hasher) { $hasher.Dispose() }
    }
}

try {
    if (-not (Test-Path -LiteralPath $entryPath -PathType Leaf)) {
        if ($CheckOnly) { throw 'dist/client/index.html is missing. Run npm run build first.' }
        $npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npmCommand) { throw 'Node.js/npm is required to build the preview. Install dependencies with npm ci, then retry.' }
        Write-Host 'Building the local preview...'
        Push-Location -LiteralPath $projectRoot
        try {
            & $npmCommand.Source run build
            if ($LASTEXITCODE -ne 0) { throw 'The build failed. Check the output above; run npm ci if dependencies are missing.' }
        } finally {
            Pop-Location
        }
        if (-not (Test-Path -LiteralPath $entryPath -PathType Leaf)) {
            throw 'The build did not produce dist/client/index.html.'
        }
    }

    if (Test-PreviewPort) {
        if (-not (Test-ExpectedPreview)) {
            throw "Port $previewPort belongs to a different service. That service was left running; close it before starting this preview."
        }
        Write-Host "Reusing the current local preview: $pageUrl"
        if (-not $NoOpen -and -not $CheckOnly) { Start-Process -FilePath $pageUrl }
        exit 0
    }

    if ($CheckOnly) {
        Write-Host "Build ready: $entryPath"
        Write-Host "Port $previewPort is available. CheckOnly did not start a server."
        exit 0
    }

    $pythonCommand = $null
    $pythonPrefix = @()
    if (-not $Classroom) {
        $pythonCommand = Get-Command python.exe -ErrorAction SilentlyContinue
        if ($pythonCommand -and $pythonCommand.Source -like '*\Microsoft\WindowsApps\python.exe') {
            $pythonCommand = $null
        }
        if (-not $pythonCommand) {
            $pythonCommand = Get-Command py.exe -ErrorAction SilentlyContinue
            $pythonPrefix = @('-3')
        }
    }
    $localTools = Join-Path $projectRoot 'tools\print-server.py'
    if ($pythonCommand -and (Test-Path -LiteralPath $localTools -PathType Leaf)) {
        $binary = $pythonCommand.Source
        $serverArguments = $pythonPrefix + @(('"{0}"' -f $localTools), '--port', "$previewPort")
    } else {
        $fallback = Join-Path $projectRoot 'tools\classroom-server.ps1'
        if (-not (Test-Path -LiteralPath $fallback)) { throw 'The classroom server is missing.' }
        Write-Host 'Classroom preview: recorded examples, no live slicing or online AI.'
        $binary = (Get-Command powershell.exe).Source
        $serverArguments = @('-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-File',('"{0}"' -f $fallback),'-Port',"$previewPort")
    }
    $serverProcess = Start-Process -FilePath $binary -ArgumentList $serverArguments `
        -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if ($serverProcess.HasExited) { throw 'The local preview server exited before it was ready.' }
        if (Test-ExpectedPreview) { $ready = $true; break }
        Start-Sleep -Milliseconds 200
    }
    if (-not $ready) { throw 'The local preview did not become available.' }

    Write-Host "Local preview: $pageUrl"
    Write-Host "Serving: $webRoot"
    if (-not $NoOpen) { Start-Process -FilePath $pageUrl }
    Read-Host 'Press Enter to stop this preview server' | Out-Null
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    # Stop only the child process started by this invocation; never an existing service.
    if ($serverProcess -and -not $serverProcess.HasExited) {
        Stop-Process -Id $serverProcess.Id -ErrorAction SilentlyContinue
    }
}
