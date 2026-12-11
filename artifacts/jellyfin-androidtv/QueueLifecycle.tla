---- MODULE QueueLifecycle ----
EXTENDS Integers, Sequences, FiniteSets

CONSTANTS MAX_Q, MAX_ID

VARIABLES
    supplierSize,     \* Size of the active supplier (0 if cleared)
    fetched,          \* Sequence of entry IDs fetched into fetchedEntries
    removedEntries,   \* QueueService.removedEntries (NOT reset in clear()!)
    removedInCurrent, \* Ground truth: how many items removed from THIS supplier
    entryIndex,       \* QueueService._entryIndex (-1 = INDEX_NONE)
    entry,            \* QueueService._entry (0 = null, else item ID)
    playedIndices,    \* QueueService.currentQueueIndicesPlayed
    orderMode,        \* "DEFAULT", "SHUFFLE", "RANDOM"
    repeatMode,       \* "NONE", "ONCE", "INFINITE"
    nextIndices,      \* OrderIndexProvider.nextIndices cache
    nextId,           \* Fresh entry ID allocator
    crashed,          \* True if uncaught runtime exception occurred
    crashReason,      \* Diagnostic crash tag
    staleEndEvent,    \* 0 or item ID of an in-flight MediaStreamEnded event
    staleEndFiredWrong, \* True if MediaStreamEnded for an old item mutated a new current item
    shuffleDupOrOob,  \* True if Shuffle provideIndices produced out-of-bounds or duplicate
    lastOp

vars == <<
    supplierSize, fetched, removedEntries, removedInCurrent,
    entryIndex, entry, playedIndices, orderMode, repeatMode,
    nextIndices, nextId, crashed, crashReason,
    staleEndEvent, staleEndFiredWrong, shuffleDupOrOob, lastOp
>>

\* Helper: Kotlin QueueService.estimatedSize (line 36)
Max(a, b) == IF a >= b THEN a ELSE b
Min(a, b) == IF a <= b THEN a ELSE b
EstimatedSize == Max(Len(fetched), supplierSize - removedEntries)
TrueRemainingSize == supplierSize - removedInCurrent

\* Helper: sequence membership
InSeq(s, x) == \E k \in 1..Len(s) : s[k] = x

\* Helper: remove all occurrences of x and decrement > x (matches removeAll + replaceAll)
RECURSIVE ShiftRemove(_, _)
ShiftRemove(s, idx) ==
    IF Len(s) = 0 THEN <<>>
    ELSE LET h == Head(s)
             t == ShiftRemove(Tail(s), idx)
         IN IF h = idx THEN t
            ELSE IF h > idx THEN <<h - 1>> \o t
            ELSE <<h>> \o t

\* Helper: remove element at 1-based position p
RemoveAt(s, p) == SubSeq(s, 1, p - 1) \o SubSeq(s, p + 1, Len(s))

\* Helper: fetch up to 0-based index idx from current supplier
\* Models QueueService.getOrSupplyEntry(idx)
SupplyUpTo(f, sSize, remInCur, nid, idx) ==
    LET maxAvail == sSize - remInCur
        targetLen == IF idx >= 0 /\ idx < maxAvail THEN Max(Len(f), idx + 1) ELSE Len(f)
        addCount == targetLen - Len(f)
        added == [k \in 1..addCount |-> nid + k - 1]
    IN [fetched |-> f \o added, nextId |-> nid + addCount]

Init ==
    /\ supplierSize = 0
    /\ fetched = <<>>
    /\ removedEntries = 0
    /\ removedInCurrent = 0
    /\ entryIndex = -1
    /\ entry = 0
    /\ playedIndices = <<>>
    /\ orderMode = "DEFAULT"
    /\ repeatMode = "NONE"
    /\ nextIndices = <<>>
    /\ nextId = 1
    /\ crashed = FALSE
    /\ crashReason = "NONE"
    /\ staleEndEvent = 0
    /\ staleEndFiredWrong = FALSE
    /\ shuffleDupOrOob = FALSE
    /\ lastOp = "Init"

