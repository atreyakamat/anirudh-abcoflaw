#!/usr/bin/env bash
# Runs inside the emulator step of .github/workflows/android-app.yml.
set -euo pipefail
adb install -r "$1"
# Slow emulators drop taps while windows are still moving.
for scale in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global "$scale" 0; done
adb logcat -c
mkdir -p maestro-output
status=0
for flow in native/.maestro/0*.yaml; do
  maestro test --debug-output maestro-output/debug --test-output-dir maestro-output "$flow" || { status=1; break; }
done
adb logcat -d -s ReactNativeJS:V AndroidRuntime:E > maestro-output/logcat.txt || true
adb exec-out screencap -p > maestro-output/last-screen.png || true
exit $status
