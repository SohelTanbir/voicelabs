#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MODELS_DIR="$SCRIPT_DIR/models"
PIPER_DIR="$SCRIPT_DIR"
PIPER_RELEASE="2023.11.14-2"
HF_BASE="https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0"

# ── Detect OS and arch ────────────────────────────────────────────────────────
OS="$(uname -s)"
ARCH="$(uname -m)"

# Detect Windows via Git Bash / MSYS / Cygwin
if [[ "$OS" == MINGW* ]] || [[ "$OS" == MSYS* ]] || [[ "$OS" == CYGWIN* ]]; then
  PIPER_ARCHIVE="piper_windows_amd64.zip"
  PIPER_BIN="$PIPER_DIR/piper.exe"
  IS_WINDOWS=1
elif [[ "$OS" == "Darwin" ]]; then
  if [[ "$ARCH" == "arm64" ]]; then
    PIPER_ARCHIVE="piper_macos_aarch64.tar.gz"
  else
    PIPER_ARCHIVE="piper_macos_x86_64.tar.gz"
  fi
  PIPER_BIN="$PIPER_DIR/piper"
  IS_WINDOWS=0
elif [[ "$OS" == "Linux" ]]; then
  PIPER_ARCHIVE="piper_linux_x86_64.tar.gz"
  PIPER_BIN="$PIPER_DIR/piper"
  IS_WINDOWS=0
else
  echo "Unsupported OS: $OS"
  exit 1
fi

# ── Download Piper binary ─────────────────────────────────────────────────────
if [[ -f "$PIPER_BIN" ]]; then
  echo "Piper binary already exists — skipping"
else
  echo "Downloading Piper ($PIPER_ARCHIVE)..."
  PIPER_URL="https://github.com/rhasspy/piper/releases/download/${PIPER_RELEASE}/${PIPER_ARCHIVE}"
  TMP_DIR="$(mktemp -d)"

  curl -L --progress-bar "$PIPER_URL" -o "$TMP_DIR/$PIPER_ARCHIVE"

  if [[ $IS_WINDOWS -eq 1 ]]; then
    # Windows zip — extract all DLLs + exe alongside each other
    unzip -q "$TMP_DIR/$PIPER_ARCHIVE" -d "$TMP_DIR"
    # Archive extracts to piper/ subdir — copy everything to engine/
    cp -r "$TMP_DIR/piper/." "$PIPER_DIR/"
  else
    # Unix tarball — extract everything (binary + espeak-ng-data)
    tar -xzf "$TMP_DIR/$PIPER_ARCHIVE" -C "$TMP_DIR"
    cp -r "$TMP_DIR/piper/." "$PIPER_DIR/"
    chmod +x "$PIPER_BIN"
  fi

  rm -rf "$TMP_DIR"
  echo "Piper downloaded"
fi

# ── Download models ───────────────────────────────────────────────────────────
download_model() {
  local NAME="$1"
  local URL="$2"
  local DEST="$MODELS_DIR/$NAME"
  if [[ -f "$DEST" ]]; then
    echo "$NAME already exists — skipping"
  else
    echo "Downloading $NAME..."
    curl -L --progress-bar "$URL" -o "$DEST"
    echo "$NAME downloaded"
  fi
}

mkdir -p "$MODELS_DIR"

# English voice
download_model "en_US-lessac-medium.onnx" \
  "$HF_BASE/en/en_US/lessac/medium/en_US-lessac-medium.onnx"

download_model "en_US-lessac-medium.onnx.json" \
  "$HF_BASE/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json"

# Bangla voice — try medium first, fall back to low
BN_MODEL="bn_BD-multi-medium"
if ! curl -fsS --head "$HF_BASE/bn/bn_BD/multi/medium/bn_BD-multi-medium.onnx" > /dev/null 2>&1; then
  echo "bn_BD-multi-medium not found, trying bn_BD-multi-low..."
  BN_MODEL="bn_BD-multi-low"
  BN_PATH="bn/bn_BD/multi/low"
else
  BN_PATH="bn/bn_BD/multi/medium"
fi

download_model "${BN_MODEL}.onnx"      "$HF_BASE/$BN_PATH/${BN_MODEL}.onnx"
download_model "${BN_MODEL}.onnx.json" "$HF_BASE/$BN_PATH/${BN_MODEL}.onnx.json"

echo "$BN_MODEL" > "$MODELS_DIR/.bn_model"

echo ""
echo "Setup complete! Run: npm run dev"
