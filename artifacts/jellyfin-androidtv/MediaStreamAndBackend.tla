---- MODULE MediaStreamAndBackend ----
EXTENDS Integers, FiniteSets

CONSTANTS ITEMS \* e.g. {1, 2, 3}

VARIABLES
    queueEntry,          \* Current QueueService._entry (0 = null, else in ITEMS)
    resolvingItem,       \* 0 if MediaStreamService.onEach idle, else item currently resolving on IO
    preloadingItem,      \* 0 if preloadNextEntry idle, else item preloading on IO
    exoState,            \* "IDLE", "PREPARED", "PLAYING"
    exoCurrentStream,    \* ExoPlayerBackend.currentStream (0 or item)
    exoPreparedItems,    \* Items still present in exoPlayer's internal mediaItem list
    lastRepStream,       \* PlaySessionService.lastReportedStream
    lastRepState,        \* "NONE", "PLAYING", "PAUSED", "STOPPED"
    playedStaleItem,     \* Violation: backend.playItem(X) invoked when queueEntry # X
    skippedValidItem,    \* Violation: failed resolution of stale X called queue.next() skipping valid Y
    preparedWhileStopped,\* Violation: preload called prepareItem() after queue stopped/cleared
    stuckInIdleAfterPlay,\* Violation: playItem(X) skipped prepare() when exoState = "IDLE"
    stopWithoutStart,    \* Violation: PlaySessionService reported stop for stream never started
    progressWhileStopped,\* Violation: sendUpdateIfActive sent progress while STOPPED
    lastOp

vars == <<
    queueEntry, resolvingItem, preloadingItem,
    exoState, exoCurrentStream, exoPreparedItems,
    lastRepStream, lastRepState,
    playedStaleItem, skippedValidItem, preparedWhileStopped,
    stuckInIdleAfterPlay, stopWithoutStart, progressWhileStopped, lastOp
>>

Init ==
    /\ queueEntry = 0
    /\ resolvingItem = 0
    /\ preloadingItem = 0
    /\ exoState = "IDLE"
    /\ exoCurrentStream = 0
    /\ exoPreparedItems = {}
    /\ lastRepStream = 0
    /\ lastRepState = "NONE"
    /\ playedStaleItem = FALSE
    /\ skippedValidItem = FALSE
    /\ preparedWhileStopped = FALSE
    /\ stuckInIdleAfterPlay = FALSE
    /\ stopWithoutStart = FALSE
    /\ progressWhileStopped = FALSE
    /\ lastOp = "Init"

\* User selects / skips to an item in QueueService
UserSelect(x) ==
    /\ x \in ITEMS
    /\ x # queueEntry
    /\ queueEntry' = x
    /\ UNCHANGED <<resolvingItem, preloadingItem, exoState, exoCurrentStream, exoPreparedItems,
                   lastRepStream, lastRepState, playedStaleItem, skippedValidItem,
                   preparedWhileStopped, stuckInIdleAfterPlay, stopWithoutStart, progressWhileStopped>>
    /\ lastOp' = "UserSelect"

