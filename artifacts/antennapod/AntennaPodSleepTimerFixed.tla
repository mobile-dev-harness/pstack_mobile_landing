---- MODULE AntennaPodSleepTimerFixed ----
VARIABLES mode, phase, serviceRef, busReg, shakeReg, stickyActive
vars == <<mode, phase, serviceRef, busReg, shakeReg, stickyActive>>

TypeOK ==
    /\ mode \in {"None", "Clock", "Episode"}
    /\ phase \in {"Off", "Far", "Near", "Zero"}
    /\ serviceRef \in {"Null", "Live", "Dead"}
    /\ busReg \in BOOLEAN
    /\ shakeReg \in BOOLEAN
    /\ stickyActive \in BOOLEAN

Init ==
    /\ mode = "None" /\ phase = "Off" /\ serviceRef = "Null"
    /\ busReg = FALSE /\ shakeReg = FALSE /\ stickyActive = FALSE

StartClockTimer ==
    /\ serviceRef = "Null" /\ ~busReg
    /\ mode' = "Clock" /\ phase' = "Far" /\ serviceRef' = "Live"
    /\ busReg' = TRUE /\ shakeReg' = FALSE /\ stickyActive' = TRUE

StartEpisodeTimer ==
    /\ serviceRef = "Null" /\ ~busReg
    /\ mode' = "Episode" /\ phase' = "Far" /\ serviceRef' = "Live"
    /\ busReg' = TRUE /\ shakeReg' = FALSE /\ stickyActive' = TRUE

EnterLastTenSeconds ==
    /\ busReg /\ phase = "Far"
    /\ phase' = "Near"
    /\ shakeReg' = (mode = "Clock") \* Fix 3b: no hidden ShakeListener in Episode mode
    /\ UNCHANGED <<mode, serviceRef, busReg, stickyActive>>

ClockTimerExpires ==
    /\ mode = "Clock" /\ busReg /\ phase = "Near"
    /\ mode' = "None" /\ phase' = "Off" /\ serviceRef' = "Null"
    /\ busReg' = FALSE /\ shakeReg' = FALSE /\ stickyActive' = FALSE

(* Fix 1: EpisodeSleepTimer does not emit isOver() on position>=duration; waits for handlePlaybackEnded *)
EpisodeSeekToEndOrSkipEnding ==
    /\ mode = "Episode" /\ busReg /\ serviceRef = "Live" /\ phase \in {"Far", "Near"}
    /\ UNCHANGED vars

(* Fix 2: handlePlaybackEnded() sets sleepTimer = null after stop() *)
EpisodeEndsNaturally ==
    /\ mode = "Episode" /\ busReg /\ serviceRef = "Live" /\ phase \in {"Far", "Near"}
    /\ mode' = "None" /\ phase' = "Off" /\ serviceRef' = "Null"
    /\ busReg' = FALSE /\ shakeReg' = FALSE /\ stickyActive' = FALSE

(* Fix 3a: updateRemainingTime() pauses and clears shakeListener *)
ShakeResetOrExtend ==
    /\ busReg /\ serviceRef = "Live" /\ phase = "Near"
    /\ phase' = "Far"
    /\ shakeReg' = FALSE
    /\ UNCHANGED <<mode, serviceRef, busReg, stickyActive>>

DisableTimer ==
    /\ serviceRef = "Live"
    /\ mode' = "None" /\ phase' = "Off" /\ serviceRef' = "Null"
    /\ busReg' = FALSE /\ shakeReg' = FALSE /\ stickyActive' = FALSE

Done == UNCHANGED vars

Next ==
    \/ StartClockTimer \/ StartEpisodeTimer \/ EnterLastTenSeconds
    \/ ClockTimerExpires \/ EpisodeSeekToEndOrSkipEnding
    \/ EpisodeEndsNaturally \/ ShakeResetOrExtend \/ DisableTimer \/ Done

Spec == Init /\ [][Next]_vars

NoZombieTimer == (serviceRef = "Null") => ~busReg
StickyMatchesService == stickyActive => (serviceRef = "Live")
AutoEnableNotBlocked == (serviceRef # "Dead")
ShakeClearedAfterResetOrExtend == (serviceRef = "Live" /\ phase = "Far") => ~shakeReg
====
