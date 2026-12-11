package de.danoeh.antennapod.playback.service;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import androidx.media3.common.Player;
import androidx.media3.session.MediaLibraryService;
import de.danoeh.antennapod.event.playback.PlaybackPositionEvent;
import de.danoeh.antennapod.event.playback.SleepTimerUpdatedEvent;
import de.danoeh.antennapod.playback.service.internal.ClockSleepTimer;
import de.danoeh.antennapod.playback.service.internal.EpisodeSleepTimer;
import de.danoeh.antennapod.playback.service.internal.MediaLibrarySessionCallback;
import de.danoeh.antennapod.playback.service.internal.SleepTimer;
import de.danoeh.antennapod.storage.preferences.SleepTimerPreferences;
import org.greenrobot.eventbus.EventBus;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.shadows.ShadowSensor;
import org.robolectric.shadows.ShadowSensorManager;

import java.lang.reflect.Field;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertSame;
import static org.junit.Assert.assertTrue;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

/**
 * Replays the exact TLC / pstack-statechart counterexamples against AntennaPod's
 * unmodified production classes (EpisodeSleepTimer, ClockSleepTimer, Media3PlaybackService).
 */
@RunWith(RobolectricTestRunner.class)
public class Media3SleepTimerReplayTest {
    private Context context;
    private ShadowSensorManager shadowSensorManager;
    private Media3PlaybackService service;
    private Player mockPlayer;
    private SleepTimer activeTimer;

    @Before
    public void setUp() throws Exception {
        context = RuntimeEnvironment.getApplication();
        SleepTimerPreferences.init(context);
        SleepTimerPreferences.setShakeToReset(true);
        SleepTimerPreferences.setVibrate(false);
        EventBus.getDefault().removeAllStickyEvents();

        SensorManager sensorManager = (SensorManager) context.getSystemService(Context.SENSOR_SERVICE);
        shadowSensorManager = Shadows.shadowOf(sensorManager);
        shadowSensorManager.addSensor(ShadowSensor.newInstance(Sensor.TYPE_ACCELEROMETER));

        service = new Media3PlaybackService();
        mockPlayer = mock(Player.class);
        setField(service, "player", mockPlayer);
        setField(service, "mediaSession", mock(MediaLibraryService.MediaLibrarySession.class));
        setField(service, "sessionCallback", mock(MediaLibrarySessionCallback.class));
        EventBus.getDefault().register(service);
    }

    @After
    public void tearDown() {
        if (EventBus.getDefault().isRegistered(service)) {
            EventBus.getDefault().unregister(service);
        }
        if (activeTimer != null) {
            activeTimer.stop();
            activeTimer = null;
        }
        EventBus.getDefault().removeAllStickyEvents();
    }

    @Test
    public void bug1_episodeSleepTimerLeaksZombieOnEventBusAndSensorWhenSeekReachesEnd() throws Exception {
        EpisodeSleepTimer timer = new EpisodeSleepTimer(context);
        activeTimer = timer;
        setField(service, "sleepTimer", timer);

        // TLC Step 1: start 1-episode sleep timer
        timer.start(1);
        assertTrue(EventBus.getDefault().isRegistered(timer));
        assertEquals(0, shadowSensorManager.getListeners().size());

        // TLC Step 2: SkipEnding (Media3PlaybackService:560) or user seek calls
        // player.seekTo(duration) -> posts PlaybackPositionEvent(duration, duration)
        EventBus.getDefault().post(new PlaybackPositionEvent(60_000, 60_000));

        // 1) Service treated event.isOver() as true: paused playback and nulled sleepTimer WITHOUT calling stop()!
        verify(mockPlayer).pause();
        assertNull("Media3PlaybackService nulled sleepTimer without stopping it", getField(service, "sleepTimer"));

        // 2) ZOMBIE: EpisodeSleepTimer is STILL registered on EventBus!
        assertTrue("BUG CONFIRMED: Zombie EpisodeSleepTimer still registered on EventBus",
                EventBus.getDefault().isRegistered(timer));

        // 3) SENSOR LEAK: ShakeListener accelerometer is STILL registered!
        assertEquals("BUG CONFIRMED: ShakeListener accelerometer leaked",
                1, shadowSensorManager.getListeners().size());

        // 4) STALE NOTIFICATION STICKY: sticky event still reports ACTIVE!
        SleepTimerUpdatedEvent sticky = EventBus.getDefault().getStickyEvent(SleepTimerUpdatedEvent.class);
        assertNotNull(sticky);
        assertFalse("BUG CONFIRMED: Sticky event not cancelled", sticky.isCancelled());
        assertFalse("BUG CONFIRMED: Sticky event not over", sticky.isOver());

        // 5) GHOST VOLUME FADE ON FUTURE EPISODE even though service.sleepTimer == null!
        EventBus.getDefault().post(new PlaybackPositionEvent(55_000, 60_000));
        verify(mockPlayer, atLeastOnce()).setVolume(0.5f);
    }