\* User stops playback (PlayerState.stop -> backend.stop() + queue.clear())
\* NOTE: ExoPlayerBackend.stop() calls exoPlayer.stop(); currentStream = null;
\* It does NOT clear exoPlayer's mediaItems (exoPreparedItems preserved!)
UserStop ==
    /\ (queueEntry # 0 \/ exoState # "IDLE")
    /\ queueEntry' = 0
    /\ exoState' = "IDLE"
    /\ exoCurrentStream' = 0
    /\ lastRepStream' = IF exoCurrentStream # 0 THEN exoCurrentStream ELSE lastRepStream
    /\ lastRepState' = IF exoCurrentStream # 0 THEN "STOPPED" ELSE lastRepState
    /\ UNCHANGED <<resolvingItem, preloadingItem, exoPreparedItems,
                   playedStaleItem, skippedValidItem, preparedWhileStopped,
                   stuckInIdleAfterPlay, stopWithoutStart, progressWhileStopped>>
    /\ lastOp' = "UserStop"

\* MediaStreamService.onEach starts resolving current queueEntry on Dispatchers.IO
StartResolve ==
    /\ resolvingItem = 0
    /\ queueEntry # 0
    /\ queueEntry # exoCurrentStream
    /\ resolvingItem' = queueEntry
    /\ UNCHANGED <<queueEntry, preloadingItem, exoState, exoCurrentStream, exoPreparedItems,
                   lastRepStream, lastRepState, playedStaleItem, skippedValidItem,
                   preparedWhileStopped, stuckInIdleAfterPlay, stopWithoutStart, progressWhileStopped>>
    /\ lastOp' = "StartResolve"

\* MediaStreamService.playEntry finishes ensureMediaStream() = TRUE -> backend.playItem(resolvingItem)
FinishResolveOk ==
    /\ resolvingItem # 0
    /\ LET item == resolvingItem
           alreadyPrepared == item \in exoPreparedItems
           sameStream == exoCurrentStream = item
       IN /\ resolvingItem' = 0
          /\ playedStaleItem' = (playedStaleItem \/ (queueEntry # item))
          /\ IF sameStream THEN
                 UNCHANGED <<exoState, exoCurrentStream, exoPreparedItems,
                             lastRepStream, lastRepState, stuckInIdleAfterPlay>>
             ELSE IF alreadyPrepared THEN
                 \* ExoPlayerBackend.playItem lines 262-294: preparedItemIndex != null -> NO prepare()!
                 \* If exoState == "IDLE", exoPlayer.play() leaves ExoPlayer stuck in STATE_IDLE!
                 /\ exoCurrentStream' = item
                 /\ exoPreparedItems' = exoPreparedItems
                 /\ exoState' = IF exoState = "IDLE" THEN "IDLE" ELSE "PLAYING"
                 /\ stuckInIdleAfterPlay' = (stuckInIdleAfterPlay \/ (exoState = "IDLE"))
                 /\ lastRepStream' = IF exoState = "IDLE" THEN lastRepStream ELSE item
                 /\ lastRepState' = IF exoState = "IDLE" THEN lastRepState ELSE "PLAYING"
             ELSE
                 \* Calls prepareItem(item) -> exoPlayer.addMediaItem + exoPlayer.prepare() + exoPlayer.play()
                 /\ exoCurrentStream' = item
                 /\ exoPreparedItems' = exoPreparedItems \cup {item}
                 /\ exoState' = "PLAYING"
                 /\ stuckInIdleAfterPlay' = stuckInIdleAfterPlay
                 /\ lastRepStream' = item
                 /\ lastRepState' = "PLAYING"
          /\ UNCHANGED <<queueEntry, preloadingItem, skippedValidItem,
                         preparedWhileStopped, stopWithoutStart, progressWhileStopped>>
          /\ lastOp' = "FinishResolveOk"

\* MediaStreamService.playEntry finishes ensureMediaStream() = FALSE -> calls queue.next()!
FinishResolveFail ==
    /\ resolvingItem # 0
    /\ LET item == resolvingItem
       IN /\ resolvingItem' = 0
          \* If user ALREADY moved to a different item (e.g. 2), calling queue.next() skips 2!
          /\ skippedValidItem' = (skippedValidItem \/ (queueEntry # 0 /\ queueEntry # item))
          /\ queueEntry' = IF queueEntry \in {1, 2} THEN queueEntry + 1 ELSE 0
          /\ UNCHANGED <<preloadingItem, exoState, exoCurrentStream, exoPreparedItems,
                         lastRepStream, lastRepState, playedStaleItem,
                         preparedWhileStopped, stuckInIdleAfterPlay, stopWithoutStart, progressWhileStopped>>
          /\ lastOp' = "FinishResolveFail"

\* TimedEvent triggers MediaStreamService.preloadNextEntry() for next item
StartPreload ==
    /\ preloadingItem = 0
    /\ exoState = "PLAYING"
    /\ queueEntry \in {1, 2}
    /\ preloadingItem' = queueEntry + 1
    /\ UNCHANGED <<queueEntry, resolvingItem, exoState, exoCurrentStream, exoPreparedItems,
                   lastRepStream, lastRepState, playedStaleItem, skippedValidItem,
                   preparedWhileStopped, stuckInIdleAfterPlay, stopWithoutStart, progressWhileStopped>>
    /\ lastOp' = "StartPreload"

\* preloadNextEntry finishes IO resolution and calls backend.prepareItem(nextItem)
FinishPreload ==
    /\ preloadingItem # 0
    /\ LET item == preloadingItem
       IN /\ preloadingItem' = 0
          /\ preparedWhileStopped' = (preparedWhileStopped \/ (queueEntry = 0 /\ exoState = "IDLE"))
          /\ exoPreparedItems' = exoPreparedItems \cup {item}
          /\ exoState' = IF exoState = "IDLE" THEN "PREPARED" ELSE exoState
          /\ UNCHANGED <<queueEntry, resolvingItem, exoCurrentStream,
                         lastRepStream, lastRepState, playedStaleItem, skippedValidItem,
                         stuckInIdleAfterPlay, stopWithoutStart, progressWhileStopped>>
          /\ lastOp' = "FinishPreload"

\* ExoPlayer error before playback ever started -> PlaySessionService.sendStreamStop
ExoErrorOnNewStream ==
    /\ queueEntry # 0
    /\ exoState = "IDLE"
    /\ lastRepStream # queueEntry
    /\ stopWithoutStart' = TRUE
    /\ lastRepStream' = queueEntry
    /\ lastRepState' = "STOPPED"
    /\ UNCHANGED <<queueEntry, resolvingItem, preloadingItem, exoState, exoCurrentStream,
                   exoPreparedItems, playedStaleItem, skippedValidItem,
                   preparedWhileStopped, stuckInIdleAfterPlay, progressWhileStopped>>
    /\ lastOp' = "ExoErrorOnNewStream"

\* PlaySessionSocketService receives command -> calls PlaySessionService.sendUpdateIfActive()
RemoteSendUpdate ==
    /\ queueEntry # 0
    /\ exoState = "IDLE"
    /\ lastRepState \in {"NONE", "STOPPED"}
    /\ progressWhileStopped' = TRUE
    /\ UNCHANGED <<queueEntry, resolvingItem, preloadingItem, exoState, exoCurrentStream,
                   exoPreparedItems, lastRepStream, lastRepState, playedStaleItem,
                   skippedValidItem, preparedWhileStopped, stuckInIdleAfterPlay, stopWithoutStart>>
    /\ lastOp' = "RemoteSendUpdate"

Next ==
    \/ \E x \in ITEMS : UserSelect(x)
    \/ UserStop
    \/ StartResolve
    \/ FinishResolveOk
    \/ FinishResolveFail
    \/ StartPreload
    \/ FinishPreload
    \/ ExoErrorOnNewStream
    \/ RemoteSendUpdate

Spec == Init /\ [][Next]_vars

\* ==================== INVARIANTS ====================
NoPlayStaleItem == ~playedStaleItem
NoSkipValidItem == ~skippedValidItem
NoPrepareWhileStopped == ~preparedWhileStopped
NoStuckInIdleAfterPlay == ~stuckInIdleAfterPlay
NoStopWithoutStart == ~stopWithoutStart
NoProgressWhileStopped == ~progressWhileStopped

====
