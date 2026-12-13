#!/usr/bin/env bash
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
LOAD_TEST_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
RUNTIME_DIR="$LOAD_TEST_DIR/.runtime"
VERSION="1.8.3"
ARCHIVE_DIR="$RUNTIME_DIR/k6-v${VERSION}"

case "$(uname -m)" in
  x86_64) K6_ARCH=amd64 ;;
  aarch64|arm64) K6_ARCH=arm64 ;;
  *) printf 'Unsupported host architecture for the pinned k6 binary: %s\n' "$(uname -m)" >&2; exit 1 ;;
esac

require_command() {
  command -v "$1" >/dev/null 2>&1 || { printf 'Required command not found: %s\n' "$1" >&2; exit 1; }
}

require_command curl
require_command sha256sum
require_command tar
mkdir -p "$RUNTIME_DIR/downloads" "$ARCHIVE_DIR/bin"

archive="k6-v${VERSION}-linux-${K6_ARCH}.tar.gz"
base_url="https://github.com/grafana/k6/releases/download/v${VERSION}"
curl -L --fail --show-error "$base_url/$archive" -o "$RUNTIME_DIR/downloads/$archive"
curl -L --fail --show-error "$base_url/k6-v${VERSION}-checksums.txt" -o "$RUNTIME_DIR/downloads/checksums.txt"
(cd "$RUNTIME_DIR/downloads" && grep " $archive$" "checksums.txt" | sha256sum --check --status)
tar -xzf "$RUNTIME_DIR/downloads/$archive" --strip-components=1 -C "$ARCHIVE_DIR/bin"
chmod 755 "$ARCHIVE_DIR/bin/k6"
printf 'Installed verified k6 v%s at %s\n' "$VERSION" "$ARCHIVE_DIR/bin/k6"
"$ARCHIVE_DIR/bin/k6" version
