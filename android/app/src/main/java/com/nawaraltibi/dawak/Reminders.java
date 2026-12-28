package com.nawaraltibi.dawak;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import android.widget.Toast;
import androidx.core.app.NotificationCompat;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Rings with the app closed. The web side works out what is due and when (src/lib/remind.ts) and hands over the whole
 * list; this keeps it and sets one exact alarm, for whatever comes next: a dose, the next ring of one nobody answered,
 * or the end of a loud one. What is pressed on a notification is kept as an answer until the app reads it.
 */
public class Reminders extends BroadcastReceiver {

    static final String TAKE = "com.nawaraltibi.dawak.TAKE";
    static final String SKIP = "com.nawaraltibi.dawak.SKIP";
    static final String LATER = "com.nawaraltibi.dawak.LATER";
    private static final String DOSES = "doses";
    private static final String STRONG = "strong";
    private static final String BOX = "box";
    /** Found late (the phone was off): a dose is still worth telling for this long. The same as OPEN in remind.ts. */
    private static final long OPEN = 6 * 60 * 60 * 1000L;
    private static final long LOUD = 60 * 1000L;
    private static final long NEVER = Long.MAX_VALUE;

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("reminders", Context.MODE_PRIVATE);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        String what = String.valueOf(intent.getAction());
        String id = intent.getStringExtra("id");
        if (id != null && what.equals(TAKE)) answer(c, id, "t");
        else if (id != null && what.equals(SKIP)) answer(c, id, "k");
        else if (id != null && what.equals(LATER)) later(c, id);
        else ring(c);
    }

    /** Takes a new list. A notification whose dose is no longer in it was answered in the app, so it goes. */
    static synchronized void replace(Context c, String alarms, int again, int times, String later) {
        long now = System.currentTimeMillis();
        try {
            JSONArray was = list(c);
            Set<String> stays = new HashSet<>();
            JSONArray next = new JSONArray(alarms);
            for (int i = 0; i < next.length(); i++) stays.add(next.getJSONObject(i).getString("id"));
            for (int i = 0; i < was.length(); i++) {
                JSONObject a = was.getJSONObject(i);
                if (a.getLong("at") <= now && a.getJSONArray("doses").length() > 0 && !stays.contains(a.getString("id"))) bar(c).cancel(a.getString("id"), 0);
            }
        } catch (JSONException e) {
            // the old list was unreadable; the new one takes its place
        }
        prefs(c).edit().putString("alarms", alarms).putInt("again", Math.max(1, again)).putInt("times", times).putString("later", later).commit();
        ring(c);
    }

    private static NotificationManager bar(Context c) {
        return c.getSystemService(NotificationManager.class);
    }

    private static boolean onScreen(Context c, String id) {
        for (StatusBarNotification n : bar(c).getActiveNotifications()) if (id.equals(n.getTag())) return true;
        return false;
    }

    private static JSONArray list(Context c) throws JSONException {
        return new JSONArray(prefs(c).getString("alarms", "[]"));
    }

    /** For each alarm that has rung: `next` (when it rings again, or -1), `n` (rings so far) and `hush` (when a loud one stops). */
    private static JSONObject rung(Context c) {
        try {
            return new JSONObject(prefs(c).getString("rung", "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static synchronized void ring(Context c) {
        long now = System.currentTimeMillis();
        long again = prefs(c).getInt("again", 10) * 60_000L;
        int times = prefs(c).getInt("times", 3);
        long wake = NEVER;
        boolean loud = false;
        JSONObject rung = rung(c);
        List<JSONObject> loudNow = new ArrayList<>();
        List<JSONObject> quietNow = new ArrayList<>();
        try {
            JSONArray list = list(c);
            Set<String> known = new HashSet<>();
            for (int i = 0; i < list.length(); i++) {
                JSONObject a = list.getJSONObject(i);
                String id = a.getString("id");
                long at = a.getLong("at");
                known.add(id);
                boolean dose = a.getJSONArray("doses").length() > 0;
                boolean strong = a.optBoolean("strong");
                if (at > now) {
                    if (at < wake) { wake = at; loud = strong; }
                    continue;
                }
                JSONObject s = rung.optJSONObject(id);
                if (s == null) {
                    if (now - at > OPEN) continue;
                    s = new JSONObject().put("next", at).put("n", 0).put("hush", 0);
                    rung.put(id, s);
                    settle(c, list, a, rung);
                }
                long next = s.getLong("next");
                if (next > 0 && next <= now) {
                    int n = s.getInt("n") + 1;
                    (strong ? loudNow : quietNow).add(a);
                    next = dose && n <= times && now - at < OPEN ? now + again : -1;
                    s.put("n", n).put("next", next).put("hush", strong ? now + LOUD : 0);
                }
                long hush = s.getLong("hush");
                if (hush > 0 && hush <= now) {
                    if (onScreen(c, id)) show(c, a, false); // swiped away: it stays away
                    s.put("hush", hush = 0);
                }
                if (next > 0 && next < wake) { wake = next; loud = strong; }
                if (hush > 0 && hush < wake) { wake = hush; loud = true; }
            }
            // Of two at the same moment Android plays only the first, so the loud ones go before the rest.
            for (JSONObject a : loudNow) show(c, a, true);
            for (JSONObject a : quietNow) show(c, a, false);
            for (Iterator<String> i = rung.keys(); i.hasNext(); ) if (!known.contains(i.next())) i.remove();
            prefs(c).edit().putString("rung", rung.toString()).commit();
        } catch (JSONException e) {
            prefs(c).edit().remove("alarms").remove("rung").commit(); // unreadable; the app sends it again when it opens
        }
        set(c, wake, loud);
    }

    /** A medicine is due again while its last dose was never answered: that one is missed now, and must not invite a second pill. */
    private static void settle(Context c, JSONArray list, JSONObject now, JSONObject rung) throws JSONException {
        Set<String> meds = meds(now);
        for (int i = 0; i < list.length(); i++) {
            JSONObject a = list.getJSONObject(i);
            JSONObject s = rung.optJSONObject(a.getString("id"));
            if (s == null || a.getLong("at") >= now.getLong("at")) continue;
            Set<String> left = meds(a);
            if (!left.isEmpty() && meds.containsAll(left)) {
                s.put("next", -1).put("hush", 0);
                bar(c).cancel(a.getString("id"), 0);
            }
        }
    }

    private static Set<String> meds(JSONObject a) throws JSONException {
        Set<String> out = new HashSet<>();
        JSONArray doses = a.getJSONArray("doses");
        for (int i = 0; i < doses.length(); i++) out.add(doses.getJSONObject(i).getString("key").split("\\|")[0]);
        return out;
    }

    private static void set(Context c, long at, boolean loud) {
        AlarmManager clock = c.getSystemService(AlarmManager.class);
        PendingIntent wake = PendingIntent.getBroadcast(c, 0, new Intent(c, Reminders.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        clock.cancel(wake);
        if (at == NEVER) return;
        // An alarm clock is the one thing no phone puts off, but it shows in the status bar, so only the loud ones use it.
        if (!exact(c)) clock.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, wake);
        else if (loud) clock.setAlarmClock(new AlarmManager.AlarmClockInfo(at, open(c)), wake);
        else clock.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, wake);
    }

    static boolean exact(Context c) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    private static JSONObject find(Context c, String id) throws JSONException {
        JSONArray list = list(c);
        for (int i = 0; i < list.length(); i++) if (list.getJSONObject(i).getString("id").equals(id)) return list.getJSONObject(i);
        return null;
    }

    private static synchronized void answer(Context c, String id, String how) {
        bar(c).cancel(id, 0);
        try {
            JSONObject a = find(c, id);
            JSONObject rung = rung(c);
            JSONObject s = rung.optJSONObject(id);
            // Pressed twice, or answered in the app a moment ago.
            if (a == null || (s != null && s.optBoolean("answered"))) return;
            rung.put(id, new JSONObject().put("next", -1).put("n", 0).put("hush", 0).put("answered", true));
            JSONArray answers = answers(c).put(new JSONObject().put("doses", a.getJSONArray("doses")).put("s", how).put("at", System.currentTimeMillis()));
            prefs(c).edit().putString("rung", rung.toString()).putString("answers", answers.toString()).commit();
        } catch (JSONException e) {
            return;
        }
        Toast.makeText(c, how.equals("t") ? R.string.written : R.string.skipped, Toast.LENGTH_SHORT).show();
        ring(c);
        PhonePlugin.answered();
    }

    private static synchronized void later(Context c, String id) {
        bar(c).cancel(id, 0);
        try {
            JSONObject rung = rung(c).put(id, new JSONObject().put("next", System.currentTimeMillis() + prefs(c).getInt("again", 10) * 60_000L).put("n", 0).put("hush", 0));
            prefs(c).edit().putString("rung", rung.toString()).commit();
        } catch (JSONException e) {
            return;
        }
        ring(c);
    }

    static synchronized JSONArray answers(Context c) {
        try {
            return new JSONArray(prefs(c).getString("answers", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    /** The app has written the first `n` down. */
    static synchronized void heard(Context c, int n) {
        JSONArray all = answers(c);
        JSONArray left = new JSONArray();
        for (int i = n; i < all.length(); i++) left.put(all.optJSONObject(i));
        prefs(c).edit().putString("answers", left.toString()).commit();
    }

    /* ---------- on screen ---------- */

    private static PendingIntent open(Context c) {
        Intent open = new Intent(c, MainActivity.class).putExtra("today", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent press(Context c, String what, String id) {
        // The id is in the address too, so each notification's buttons stay its own.
        Intent i = new Intent(c, Reminders.class).setAction(what).setData(Uri.fromParts("dose", id, null)).putExtra("id", id);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void channels(Context c) {
        NotificationChannel doses = new NotificationChannel(DOSES, c.getString(R.string.channel_doses), NotificationManager.IMPORTANCE_HIGH);
        doses.enableVibration(true);
        NotificationChannel strong = new NotificationChannel(STRONG, c.getString(R.string.channel_strong), NotificationManager.IMPORTANCE_HIGH);
        strong.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        strong.setVibrationPattern(new long[] { 0, 500, 300, 500, 900 });
        NotificationChannel box = new NotificationChannel(BOX, c.getString(R.string.channel_box), NotificationManager.IMPORTANCE_DEFAULT);
        bar(c).createNotificationChannel(doses);
        bar(c).createNotificationChannel(strong);
        bar(c).createNotificationChannel(box);
    }

    /** `loud`: over and over until it is answered. Shown again without it, the same notification falls silent. */
    private static void show(Context c, JSONObject a, boolean loud) throws JSONException {
        channels(c);
        String id = a.getString("id");
        int doses = a.getJSONArray("doses").length();
        boolean strong = a.optBoolean("strong");
        NotificationCompat.Builder n = new NotificationCompat.Builder(c, doses == 0 ? BOX : strong ? STRONG : DOSES)
            .setSmallIcon(R.drawable.ic_reminder)
            .setColor(c.getColor(R.color.brand))
            .setContentTitle(a.getString("title"))
            .setContentText(a.getString("body").replace("\n", " • "))
            .setStyle(new NotificationCompat.BigTextStyle().bigText(a.getString("body")))
            .setWhen(a.getLong("at"))
            .setShowWhen(true)
            .setCategory(strong ? Notification.CATEGORY_ALARM : Notification.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            // What someone takes is theirs: a lock screen set to hide things shows only that it is time.
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(new NotificationCompat.Builder(c, doses == 0 ? BOX : strong ? STRONG : DOSES).setSmallIcon(R.drawable.ic_reminder).setContentTitle(c.getString(R.string.hidden)).build())
            .setAutoCancel(doses == 0)
            .setOnlyAlertOnce(strong && !loud)
            .setContentIntent(open(c));
        if (doses > 0) {
            n.addAction(0, c.getString(doses > 1 ? R.string.taken_all : R.string.taken), press(c, TAKE, id));
            n.addAction(0, prefs(c).getString("later", ""), press(c, LATER, id));
            n.addAction(0, c.getString(R.string.skip), press(c, SKIP, id));
        }
        Notification out = n.build();
        if (loud) out.flags |= Notification.FLAG_INSISTENT;
        bar(c).notify(id, 0, out);
    }

    static void test(Context c, boolean strong) throws JSONException {
        show(c, new JSONObject().put("id", "test").put("at", System.currentTimeMillis()).put("title", c.getString(R.string.test_title)).put("body", c.getString(R.string.test_body)).put("strong", strong).put("doses", new JSONArray()), false);
    }
}