\* QueueService.addSupplier(supplier) when queue is empty (e.g. playNow)
AddSupplier(n) ==
    /\ ~crashed
    /\ supplierSize = 0
    /\ n \in 1..MAX_Q
    /\ nextId + n <= MAX_ID
    /\ supplierSize' = n
    /\ removedInCurrent' = 0
    \* If _entryIndex == INDEX_NONE, launches setIndex(0) -> fetches entry 0
    /\ fetched' = <<nextId>>
    /\ nextId' = nextId + 1
    /\ entryIndex' = 0
    /\ entry' = nextId
    /\ UNCHANGED <<removedEntries, playedIndices, orderMode, repeatMode, nextIndices,
                   crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
    /\ lastOp' = "AddSupplier"

\* PlayerState.setPlaybackOrder(m): StateFlow only triggers onEach if m # orderMode!
SwitchOrder(m) ==
    /\ ~crashed
    /\ m \in {"DEFAULT", "SHUFFLE", "RANDOM"}
    /\ orderMode' = m
    /\ nextIndices' = IF m # orderMode THEN <<>> ELSE nextIndices
    /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                   entryIndex, entry, playedIndices, repeatMode, nextId,
                   crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
    /\ lastOp' = "SwitchOrder"

\* PlayerState.setRepeatMode(r)
SetRepeat(r) ==
    /\ ~crashed
    /\ r \in {"NONE", "ONCE", "INFINITE"}
    /\ r # repeatMode
    /\ repeatMode' = r
    /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                   entryIndex, entry, playedIndices, orderMode, nextIndices, nextId,
                   crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
    /\ lastOp' = "SetRepeat"

\* QueueService.clear() (lines 146-155):
\* NOTE: faithfully models that removedEntries is NOT reset and orderIndexProvider.reset() is NOT called!
ClearQueue ==
    /\ ~crashed
    /\ supplierSize > 0
    /\ supplierSize' = 0
    /\ fetched' = <<>>
    /\ removedInCurrent' = 0
    /\ entryIndex' = -1
    /\ entry' = 0
    /\ playedIndices' = <<>>
    \* BUG IN CODE: removedEntries unchanged! nextIndices unchanged!
    /\ UNCHANGED <<removedEntries, orderMode, repeatMode, nextIndices, nextId,
                   crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
    /\ lastOp' = "ClearQueue"

\* Models ShuffleOrderIndexProvider.provideIndices(amount=1) (lines 10-34)
\* Exact Kotlin:
\*   val remainingItemsSize = size - playedIndices.size
\*   if (remainingItemsSize <= 0) emptyList()
\*   else {
\*     val remainingIndices = (0..size).filterNot { it in playedIndices || it in nextIndices }
\*     if (0 < nextIndices.lastIndex) nextIndices[0]   // note: lastIndex = Len-1, so 0 < Len-1 means Len >= 2!
\*     else { val idx = remainingIndices.random(); nextIndices.add(idx); idx }
\*   }
ShufflePeek1 ==
    /\ ~crashed
    /\ orderMode = "SHUFFLE"
    /\ repeatMode = "NONE"
    /\ supplierSize > 0
    /\ LET sz == EstimatedSize
           remSize == sz - Len(playedIndices)
       IN IF remSize <= 0 THEN FALSE
          ELSE IF Len(nextIndices) >= 2 THEN
               \* i=0 < lastIndex (Len-1) -> returns nextIndices[1], no mutation
               /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                              entryIndex, entry, playedIndices, orderMode, repeatMode,
                              nextIndices, nextId, crashed, crashReason,
                              staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
               /\ lastOp' = "ShufflePeek1_Hit"
          ELSE
               \* BUG IN CODE: range is 0..sz (inclusive of sz!), and i=0 < lastIndex is FALSE when Len=1!
               LET remSet == {x \in 0..sz : ~InSeq(playedIndices, x) /\ ~InSeq(nextIndices, x)}
               IN IF remSet = {} THEN
                      /\ crashed' = TRUE
                      /\ crashReason' = "SHUFFLE_EMPTY_REMAINING"
                      /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                                     entryIndex, entry, playedIndices, orderMode, repeatMode,
                                     nextIndices, nextId, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
                      /\ lastOp' = "ShufflePeek1_Crash"
                  ELSE \E pick \in remSet :
                      /\ nextIndices' = Append(nextIndices, pick)
                      /\ shuffleDupOrOob' = (shuffleDupOrOob \/ pick >= sz)
                      /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                                     entryIndex, entry, playedIndices, orderMode, repeatMode,
                                     nextId, crashed, crashReason, staleEndEvent, staleEndFiredWrong>>
                      /\ lastOp' = "ShufflePeek1_Add"

