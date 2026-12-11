# MediaStreamAndBackend

TLC reached more states than the chart budget of 500, so the chart draws only the bug paths: 16 states and 15 arrows.

## NoStopWithoutStart breaks
The shortest path has 2 steps:
0. exoState="IDLE" queueEntry=0 playedStaleItem=FALSE lastOp="Init" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
1. UserSelect: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="UserSelect" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
2. ExoErrorOnNewStream: exoState="IDLE" skippedValidItem=FALSE lastRepStream=1 queueEntry=1 playedStaleItem=FALSE lastOp="ExoErrorOnNewStream" stuckInIdleAfterPlay=FALSE resolvingItem=0 stopWithoutStart=TRUE exoCurrentStream=0 exoPreparedItems={} progressWhileStopped=FALSE preloadingItem=0 lastRepState="STOPPED" preparedWhileStopped=FALSE

## NoProgressWhileStopped breaks
The shortest path has 2 steps:
0. exoState="IDLE" queueEntry=0 playedStaleItem=FALSE lastOp="Init" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
1. UserSelect: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="UserSelect" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
2. RemoteSendUpdate: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="RemoteSendUpdate" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=TRUE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0

## NoPlayStaleItem breaks
The shortest path has 4 steps:
0. exoState="IDLE" queueEntry=0 playedStaleItem=FALSE lastOp="Init" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
1. UserSelect: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="UserSelect" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
2. StartResolve: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="StartResolve" resolvingItem=1 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
3. UserSelect: exoState="IDLE" queueEntry=2 playedStaleItem=FALSE lastOp="UserSelect" resolvingItem=1 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
4. FinishResolveOk: exoState="PLAYING" queueEntry=2 playedStaleItem=TRUE lastOp="FinishResolveOk" resolvingItem=0 stopWithoutStart=FALSE lastRepState="PLAYING" skippedValidItem=FALSE exoCurrentStream=1 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={1} preloadingItem=0 lastRepStream=1

## NoSkipValidItem breaks
The shortest path has 4 steps:
0. exoState="IDLE" queueEntry=0 playedStaleItem=FALSE lastOp="Init" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
1. UserSelect: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="UserSelect" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
2. StartResolve: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="StartResolve" resolvingItem=1 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
3. UserSelect: exoState="IDLE" queueEntry=2 playedStaleItem=FALSE lastOp="UserSelect" resolvingItem=1 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
4. FinishResolveFail: exoState="IDLE" queueEntry=3 playedStaleItem=FALSE lastOp="FinishResolveFail" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=TRUE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0

## NoPrepareWhileStopped breaks
The shortest path has 6 steps:
0. exoState="IDLE" queueEntry=0 playedStaleItem=FALSE lastOp="Init" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
1. UserSelect: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="UserSelect" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
2. StartResolve: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="StartResolve" resolvingItem=1 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
3. FinishResolveOk: exoState="PLAYING" queueEntry=1 playedStaleItem=FALSE lastOp="FinishResolveOk" resolvingItem=0 stopWithoutStart=FALSE lastRepState="PLAYING" skippedValidItem=FALSE exoCurrentStream=1 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={1} preloadingItem=0 lastRepStream=1
4. StartPreload: exoState="PLAYING" queueEntry=1 playedStaleItem=FALSE lastOp="StartPreload" resolvingItem=0 stopWithoutStart=FALSE lastRepState="PLAYING" skippedValidItem=FALSE exoCurrentStream=1 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={1} preloadingItem=2 lastRepStream=1
5. UserStop: exoState="IDLE" queueEntry=0 playedStaleItem=FALSE lastOp="UserStop" resolvingItem=0 stopWithoutStart=FALSE lastRepState="STOPPED" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={1} preloadingItem=2 lastRepStream=1
6. FinishPreload: exoState="PREPARED" queueEntry=0 playedStaleItem=FALSE lastOp="FinishPreload" resolvingItem=0 stopWithoutStart=FALSE lastRepState="STOPPED" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=TRUE exoPreparedItems={1, 2} preloadingItem=0 lastRepStream=1

## NoStuckInIdleAfterPlay breaks
The shortest path has 7 steps:
0. exoState="IDLE" queueEntry=0 playedStaleItem=FALSE lastOp="Init" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
1. UserSelect: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="UserSelect" resolvingItem=0 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
2. StartResolve: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="StartResolve" resolvingItem=1 stopWithoutStart=FALSE lastRepState="NONE" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={} preloadingItem=0 lastRepStream=0
3. FinishResolveOk: exoState="PLAYING" queueEntry=1 playedStaleItem=FALSE lastOp="FinishResolveOk" resolvingItem=0 stopWithoutStart=FALSE lastRepState="PLAYING" skippedValidItem=FALSE exoCurrentStream=1 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={1} preloadingItem=0 lastRepStream=1
4. UserStop: exoState="IDLE" queueEntry=0 playedStaleItem=FALSE lastOp="UserStop" resolvingItem=0 stopWithoutStart=FALSE lastRepState="STOPPED" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={1} preloadingItem=0 lastRepStream=1
5. UserSelect: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="UserSelect" resolvingItem=0 stopWithoutStart=FALSE lastRepState="STOPPED" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={1} preloadingItem=0 lastRepStream=1
6. StartResolve: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="StartResolve" resolvingItem=1 stopWithoutStart=FALSE lastRepState="STOPPED" skippedValidItem=FALSE exoCurrentStream=0 progressWhileStopped=FALSE stuckInIdleAfterPlay=FALSE preparedWhileStopped=FALSE exoPreparedItems={1} preloadingItem=0 lastRepStream=1
7. FinishResolveOk: exoState="IDLE" queueEntry=1 playedStaleItem=FALSE lastOp="FinishResolveOk" resolvingItem=0 stopWithoutStart=FALSE lastRepState="STOPPED" skippedValidItem=FALSE exoCurrentStream=1 progressWhileStopped=FALSE stuckInIdleAfterPlay=TRUE preparedWhileStopped=FALSE exoPreparedItems={1} preloadingItem=0 lastRepStream=1

## Rules not checked
NoDeadlock
TLC stopped with exit 255 before it checked this rule:
```
Error: TLC threw an unexpected exception.
This was probably caused by an error in the spec or model.
See the User Output or TLC Console for clues to what happened.
The exception was a java.lang.ArithmeticException
: Division by zero
```
