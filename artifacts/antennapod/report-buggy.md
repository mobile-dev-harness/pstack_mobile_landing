# AntennaPodSleepTimer

TLC reached 9 states and 33 steps. The chart draws 9 states and 23 arrows.
The chart does not draw 9 steps that stay in one chart state.

## AutoEnableNotBlocked breaks
The shortest path has 2 steps:
0. Idle (no timer)
1. start 1-ep timer: EpisodeTimer active (>10s)
2. episode finishes naturally: DANGLING: dead ref blocks Auto-Enable

## NoZombieTimer breaks
The shortest path has 2 steps:
0. Idle (no timer)
1. start 1-ep timer: EpisodeTimer active (>10s)
2. skip-ending / seek to end: ZOMBIE: service=null, EventBus+Shake leaked

## StickyMatchesService breaks
The shortest path has 2 steps:
0. Idle (no timer)
1. start 1-ep timer: EpisodeTimer active (>10s)
2. skip-ending / seek to end: ZOMBIE: service=null, EventBus+Shake leaked

## ShakeOnlyNearExpiry breaks
The shortest path has 2 steps:
0. Idle (no timer)
1. start 1-ep timer: EpisodeTimer active (>10s)
2. skip-ending / seek to end: ZOMBIE: service=null, EventBus+Shake leaked

## Rules that hold
TypeOK, NoDeadlock
