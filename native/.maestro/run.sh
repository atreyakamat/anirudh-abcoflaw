#!/usr/bin/env bash
# Runs inside the emulator step of .github/workflows/android-app.yml.
set -euo pipefail
adb install -r "$1"
# Slow emulators drop taps while windows are still moving.
for scale in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global "$scale" 0; done
# A busy emulator can put "isn't responding" boxes of its own over the app.
adb shell settings put global hide_error_dialogs 1
# The first start after installing is slow; do it before the clock starts running.
adb shell monkey -p com.abcoflaw.app -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 25
printf '%%PDF-1.4\n%%%%EOF\n' > /tmp/emulator-test.pdf
adb push /tmp/emulator-test.pdf /sdcard/Download/ >/dev/null
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/emulator-test.pdf >/dev/null
adb logcat -c
mkdir -p maestro-output
status=0
for flow in native/.maestro/0*.yaml; do
  maestro test --debug-output maestro-output/debug --test-output-dir maestro-output "$flow" || status=1
done
adb logcat -d -s ReactNativeJS:V AndroidRuntime:E > maestro-output/logcat.txt || true
adb exec-out screencap -p > maestro-output/last-screen.png || true
if [ "$status" -ne 0 ]; then
  echo "What was on the screen when it stopped:"
  maestro hierarchy 2>/dev/null | grep -oE '"(text|accessibilityText|resource-id)" : "[^"]+"' | sort -u | head -80 || true
  tail -n 60 maestro-output/logcat.txt
fi
# TEMPORARY while the flows are being written: small copies of the screens in the log.
command -v convert >/dev/null || sudo apt-get install -y -qq imagemagick >/dev/null
find maestro-output -name '*.png' | sort | while read -r shot; do
  echo "SHOT $(basename "$shot") $(convert "$shot" -resize 360x -quality 50 jpg:- | base64 -w0)"
done
exit $status
