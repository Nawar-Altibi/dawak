package com.nawaraltibi.dawak;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.OutputStream;
import java.lang.ref.WeakReference;

/** What the page needs from the phone (src/native.ts). */
@CapacitorPlugin(name = "Phone", permissions = { @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }) })
public class PhonePlugin extends Plugin {

    private static WeakReference<PhonePlugin> open = new WeakReference<>(null);

    @Override
    public void load() {
        open = new WeakReference<>(this);
    }

    /** Pressed on a notification while the app is up: the page hears of it at once. */
    static void answered() {
        PhonePlugin p = open.get();
        if (p != null) p.notifyListeners("answer", new JSObject());
    }

    @PluginMethod
    public void setAlarms(PluginCall call) {
        Reminders.replace(getContext(), call.getArray("alarms").toString(), call.getInt("again", 10), call.getInt("times", 3), call.getString("later", ""));
        call.resolve();
    }

    @PluginMethod
    public void answers(PluginCall call) {
        call.resolve(new JSObject().put("answers", Reminders.answers(getContext())));
    }

    @PluginMethod
    public void heard(PluginCall call) {
        Reminders.heard(getContext(), call.getInt("n", 0));
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        PowerManager power = getContext().getSystemService(PowerManager.class);
        call.resolve(new JSObject()
            .put("notify", NotificationManagerCompat.from(getContext()).areNotificationsEnabled())
            .put("exact", Reminders.exact(getContext()))
            .put("awake", power.isIgnoringBatteryOptimizations(getContext().getPackageName())));
    }

    @SuppressLint("BatteryLife")
    @PluginMethod
    public void ask(PluginCall call) {
        Uri us = Uri.parse("package:" + getContext().getPackageName());
        String what = call.getString("what", "");
        if (what.equals("awake")) startActivityForResult(call, new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, us), "back");
        else if (what.equals("exact") && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) startActivityForResult(call, new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, us), "back");
        // Refused before: Android will not ask again, so this opens the app's notification settings.
        else if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || getPermissionState("notify") == PermissionState.DENIED || getPermissionState("notify") == PermissionState.GRANTED)
            startActivityForResult(call, new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()), "back");
        else requestPermissionForAlias("notify", call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        status(call);
    }

    @ActivityCallback
    private void back(PluginCall call, ActivityResult result) {
        if (call != null) status(call);
    }

    @PluginMethod
    public void test(PluginCall call) {
        try {
            Reminders.test(getContext(), Boolean.TRUE.equals(call.getBoolean("strong", false)));
            call.resolve();
        } catch (Exception e) {
            call.reject("could not show it", e);
        }
    }

    @PluginMethod
    public void share(PluginCall call) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, call.getString("title")).putExtra(Intent.EXTRA_TEXT, call.getString("text"));
        getActivity().startActivity(Intent.createChooser(send, call.getString("title")));
        call.resolve();
    }

    @PluginMethod
    public void paint(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            getActivity().getWindow().getDecorView().setBackgroundColor(Color.parseColor(call.getString("colour", "#dfece6")));
            call.resolve();
        });
    }

    /** The page prints itself, as styled for paper. Android offers a printer or a PDF. */
    @PluginMethod
    public void print(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            WebView web = getBridge().getWebView();
            String name = call.getString("name", "");
            getActivity().getSystemService(PrintManager.class).print(name, web.createPrintDocumentAdapter(name), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            call.resolve();
        });
    }

    /** Downloads do nothing inside an app, so files go through Android's own «save as». */
    @PluginMethod
    public void save(PluginCall call) {
        Intent as = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(call.getString("type")).putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        startActivityForResult(call, as, "saveTo");
    }

    @ActivityCallback
    private void saveTo(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri to = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        if (to == null) {
            call.resolve(new JSObject().put("done", false));
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(to, "wt")) {
            out.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
            call.resolve(new JSObject().put("done", true));
        } catch (Exception e) {
            call.reject("could not write the file", e);
        }
    }
}
