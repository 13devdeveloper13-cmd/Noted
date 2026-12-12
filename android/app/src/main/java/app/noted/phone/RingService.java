package app.noted.phone;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import org.json.JSONException;
import org.json.JSONObject;

/** Plays the phone's alarm sound, vibrates and shows a full-screen alarm until Stop or Snooze. */
public class RingService extends Service {
    static final String ACTION_RING = "app.noted.phone.RING";
    static final String ACTION_STOP = "app.noted.phone.STOP";       // Stop pressed on the notification
    static final String ACTION_SNOOZE = "app.noted.phone.SNOOZE";   // Snooze pressed on the notification
    static final String ACTION_DISMISS = "app.noted.phone.DISMISS"; // the app handled it, just go quiet
    static final String ACTION_MUTE = "app.noted.phone.MUTE";       // the open app plays its own sound mix
    static final String CHANNEL = "noted_alarms_v1";
    static final int NOTIF_ID = 4711;
    static final long MAX_RING_MS = 10 * 60_000;

    /** The alarm ringing right now, or null. Read by the plugin. */
    static volatile String ringingId = null;

    private MediaPlayer player;
    private Vibrator vibrator;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable timeout = this::quiet;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        String id = intent != null ? intent.getStringExtra(AlarmStore.EXTRA_ID) : null;
        if (ACTION_RING.equals(action) && id != null) {
            ring(id);
        } else if (ACTION_MUTE.equals(action)) {
            if (ringingId != null) stopPlayer();
            else quiet();
        } else if (ACTION_STOP.equals(action)) {
            String rid = id != null ? id : ringingId;
            if (rid != null) {
                AlarmStore.addEvent(this, "stop", rid, System.currentTimeMillis());
                JSONObject a = AlarmStore.find(this, rid);
                if (a != null) {
                    try { a.put("snoozeAt", 0); } catch (JSONException ignored) {}
                    AlarmStore.put(this, a);
                }
                AlarmStore.scheduleAll(this);
            }
            quiet();
        } else if (ACTION_SNOOZE.equals(action)) {
            String rid = id != null ? id : ringingId;
            if (rid != null) {
                JSONObject a = AlarmStore.find(this, rid);
                int mins = a != null ? a.optInt("snooze", 9) : 9;
                long at = System.currentTimeMillis() + mins * 60_000L;
                if (a != null) {
                    try { a.put("snoozeAt", at); a.put("on", true); } catch (JSONException ignored) {}
                    AlarmStore.put(this, a);
                }
                AlarmStore.addEvent(this, "snooze", rid, at);
                AlarmStore.scheduleAll(this);
            }
            quiet();
        } else {
            // dismiss, or restarted with nothing to do
            if (ringingId == null && !ACTION_DISMISS.equals(action)) {
                startForegroundCompat(buildNotification(null, "Noted.", ""));
            }
            quiet();
        }
        return START_NOT_STICKY;
    }

    private void ring(String id) {
        JSONObject a = AlarmStore.find(this, id);
        String label = a != null && !a.optString("label").isEmpty() ? a.optString("label") : "Alarm";
        String body = a != null ? a.optString("body") : "";
        boolean vib = a == null || a.optBoolean("vib", true);

        stopSound();
        ringingId = id;
        startForegroundCompat(buildNotification(id, label, body));
        startSound();
        if (vib) startVibration();
        handler.removeCallbacks(timeout);
        handler.postDelayed(timeout, MAX_RING_MS);
        NotedAlarmPlugin.notifyRing(id);
    }

    private void startForegroundCompat(Notification n) {
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Alarms", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Ringing alarms and reminders");
        ch.setSound(null, null); // the service plays the sound itself
        ch.enableVibration(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    private PendingIntent servicePI(String action, String id, int code) {
        Intent i = new Intent(this, RingService.class).setAction(action);
        if (id != null) i.putExtra(AlarmStore.EXTRA_ID, id);
        return PendingIntent.getService(this, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification buildNotification(String id, String label, String body) {
        ensureChannel(this);
        Intent open = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(MainActivity.EXTRA_RING, id);
        PendingIntent openPI = PendingIntent.getActivity(this, 2, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_alarm)
            .setContentTitle(label)
            .setContentText(body == null || body.isEmpty() ? "Tap to open" : body)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(openPI);
        if (id != null) {
            b.setFullScreenIntent(openPI, true)
             .addAction(0, "Snooze", servicePI(ACTION_SNOOZE, id, 3))
             .addAction(0, "Stop", servicePI(ACTION_STOP, id, 4));
        }
        return b.build();
    }

    private void startSound() {
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        Uri[] tries = {
            RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM),
            Settings.System.DEFAULT_ALARM_ALERT_URI,
            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        };
        for (Uri u : tries) {
            if (u == null) continue;
            try {
                MediaPlayer mp = new MediaPlayer();
                mp.setAudioAttributes(attrs);
                mp.setDataSource(this, u);
                mp.setLooping(true);
                mp.prepare();
                mp.start();
                player = mp;
                return;
            } catch (Exception e) {
                // try the next sound
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void startVibration() {
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            vibrator = vm.getDefaultVibrator();
        } else {
            vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        }
        if (vibrator == null || !vibrator.hasVibrator()) return;
        long[] pattern = {0, 500, 400, 500, 1200};
        AudioAttributes attrs = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build();
        vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0), attrs);
    }

    private void stopPlayer() {
        if (player != null) {
            try { player.stop(); } catch (Exception ignored) {}
            player.release();
            player = null;
        }
    }

    private void stopSound() {
        stopPlayer();
        if (vibrator != null) { vibrator.cancel(); vibrator = null; }
    }

    private void quiet() {
        handler.removeCallbacks(timeout);
        stopSound();
        String was = ringingId;
        ringingId = null;
        if (was != null) NotedAlarmPlugin.notifyQuiet(was);
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(timeout);
        stopSound();
        ringingId = null;
        super.onDestroy();
    }
}
