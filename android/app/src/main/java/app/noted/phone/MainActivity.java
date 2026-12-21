package app.noted.phone;

import android.app.KeyguardManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static final String EXTRA_RING = "noted_ring";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(NotedAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        RingService.ensureChannel(this);
        handleRing(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleRing(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (RingService.ringingId == null) showOverLock(false);
    }

    /** Opened from a ringing alarm: show over the lock screen and turn the screen on. */
    private void handleRing(Intent intent) {
        boolean ring = intent != null && intent.hasExtra(EXTRA_RING) && RingService.ringingId != null;
        showOverLock(ring);
    }

    @SuppressWarnings("deprecation")
    void showOverLock(boolean on) {
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(on);
            setTurnScreenOn(on);
        } else {
            int f = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON;
            if (on) getWindow().addFlags(f); else getWindow().clearFlags(f);
        }
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