\* Models RandomOrderIndexProvider.provideIndices(amount=1) on empty/zero-size queue
RandomPeek1 ==
    /\ ~crashed
    /\ orderMode = "RANDOM"
    /\ repeatMode = "NONE"
    /\ IF Len(nextIndices) >= 1 THEN FALSE
       ELSE IF EstimatedSize <= 0 THEN
            /\ crashed' = TRUE
            /\ crashReason' = "RANDOM_NONPOSITIVE_SIZE"
            /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                           entryIndex, entry, playedIndices, orderMode, repeatMode,
                           nextIndices, nextId, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
            /\ lastOp' = "RandomPeek1_Crash"
       ELSE \E pick \in 0..(EstimatedSize - 1) :
            /\ nextIndices' = Append(nextIndices, pick)
            /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                           entryIndex, entry, playedIndices, orderMode, repeatMode,
                           nextId, crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
            /\ lastOp' = "RandomPeek1_Add"

\* Models QueueService.next(usePlaybackOrder=true, useRepeatMode=false) in DEFAULT mode
NextDefault ==
    /\ ~crashed
    /\ orderMode = "DEFAULT"
    /\ supplierSize > 0
    /\ LET sz == EstimatedSize
           rem == sz - entryIndex - 1
       IN /\ rem > 0
          /\ LET targetIdx == entryIndex + 1
                 sup == SupplyUpTo(fetched, supplierSize, removedInCurrent, nextId, targetIdx)
                 newFetched == sup.fetched
                 newEntry == IF targetIdx >= 0 /\ targetIdx < Len(newFetched)
                             THEN newFetched[targetIdx + 1] ELSE 0
             IN /\ fetched' = newFetched
                /\ nextId' = sup.nextId
                /\ playedIndices' = IF entryIndex # -1 THEN Append(playedIndices, entryIndex) ELSE playedIndices
                /\ entryIndex' = IF newEntry = 0 THEN -1 ELSE targetIdx
                /\ entry' = newEntry
                /\ UNCHANGED <<supplierSize, removedEntries, removedInCurrent, orderMode, repeatMode,
                               nextIndices, crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
                /\ lastOp' = "NextDefault"

