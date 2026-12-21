package app.noted.phone;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Keeps the alarms the web app sent us and schedules each one with AlarmManager,
 * so they ring even when the app is closed or the phone was restarted.
 * Each alarm: {id, time:"HH:MM", days:[0..6, Sun=0], snoozeAt:ms, label, body, snooze:min, vib:bool}
 */
public final class AlarmStore {
    static final String PREFS = "noted_alarms";
    static final String ACTION_FIRE = "app.noted.phone.FIRE";
    static final String EXTRA_ID = "alarmId";

    private AlarmStore() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized JSONArray load(Context c) {
        try {
            return new JSONArray(prefs(c).getString("alarms", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    static synchronized void saveAll(Context c, JSONArray list) {
        prefs(c).edit().putString("alarms", list.toString()).apply();
    }

    static JSONObject find(Context c, String id) {
        JSONArray l = load(c);
        for (int i = 0; i < l.length(); i++) {
            JSONObject a = l.optJSONObject(i);
            if (a != null && id.equals(a.optString("id"))) return a;
        }
        return null;
    }

    static synchronized void put(Context c, JSONObject alarm) {
        JSONArray l = load(c), out = new JSONArray();
        String id = alarm.optString("id");
        boolean found = false;
        for (int i = 0; i < l.length(); i++) {
            JSONObject a = l.optJSONObject(i);
            if (a == null) continue;
            if (id.equals(a.optString("id"))) { out.put(alarm); found = true; } else out.put(a);
        }
        if (!found) out.put(alarm);
        saveAll(c, out);
    }

    static synchronized void remove(Context c, String id) {
        JSONArray l = load(c), out = new JSONArray();
        for (int i = 0; i < l.length(); i++) {
            JSONObject a = l.optJSONObject(i);
            if (a != null && !id.equals(a.optString("id"))) out.put(a);
        }
        saveAll(c, out);
    }

    /** Same rule as nextAt() in js/alarms.js. */
    static long nextAt(JSONObject a, long from) {
        long snz = a.optLong("snoozeAt", 0);
        if (snz > from) return snz;
        String[] hm = a.optString("time", "07:00").split(":");
        int h, m;
        try { h = Integer.parseInt(hm[0]); m = Integer.parseInt(hm[1]); } catch (Exception e) { return 0; }
        JSONArray days = a.optJSONArray("days");
        for (int i = 0; i < 8; i++) {
            Calendar d = Calendar.getInstance();
            d.setTimeInMillis(from);
            d.add(Calendar.DAY_OF_MONTH, i);
            d.set(Calendar.HOUR_OF_DAY, h);
            d.set(Calendar.MINUTE, m);
            d.set(Calendar.SECOND, 0);
            d.set(Calendar.MILLISECOND, 0);
            if (d.getTimeInMillis() <= from) continue;
            int dow = d.get(Calendar.DAY_OF_WEEK) - 1;
            if (days == null || days.length() == 0 || contains(days, dow)) return d.getTimeInMillis();
        }
        return 0;
    }

    private static boolean contains(JSONArray arr, int v) {
        for (int i = 0; i < arr.length(); i++) if (arr.optInt(i, -1) == v) return true;
        return false;
    }

    private static PendingIntent firePI(Context c, String id) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(ACTION_FIRE).putExtra(EXTRA_ID, id);
        return PendingIntent.getBroadcast(c, id.hashCode(), i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static boolean canExact(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        return Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
    }

    /** Cancel everything we scheduled before, then schedule the next ring of each alarm. */
    static synchronized void scheduleAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        SharedPreferences p = prefs(c);
        try {
            JSONArray old = new JSONArray(p.getString("scheduled", "[]"));
            for (int i = 0; i < old.length(); i++) am.cancel(firePI(c, old.optString(i)));
        } catch (JSONException ignored) {}

        JSONArray list = load(c), scheduled = new JSONArray();
        long now = System.currentTimeMillis(), soonest = 0;
        for (int i = 0; i < list.length(); i++) {
            JSONObject a = list.optJSONObject(i);
            if (a == null || !a.optBoolean("on", true)) continue;
            long at = nextAt(a, now);
            if (at <= 0) continue;
            String id = a.optString("id");
            PendingIntent pi = firePI(c, id);
            try {
                if (canExact(c)) {
                    Intent show = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    PendingIntent showPI = PendingIntent.getActivity(c, 1, show,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                    am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showPI), pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                }
                scheduled.put(id);
                if (soonest == 0 || at < soonest) soonest = at;
            } catch (SecurityException e) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                scheduled.put(id);
            }
        }
        p.edit().putString("scheduled", scheduled.toString()).putLong("soonest", soonest).apply();
    }

    /* ---- events the web app picks up next time it opens (stop/snooze pressed on the notification) ---- */

    static synchronized void addEvent(Context c, String type, String id, long at) {
        SharedPreferences p = prefs(c);
        try {
            JSONArray ev = new JSONArray(p.getString("events", "[]"));
            JSONObject e = new JSONObject().put("type", type).put("id", id).put("at", at)
                .put("t", System.currentTimeMillis());
            ev.put(e);
            p.edit().putString("events", ev.toString()).apply();
        } catch (JSONException ignored) {}
    }

    static synchronized JSONArray takeEvents(Context c) {
        SharedPreferences p = prefs(c);
        JSONArray ev;
        try { ev = new JSONArray(p.getString("events", "[]")); } catch (JSONException e) { ev = new JSONArray(); }
        p.edit().putString("events", "[]").apply();
        return ev;
    }
}
