---- MODULE AntennaPodSleepTimer ----
(*
 * Faithful state-machine model of AntennaPod's SleepTimer lifecycle across:
 *   - playback/service/.../Media3PlaybackService.java
 *   - playback/service/.../internal/ClockSleepTimer.java
 *   - playback/service/.../internal/EpisodeSleepTimer.java
 *   - event/.../SleepTimerUpdatedEvent.java
 *   - playback/service/.../internal/MediaLibrarySessionCallback.java
 *
 * Scope: single active playback session with SleepTimerPreferences.shakeToReset = TRUE.
 * Each action maps 1-to-1 to an indivisible main-thread method in AntennaPod @ 69ed9d1.
 *)

VARIABLES
    mode,          \* "None" | "Clock" | "Episode"
    phase,         \* "Off" | "Far" (>10s or >1 ep) | "Near" (<10s on last ep) | "Zero" (timeLeft==0)
    serviceRef,    \* "Null" | "Live" | "Dead" (Media3PlaybackService.sleepTimer)
    busReg,        \* BOOLEAN: timer instance registered on EventBus.getDefault()
    shakeReg,      \* BOOLEAN: ShakeListener registered on SensorManager
    stickyActive   \* BOOLEAN: sticky SleepTimerUpdatedEvent says active (not cancelled & not over)

vars == <<mode, phase, serviceRef, busReg, shakeReg, stickyActive>>

TypeOK ==
    /\ mode \in {"None", "Clock", "Episode"}
    /\ phase \in {"Off", "Far", "Near", "Zero"}
    /\ serviceRef \in {"Null", "Live", "Dead"}
    /\ busReg \in BOOLEAN
    /\ shakeReg \in BOOLEAN
    /\ stickyActive \in BOOLEAN

Init ==
    /\ mode = "None"
    /\ phase = "Off"
    /\ serviceRef = "Null"
    /\ busReg = FALSE
    /\ shakeReg = FALSE
    /\ stickyActive = FALSE

(* Media3PlaybackService.startSleepTimer() with ClockSleepTimer (>10s) *)
StartClockTimer ==
    /\ serviceRef \in {"Null", "Dead"}
    /\ ~busReg
    /\ mode' = "Clock"
    /\ phase' = "Far"
    /\ serviceRef' = "Live"
    /\ busReg' = TRUE
    /\ shakeReg' = FALSE
    /\ stickyActive' = TRUE

(* Media3PlaybackService.startSleepTimer() with EpisodeSleepTimer (1 episode) *)
StartEpisodeTimer ==
    /\ serviceRef \in {"Null", "Dead"}
    /\ ~busReg
    /\ mode' = "Episode"
    /\ phase' = "Far"
    /\ serviceRef' = "Live"
    /\ busReg' = TRUE
    /\ shakeReg' = FALSE
    /\ stickyActive' = TRUE

(* Position tick enters last 10s (< NOTIFICATION_THRESHOLD): notifyAboutExpiry() *)
EnterLastTenSeconds ==
    /\ busReg
    /\ phase = "Far"
    /\ phase' = "Near"
    /\ shakeReg' = TRUE        \* ClockSleepTimer.notifyAboutExpiry():86 (inherited by EpisodeSleepTimer)
    /\ UNCHANGED <<mode, serviceRef, busReg, stickyActive>>

(*
 * ClockSleepTimer.playbackPositionUpdate():51-54 when timeLeft <= 0:
 *   1) postSticky(updated(0)) -> onSleepTimerUpdated(isOver) sets sleepTimer = null
 *   2) stop() -> unregisters EventBus, pauses shakeListener, posts sticky cancelled()
 *)
ClockTimerExpires ==
    /\ mode = "Clock"
    /\ busReg
    /\ phase = "Near"
    /\ mode' = "None"
    /\ phase' = "Off"
    /\ serviceRef' = "Null"
    /\ busReg' = FALSE
    /\ shakeReg' = FALSE
    /\ stickyActive' = FALSE

(*
 * EpisodeSleepTimer.playbackPositionUpdate():31-44 when SkipEnding or Seek hits
 * position == duration (Media3PlaybackService:560 -> seekTo(duration) -> line 267):
 *   currentEpisodeTimeLeft = 0
 *   posts NON-STICKY updated(1, 0) -> isOver() == TRUE!
 *   calls notifyAboutExpiry() -> registers ShakeListener!
 *   Media3PlaybackService.onSleepTimerUpdated(isOver):964-971 sets sleepTimer = null
 *   WITHOUT calling sleepTimer.stop()!
 *   Result: serviceRef becomes "Null", but busReg, shakeReg, stickyActive STAY TRUE!
 *)