\* Models QueueService.next(usePlaybackOrder=true, useRepeatMode=false) in SHUFFLE mode
NextShuffle ==
    /\ ~crashed
    /\ orderMode = "SHUFFLE"
    /\ supplierSize > 0
    /\ LET sz == EstimatedSize
           remSize == sz - Len(playedIndices)
       IN /\ remSize > 0
          /\ IF Len(nextIndices) >= 2 THEN
                 \* provideIndices returned nextIndices[1], then useNextIndex() removes index 0 -> Tail(nextIndices)
                 LET targetIdx == nextIndices[1]
                     sup == SupplyUpTo(fetched, supplierSize, removedInCurrent, nextId, targetIdx)
                     newFetched == sup.fetched
                     newEntry == IF targetIdx >= 0 /\ targetIdx < Len(newFetched)
                                 THEN newFetched[targetIdx + 1] ELSE 0
                 IN /\ nextIndices' = Tail(nextIndices)
                    /\ fetched' = newFetched
                    /\ nextId' = sup.nextId
                    /\ playedIndices' = IF entryIndex # -1 THEN Append(playedIndices, entryIndex) ELSE playedIndices
                    /\ entryIndex' = IF newEntry = 0 THEN -1 ELSE targetIdx
                    /\ entry' = newEntry
                    /\ UNCHANGED <<supplierSize, removedEntries, removedInCurrent, orderMode, repeatMode,
                                   crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
                    /\ lastOp' = "NextShuffle_Pop"
             ELSE
                 LET remSet == {x \in 0..sz : ~InSeq(playedIndices, x) /\ ~InSeq(nextIndices, x)}
                 IN IF remSet = {} THEN
                        /\ crashed' = TRUE
                        /\ crashReason' = "SHUFFLE_EMPTY_REMAINING"
                        /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                                       entryIndex, entry, playedIndices, orderMode, repeatMode,
                                       nextIndices, nextId, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
                        /\ lastOp' = "NextShuffle_Crash"
                    ELSE \E pick \in remSet :
                        \* provideIndices appended pick, then useNextIndex() removed nextIndices[1]!
                        LET afterAdd == Append(nextIndices, pick)
                            afterUse == Tail(afterAdd)
                            sup == SupplyUpTo(fetched, supplierSize, removedInCurrent, nextId, pick)
                            newFetched == sup.fetched
                            newEntry == IF pick >= 0 /\ pick < Len(newFetched)
                                        THEN newFetched[pick + 1] ELSE 0
                        IN /\ nextIndices' = afterUse
                           /\ fetched' = newFetched
                           /\ nextId' = sup.nextId
                           /\ playedIndices' = IF entryIndex # -1 THEN Append(playedIndices, entryIndex) ELSE playedIndices
                           /\ entryIndex' = IF newEntry = 0 THEN -1 ELSE pick
                           /\ entry' = newEntry
                           /\ shuffleDupOrOob' = (shuffleDupOrOob \/ pick >= sz)
                           /\ UNCHANGED <<supplierSize, removedEntries, removedInCurrent, orderMode, repeatMode,
                                          crashed, crashReason, staleEndEvent, staleEndFiredWrong>>
                           /\ lastOp' = "NextShuffle_Pick"

\* Models QueueService.removeEntry(fetched[pos]) (lines 123-144) in DEFAULT mode
RemoveEntry(pos) ==
    /\ ~crashed
    /\ orderMode = "DEFAULT"
    /\ pos \in 1..Len(fetched)
    /\ LET idx == pos - 1
           removedItem == fetched[pos]
           f1 == RemoveAt(fetched, pos)
           rem1 == removedEntries + 1
           remCur1 == removedInCurrent + 1
           played1 == ShiftRemove(playedIndices, idx)
           eIdx1 == IF entryIndex >= idx THEN entryIndex - 1 ELSE entryIndex
           nxt1 == ShiftRemove(nextIndices, idx)
           est1 == Max(Len(f1), supplierSize - rem1)
       IN IF entry = removedItem THEN
              \* Calls next(usePlaybackOrder=true, useRepeatMode=false)
              LET remDefault == est1 - eIdx1 - 1
              IN IF remDefault > 0 THEN
                     LET targetIdx == eIdx1 + 1
                         sup == SupplyUpTo(f1, supplierSize, remCur1, nextId, targetIdx)
                         f2 == sup.fetched
                         newEntry == IF targetIdx >= 0 /\ targetIdx < Len(f2)
                                     THEN f2[targetIdx + 1] ELSE 0
                     IN /\ fetched' = f2
                        /\ nextId' = sup.nextId
                        /\ removedEntries' = rem1
                        /\ removedInCurrent' = remCur1
                        /\ playedIndices' = IF eIdx1 # -1 THEN Append(played1, eIdx1) ELSE played1
                        /\ entryIndex' = IF newEntry = 0 THEN -1 ELSE targetIdx
                        /\ entry' = newEntry
                        /\ nextIndices' = nxt1
                        /\ UNCHANGED <<supplierSize, orderMode, repeatMode,
                                       crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
                        /\ lastOp' = "RemoveCurrent_Adv"
                 ELSE
                     \* BUG IN CODE: next() returns null, _entry is NEVER updated to null!
                     /\ fetched' = f1
                     /\ removedEntries' = rem1
                     /\ removedInCurrent' = remCur1
                     /\ playedIndices' = played1
                     /\ entryIndex' = eIdx1
                     /\ entry' = entry   \* stays pointing to removedItem!
                     /\ nextIndices' = nxt1
                     /\ UNCHANGED <<supplierSize, orderMode, repeatMode, nextId,
                                    crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
                     /\ lastOp' = "RemoveCurrent_NoNext"
          ELSE
              /\ fetched' = f1
              /\ removedEntries' = rem1
              /\ removedInCurrent' = remCur1
              /\ playedIndices' = played1
              /\ entryIndex' = eIdx1
              /\ entry' = entry
              /\ nextIndices' = nxt1
              /\ UNCHANGED <<supplierSize, orderMode, repeatMode, nextId,
                             crashed, crashReason, staleEndEvent, staleEndFiredWrong, shuffleDupOrOob>>
              /\ lastOp' = "RemoveOther"

