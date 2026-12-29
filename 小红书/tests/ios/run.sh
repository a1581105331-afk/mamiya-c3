#!/bin/bash
# Launch our own disposable test target in an isolated CoreSimulator set.
set -eu
cd "$(dirname "$0")/../.."
: "${XR:?specify a test output directory}" "${SET:?specify an isolated Simulator device set}"
device="${1:-17}"
id="$(cat "$XR/$device.uuid")"
app="$XR/C3Check.app"
dest="$XR/${LABEL:-ios}-$device"
archive="${ARCHIVE:-Mamiya-C3-E100.zip}"
idApp=me.elio2026.c3.localcheck
sim() { xcrun simctl --set "$SET" "$@"; }
mkdir -p "$app" "$dest"
if [[ ! -e "$app/C3Check" || tests/ios/Runner.swift -nt "$app/C3Check" ]]; then
  xcrun --sdk iphonesimulator swiftc -parse-as-library -target arm64-apple-ios18.0-simulator -sdk "$(xcrun --sdk iphonesimulator --show-sdk-path)" tests/ios/Runner.swift -o "$app/C3Check"
fi
cp tests/ios/Info.plist "$app/"
if [[ ! -s "$XR/chart.heic" || tests/ios/Orientation.swift -nt "$XR/chart.heic" ]]; then swift tests/ios/Orientation.swift "$XR";fi
{
 printf 'window.shortMedia=%s;\n' "${MEDIA_ONLY:-false}"
 printf 'window.chartHEIC="%s";\n' "$(base64 -i "$XR/chart.heic")"
 printf 'window.chartJPEG="%s";\n' "$(base64 -i "$XR/chart.jpeg")"
 if [[ "${FINDER_BENCH:-}" == 1 ]];then cat tests/ios/finder.js
 elif [[ "${CAPTURE_BENCH:-}" == 1 ]];then cat tests/ios/capture.js
 elif [[ "${BENCH:-}" == 1 ]];then cat tests/ios/benchmark.js;else cat tests/ios/{media,flow}.js;fi
} > "$app/flow.js"
if [[ -d "$app/release" ]];then mv "$app/release" "$(mktemp -d "$XR/earlier.XXXXXX")/release";fi
unzip -oq "$archive" -d "$app/release"
codesign --force --sign - "$app"
sim bootstatus "$id" -b >/dev/null
sim install "$id" "$app"
doc="$(sim get_app_container "$id" "$idApp" data)/Documents"
if [[ -e "$doc/progress.json" || -e "$doc/error.json" || -e "$doc/done.json" ]]; then
  tmp="$(mktemp -d "$XR/previous.XXXXXX")"
  find "$doc" -maxdepth 1 -type f \( -name '*.json' -o -name 'snap-*.png' \) -exec mv {} "$tmp/" \;
fi
sim launch --terminate-running-process "$id" "$idApp"
for ((i=0;i<130;i++)); do
  if [[ -s "$doc/done.json" || -s "$doc/error.json" ]]; then break; fi
  sleep 1
done
if [[ -e "$dest/progress.json" || -e "$dest/error.json" || -e "$dest/done.json" ]];then mv "$dest" "$(mktemp -d "$XR/earlier.XXXXXX")/results";mkdir -p "$dest";fi
cp "$doc"/* "$dest/"
shasum -a 256 "$archive" > "$dest/zip.sha256"
sim terminate "$id" "$idApp" || true
if [[ -e "$doc/error.json" ]];then cat "$doc/error.json";exit 1;fi
test -s "$doc/done.json"
if [[ "${FINDER_BENCH:-}" == 1 ]];then
  node -e 'console.log(require(process.argv[1]).value)' "$doc/done.json"
  exit
fi
if [[ "${CAPTURE_BENCH:-}" == 1 ]];then
  node -e 'const {still,live}=require(process.argv[1]).value;console.log({still,live})' "$doc/done.json"
  exit
fi
if [[ "${BENCH:-}" == 1 ]];then
  node -e 'const {legacy,ready,longest,n,stage}=require(process.argv[1]).value;console.log({legacy,ready,longest,n,stage})' "$doc/done.json"
  exit
fi
node -e 'const d=require(process.argv[1]).value;console.log(d.screen,d.safe,d.first,d.ms,d.slides?.slice(0,3),d.webgl,d.slideSize,d.contact,d.integratedPixels)' "$doc/done.json"