EpisodeSeekToEndOrSkipEnding ==
    /\ mode = "Episode"
    /\ busReg
    /\ phase \in {"Far", "Near"}
    /\ serviceRef = "Live"
    /\ serviceRef' = "Null"    \* Media3PlaybackService.java:970
    /\ shakeReg' = TRUE        \* EpisodeSleepTimer.java:43 -> notifyAboutExpiry()
    /\ phase' = "Near"         \* EpisodeSleepTimer.timeLeft is still 1 (never decremented or stopped!)
    /\ UNCHANGED <<mode, busReg, stickyActive>>

(*
 * Media3PlaybackService.handlePlaybackEnded():879-896 when EpisodeSleepTimer is active
 * with 1 episode left:
 *   episodeFinishedPlayback() -> timeLeft = 0
 *   shouldContinueToNextEpisode() -> false -> calls stop() (unregisters bus, pauses shake,
 *     posts sticky cancelled())
 *   onSleepTimerUpdated(isCancelled):972-974 DOES NOT set sleepTimer = null!
 *   handlePlaybackEnded() DOES NOT set sleepTimer = null!
 *   Result: serviceRef becomes "Dead" (non-null, isActive() == false), blocking autoEnable!
 *)
EpisodeEndsNaturally ==
    /\ mode = "Episode"
    /\ busReg
    /\ serviceRef = "Live"
    /\ phase \in {"Far", "Near"}
    /\ mode' = "None"
    /\ phase' = "Zero"
    /\ serviceRef' = "Dead"    \* BUG: sleepTimer field NOT set to null!
    /\ busReg' = FALSE
    /\ shakeReg' = FALSE
    /\ stickyActive' = FALSE

(*
 * ShakeListener.onSensorChanged() -> ClockSleepTimer.reset():143-147
 * OR Media3PlaybackService.extendSleepTimer():1013-1018 -> updateRemainingTime():137-140
 * Resets/extends timeLeft back to Far (>10s), resets hasVibrated,
 * BUT NEVER pauses or clears shakeListener!
 *)
ShakeResetOrExtend ==
    /\ busReg
    /\ serviceRef = "Live"
    /\ phase = "Near"
    /\ phase' = "Far"
    /\ UNCHANGED <<mode, serviceRef, busReg, shakeReg, stickyActive>>

(* Media3PlaybackService.disableSleepTimer():1000-1011 *)
DisableTimer ==
    /\ serviceRef \in {"Live", "Dead"}
    /\ mode' = "None"
    /\ phase' = "Off"
    /\ serviceRef' = "Null"
    /\ busReg' = FALSE
    /\ shakeReg' = FALSE
    /\ stickyActive' = FALSE

(*
 * Media3PlaybackService.onIsPlayingChanged():441
 * Auto-enable only runs if sleepTimer == null!
 * When serviceRef == "Dead", auto-enable is silently blocked (no-op).
 *)
Done ==
    /\ UNCHANGED vars

Next ==
    \/ StartClockTimer
    \/ StartEpisodeTimer
    \/ EnterLastTenSeconds
    \/ ClockTimerExpires
    \/ EpisodeSeekToEndOrSkipEnding
    \/ EpisodeEndsNaturally
    \/ ShakeResetOrExtend
    \/ DisableTimer
    \/ Done

Spec == Init /\ [][Next]_vars

(* === BUSINESS INVARIANTS === *)

(* 1. No zombie timer: if the service thinks no timer exists (sleepTimer == null),
      no timer instance may remain registered on EventBus. *)
NoZombieTimer ==
    (serviceRef = "Null") => ~busReg

(* 2. Notification sticky event must agree with service ownership. *)
StickyMatchesService ==
    stickyActive => (serviceRef = "Live")

(* 3. After a sleep timer finishes, serviceRef must be cleared to Null so
      Auto-Enable Sleep Timer (sleepTimer == null) is never silently blocked. *)
AutoEnableNotBlocked ==
    (serviceRef # "Dead")

(* 4. ShakeListener accelerometer must be unregistered when timer is reset
      or extended back above the 10s expiry window (phase == "Far"). *)
ShakeClearedAfterResetOrExtend ==
    (serviceRef = "Live" /\ phase = "Far") => ~shakeReg

====