    @Test
    public void bug2_episodeSleepTimerNaturalExpiryLeavesDanglingRefBlockingAutoEnable() throws Exception {
        EpisodeSleepTimer timer = new EpisodeSleepTimer(context);
        activeTimer = timer;
        setField(service, "sleepTimer", timer);

        // TLC Step 1: start 1-episode sleep timer
        timer.start(1);

        // TLC Step 2: Media3PlaybackService.handlePlaybackEnded() (lines 882-884)
        timer.episodeFinishedPlayback();
        boolean shouldContinue = timer.shouldContinueToNextEpisode();

        assertFalse("Timer blocked next episode", shouldContinue);
        assertFalse("Timer itself is inactive", timer.isActive());

        // BUG CONFIRMED: Media3PlaybackService.sleepTimer is STILL non-null!
        // Media3PlaybackService:441 checks `sleepTimer == null` before auto-enabling.
        assertSame("BUG CONFIRMED: Dangling dead sleepTimer ref remains non-null, blocking Auto-Enable",
                timer, getField(service, "sleepTimer"));
    }

    @Test
    public void bug3_clockSleepTimerResetAndExtendLeakShakeListenerForever() {
        ClockSleepTimer timer = new ClockSleepTimer(context);
        activeTimer = timer;

        // TLC Step 1: start 30-minute clock timer
        timer.start(30 * 60 * 1000L);
        assertEquals(0, shadowSensorManager.getListeners().size());

        // TLC Step 2: enter last 10s (< NOTIFICATION_THRESHOLD) -> ShakeListener registered
        timer.updateRemainingTime(5_000L);
        timer.playbackPositionUpdate(new PlaybackPositionEvent(0, 60_000));
        assertEquals(1, shadowSensorManager.getListeners().size());

        // TLC Step 3a: user shakes phone -> timer.reset() puts timer back to 30 min
        timer.reset();
        assertEquals(30 * 60 * 1000L, timer.getTimeLeft().getMillisValue());
        assertEquals("BUG CONFIRMED: ShakeListener still registered after reset() back to 30 min",
                1, shadowSensorManager.getListeners().size());

        // TLC Step 3b: user taps Extend (+10 min) -> updateRemainingTime()
        timer.updateRemainingTime(40 * 60 * 1000L);
        assertEquals("BUG CONFIRMED: ShakeListener still registered after extendSleepTimer()",
                1, shadowSensorManager.getListeners().size());
    }

    private static void setField(Object target, String name, Object value) throws Exception {
        Field f = Media3PlaybackService.class.getDeclaredField(name);
        f.setAccessible(true);
        f.set(target, value);
    }

    private static Object getField(Object target, String name) throws Exception {
        Field f = Media3PlaybackService.class.getDeclaredField(name);
        f.setAccessible(true);
        return f.get(target);
    }
}
