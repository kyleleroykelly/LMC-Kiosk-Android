package edu.lakemichigancollege.toddcenter;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.provider.CalendarContract;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Hands an event to the phone's own calendar or share sheet (app-web/app.js).
 * The calendar app opens with the event filled in and the person chooses
 * whether to save it, so the app needs no calendar permission.
 */
@CapacitorPlugin(name = "LmcActions")
public class LmcActionsPlugin extends Plugin {

    /** title, location, description; begin and end in milliseconds; allDay (then begin and end are midnight UTC). */
    @PluginMethod
    public void addEvent(PluginCall call) {
        // optLong takes any kind of number; PluginCall.getDouble ignores ones this large.
        long begin = call.getData().optLong("begin", -1);
        long end = call.getData().optLong("end", -1);
        if (begin < 0 || end < begin) {
            call.reject("begin and end are required");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_INSERT)
                .setData(CalendarContract.Events.CONTENT_URI)
                .putExtra(CalendarContract.Events.TITLE, call.getString("title", ""))
                .putExtra(CalendarContract.Events.EVENT_LOCATION, call.getString("location", ""))
                .putExtra(CalendarContract.Events.DESCRIPTION, call.getString("description", ""))
                .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, begin)
                .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, end)
                .putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, Boolean.TRUE.equals(call.getBoolean("allDay", false)));
        open(call, intent);
    }

    /** title (names the share sheet, and the subject in an email) and text. */
    @PluginMethod
    public void share(PluginCall call) {
        String title = call.getString("title", "");
        Intent send = new Intent(Intent.ACTION_SEND)
                .setType("text/plain")
                .putExtra(Intent.EXTRA_SUBJECT, title)
                .putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        open(call, Intent.createChooser(send, title));
    }

    private void open(PluginCall call, Intent intent) {
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("No app on this phone can do that");   // the page has its own fallback
        }
    }
}
