# VoiceLabs setup script for Windows PowerShell
$ErrorActionPreference = "Stop"

$ScriptDir   = Split-Path -Parent $MyInvocation.MyCommand.Definition
$ModelsDir   = Join-Path $ScriptDir "models"
$PiperExe    = Join-Path $ScriptDir "piper.exe"
$PiperRelease = "2023.11.14-2"
$HFBase      = "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0"

function Download-File {
    param($Url, $Dest)
    Write-Host "Downloading $([System.IO.Path]::GetFileName($Dest))..."
    Invoke-WebRequest -Uri $Url -OutFile $Dest -UseBasicParsing
    Write-Host "Done: $([System.IO.Path]::GetFileName($Dest))"
}

# ── Piper binary ──────────────────────────────────────────────────────────────
if (Test-Path $PiperExe) {
    Write-Host "Piper already exists — skipping"
} else {
    $Archive    = "piper_windows_amd64.zip"
    $ArchiveUrl = "https://github.com/rhasspy/piper/releases/download/$PiperRelease/$Archive"
    $TmpDir     = Join-Path $env:TEMP "voicelabs_piper_$([System.Guid]::NewGuid().ToString('N'))"
    $TmpZip     = Join-Path $TmpDir $Archive

    New-Item -ItemType Directory -Path $TmpDir | Out-Null
    Download-File $ArchiveUrl $TmpZip

    Write-Host "Extracting Piper..."
    Expand-Archive -Path $TmpZip -DestinationPath $TmpDir -Force

    # Archive extracts to piper\ — copy all files (exe + DLLs) to engine\
    $ExtractedDir = Join-Path $TmpDir "piper"
    Copy-Item "$ExtractedDir\*" $ScriptDir -Recurse -Force

    Remove-Item $TmpDir -Recurse -Force
    Write-Host "Piper downloaded"
}

# ── Models ────────────────────────────────────────────────────────────────────
if (-not (Test-Path $ModelsDir)) {
    New-Item -ItemType Directory -Path $ModelsDir | Out-Null
}

function Download-Model {
    param($Name, $Url)
    $Dest = Join-Path $ModelsDir $Name
    if (Test-Path $Dest) {
        Write-Host "$Name already exists — skipping"
    } else {
        Download-File $Url $Dest
    }
}

# English voice
Download-Model "en_US-lessac-medium.onnx"      "$HFBase/en/en_US/lessac/medium/en_US-lessac-medium.onnx"
Download-Model "en_US-lessac-medium.onnx.json" "$HFBase/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json"

# Bangla voice — try medium, fall back to low
$BnModel = "bn_BD-multi-medium"
$BnPath  = "bn/bn_BD/multi/medium"
try {
    Invoke-WebRequest -Uri "$HFBase/bn/bn_BD/multi/medium/bn_BD-multi-medium.onnx" -Method Head -UseBasicParsing | Out-Null
} catch {
    Write-Host "bn_BD-multi-medium not found, trying bn_BD-multi-low..."
    $BnModel = "bn_BD-multi-low"
    $BnPath  = "bn/bn_BD/multi/low"
}

Download-Model "$BnModel.onnx"      "$HFBase/$BnPath/$BnModel.onnx"
Download-Model "$BnModel.onnx.json" "$HFBase/$BnPath/$BnModel.onnx.json"

$BnModel | Out-File -FilePath (Join-Path $ModelsDir ".bn_model") -NoNewline -Encoding utf8

Write-Host ""
Write-Host "Setup complete! Run: npm run dev"
