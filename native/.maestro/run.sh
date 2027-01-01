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
# Large enough to still hold the first start when a later one fails.
adb logcat -G 16M
adb logcat -c
mkdir -p maestro-output
status=0
for flow in native/.maestro/0*.yaml native/.maestro/store.yaml; do
  # Done here and not by Maestro: when it wipes the data and starts the app in one go, Android sometimes keeps the
  # stopped app's empty window in front and starts nothing.
  if [[ "$flow" =~ (01-demo|02-client|store)\.yaml$ ]]; then
    adb shell pm clear com.abcoflaw.app
    adb shell input keyevent KEYCODE_HOME
    sleep 3
  fi
  if [[ "$flow" == *04-office.yaml ]]; then
    curl -fsS -o /dev/null http://localhost:3001/api/v1/contact -H 'Content-Type: application/json' \
      -d '{"name":"Kavita Test","email":"kavita@example.com","phone":"9800000001","message":"Please check my sale deed"}'
  fi
  maestro test --debug-output maestro-output/debug --test-output-dir maestro-output "$flow" || {
    status=1
    echo "In front when $flow stopped:"
    adb shell dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity" | head -3 || true
    adb logcat -d -t 400 ActivityManager:I ActivityTaskManager:I AndroidRuntime:E ReactNativeJS:V '*:S' | tail -n 25 || true
  }
done
# Google Play refuses pictures more than twice as tall as they are wide.
mkdir -p maestro-output/google-play
find maestro-output -name 'store-*.png' -not -path '*/google-play/*' -exec sh -c 'convert "$1" -background "#0F172A" -gravity center -extent 1200x2400 "maestro-output/google-play/$(basename "$1")"' _ {} \; || true
adb logcat -d -s ReactNativeJS:V AndroidRuntime:E > maestro-output/logcat.txt || true
adb exec-out screencap -p > maestro-output/last-screen.png || true
if [ "$status" -ne 0 ]; then
  echo "What was on the screen when it stopped:"
  maestro hierarchy 2>/dev/null | grep -oE '"(text|accessibilityText|resource-id)" : "[^"]+"' | sort -u | head -80 || true
  tail -n 60 maestro-output/logcat.txt
fi
exit $status
