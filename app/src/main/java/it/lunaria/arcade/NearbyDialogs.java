package it.lunaria.arcade;

import android.app.Activity;
import android.app.AlertDialog;
import android.widget.ArrayAdapter;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Consumer;

/** Native prompts keep pairing digits out of the web page and all radio packets. */
final class NearbyDialogs {
    private final Activity activity;
    private AlertDialog prompt;
    private final Map<String, String> rooms = new LinkedHashMap<>();
    private ArrayAdapter<String> rows;
    private AlertDialog comparison;

    NearbyDialogs(Activity activity) { this.activity = activity; }

    void scan(Consumer<String> select, Runnable cancel) {
        hidePicker();
        android.content.Context context = MainGameHost.dialogContext(activity);
        rows = new ArrayAdapter<>(context, android.R.layout.simple_list_item_1);
        prompt = new AlertDialog.Builder(context)
                .setTitle(R.string.nearby_scan)
                .setAdapter(rows, (dialog, index) -> {
                    if (index >= 0 && index < rooms.size()) {
                        select.accept(rooms.keySet().toArray(new String[0])[index]);
                    }
                })
                .setNegativeButton(android.R.string.cancel, (d, w) -> cancel.run())
                .setOnCancelListener(d -> cancel.run()).show();
    }

    void found(String endpoint, String room) {
        if (rows == null || (rooms.size() >= 48 && !rooms.containsKey(endpoint))) return;
        if (room == null) rooms.remove(endpoint);
        else rooms.put(endpoint, room);
        rows.clear();
        for (String id : rooms.values()) rows.add(rows.getContext().getString(R.string.nearby_table, NearbyRoom.code(id)));
        prompt.setTitle(rows.isEmpty() ? R.string.nearby_scan : R.string.nearby_pick);
    }

    void waitForHost(String room, Runnable cancel) {
        hidePicker();
        android.content.Context context = MainGameHost.dialogContext(activity);
        prompt = new AlertDialog.Builder(context)
                .setMessage(context.getString(R.string.nearby_wait, NearbyRoom.code(room)))
                .setNegativeButton(android.R.string.cancel, (d, w) -> cancel.run())
                .setOnCancelListener(d -> cancel.run()).show();
    }

    void hidePicker() {
        if (prompt != null) prompt.dismiss();
        prompt = null;
        rows = null;
        rooms.clear();
    }

    void confirm(String room, String digits, Consumer<Boolean> decide) {
        android.content.Context context = MainGameHost.dialogContext(activity);
        comparison = new AlertDialog.Builder(context)
                .setTitle(context.getString(R.string.nearby_table, NearbyRoom.code(room)))
                .setMessage(context.getString(R.string.nearby_match, digits))
                .setPositiveButton(R.string.nearby_yes, (d, w) -> decide.accept(true))
                .setNegativeButton(R.string.nearby_no, (d, w) -> decide.accept(false))
                .setOnCancelListener(d -> decide.accept(false)).show();
    }

    void dismiss() {
        if (comparison != null) comparison.dismiss();
        comparison = null;
    }

    void clear() {
        hidePicker();
        dismiss();
    }
}
