#!/usr/bin/env bash
# Sync the project version across all manifests.
# src-tauri/Cargo.toml is the single source of truth; this writes the same
# version into package.json and tauri.conf.json, then refreshes Cargo.lock.
#   usage: scripts/sync-version.sh        (no args: echo current version)
#   usage: scripts/sync-version.sh check  (exit 1 if manifests disagree)
set -euo pipefail

cd "$(dirname "$0")/.."

VERSION=$(sed -n 's/^version = "\(.*\)"/\1/p' src-tauri/Cargo.toml | head -1)
if [ -z "$VERSION" ]; then
    echo "error: could not read version from src-tauri/Cargo.toml" >&2
    exit 1
fi

if [ "${1:-}" = "check" ]; then
    PKG=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' package.json | head -1)
    CONF=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' src-tauri/tauri.conf.json | head -1)
    if [ "$VERSION" != "$PKG" ] || [ "$VERSION" != "$CONF" ]; then
        echo "version mismatch: Cargo.toml=$VERSION package.json=$PKG tauri.conf.json=$CONF" >&2
        exit 1
    fi
    echo "all manifests agree: $VERSION"
    exit 0
fi

sed -i 's/"version": "[^"]*"/"version": "'"$VERSION"'"/' package.json
sed -i 's/"version": "[^"]*"/"version": "'"$VERSION"'"/' src-tauri/tauri.conf.json
(cd src-tauri && cargo check -q 2>/dev/null)
# Keep the release updater's target marker after Cargo rewrites its lockfile.
sed -i '/^name = "cadence"$/ { n; s/^version = "\([^"]*\)"$/version = "\1" # x-release-please-version/; }' src-tauri/Cargo.lock

echo "version synced: $VERSION (Cargo.toml, package.json, tauri.conf.json, Cargo.lock)"