\* Async MediaStreamEnded emitted by backend for current entry
EmitStreamEnded ==
    /\ ~crashed
    /\ entry # 0
    /\ staleEndEvent = 0
    /\ staleEndEvent' = entry
    /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                   entryIndex, entry, playedIndices, orderMode, repeatMode,
                   nextIndices, nextId, crashed, crashReason, staleEndFiredWrong, shuffleDupOrOob>>
    /\ lastOp' = "EmitStreamEnded"

\* QueueService.onInitialize lines 60-74 handles MediaStreamEnded asynchronously
HandleStreamEnded ==
    /\ ~crashed
    /\ staleEndEvent # 0
    /\ orderMode = "DEFAULT"
    /\ staleEndEvent' = 0
    /\ staleEndFiredWrong' = (staleEndFiredWrong \/ (entry # staleEndEvent /\ entry # 0))
    /\ UNCHANGED <<supplierSize, fetched, removedEntries, removedInCurrent,
                   entryIndex, entry, playedIndices, orderMode, repeatMode,
                   nextIndices, nextId, crashed, crashReason, shuffleDupOrOob>>
    /\ lastOp' = "HandleStreamEnded"

Next ==
    \/ \E n \in 1..MAX_Q : AddSupplier(n)
    \/ \E m \in {"DEFAULT", "SHUFFLE", "RANDOM"} : SwitchOrder(m)
    \/ \E r \in {"NONE", "ONCE", "INFINITE"} : SetRepeat(r)
    \/ ClearQueue
    \/ ShufflePeek1
    \/ RandomPeek1
    \/ NextDefault
    \/ NextShuffle
    \/ \E p \in 1..MAX_Q : RemoveEntry(p)
    \/ EmitStreamEnded
    \/ HandleStreamEnded

Spec == Init /\ [][Next]_vars

\* ==================== INVARIANTS ====================

\* 1. No uncaught exception in OrderIndexProvider (NoSuchElementException / IllegalArgumentException)
NoCrash == ~crashed

\* 2. _entry and _entryIndex must always agree with fetchedEntries
EntryIndexConsistent ==
    /\ (entry = 0) <=> (entryIndex = -1)
    /\ (entry # 0) => (entryIndex >= 0 /\ entryIndex < Len(fetched) /\ fetched[entryIndex + 1] = entry)

\* 3. Queue.estimatedSize must accurately reflect the current supplier after clear()
EstimatedSizeAccurate ==
    (supplierSize > 0) => (EstimatedSize = TrueRemainingSize)

\* 4. Shuffle/Random nextIndices must never retain indices out of bounds for current queue
NextIndicesInBounds ==
    (supplierSize > 0) => \A k \in 1..Len(nextIndices) : (nextIndices[k] >= 0 /\ nextIndices[k] < TrueRemainingSize)

\* 5. ShuffleOrderIndexProvider must never pick an out-of-bounds index (>= size)
NoShuffleOutOfBounds == ~shuffleDupOrOob

\* 6. Stale MediaStreamEnded from a previous item must not advance a newly selected item
NoStaleStreamEnd == ~staleEndFiredWrong

====
