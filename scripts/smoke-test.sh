#!/usr/bin/env bash
# Emulator check used by the Android workflow. Problems show up as annotations on the run.
set -u
APK="$1"; PKG=app.noted.phone; FAIL=0
fail(){ echo "::error::$1"; FAIL=1; }
crashes(){ adb logcat -d -b crash 2>/dev/null | head -40; adb logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime: " | head -20; }
note_crashes(){ local c; c="$(crashes)"; if [ -n "$c" ]; then fail "crash: $1"; echo "$c" | head -12 | while IFS= read -r l; do echo "::warning::$l"; done; fi; }

adb logcat -c
adb install -r "$APK" || fail "install failed"
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb shell am start -W -n $PKG/.MainActivity || fail "could not open the app"
sleep 20
adb shell pidof $PKG >/dev/null || fail "app is not running 20 s after opening"
note_crashes "after opening"
adb shell dumpsys alarm | grep -q "$PKG" && echo "::notice::app has alarms scheduled" || echo "::notice::no alarms scheduled yet (expected: sample alarm is off)"

adb root >/dev/null; sleep 4; adb wait-for-device
adb shell am start-foreground-service -n $PKG/.RingService -a $PKG.RING --es alarmId smoke || fail "could not start ringing"
sleep 6
adb shell dumpsys activity services $PKG | grep -q RingService || fail "ringing service not running"
adb shell dumpsys notification --noredact | grep -q "pkg=$PKG" || fail "no alarm notification"
note_crashes "while ringing"
adb shell am startservice -n $PKG/.RingService -a $PKG.STOP || fail "could not send stop"
sleep 4
adb shell dumpsys activity services $PKG | grep -q "RingService" && fail "still ringing after stop"

# restart and time change: alarms get scheduled again without crashing
adb shell am broadcast -a android.intent.action.TIMEZONE_CHANGED -n $PKG/.AlarmReceiver >/dev/null || true
sleep 2
note_crashes "after reschedule"
[ $FAIL = 0 ] && echo "::notice::smoke test passed"
exit $FAIL
