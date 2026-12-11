# AntennaPod：睡眠定时器状态机 3 个实锤缺陷全链路实录

- **目标仓库**：[`AntennaPod/AntennaPod`](https://github.com/AntennaPod/AntennaPod)（Android 开源播客播放器，★8.4k+）
- **基线版本**：`develop @ 69ed9d1`
- **覆盖模块**：`playback/service`（`Media3PlaybackService`、`EpisodeSleepTimer`、`ClockSleepTimer`、`SleepTimerUpdatedEvent`）
- **交付成果**：**3 个实锤状态机缺陷** → 拆分为 **2 组独立 Issue + PR**（[Issue #9000](https://github.com/AntennaPod/AntennaPod/issues/9000) / [PR #9002](https://github.com/AntennaPod/AntennaPod/pull/9002)、[Issue #9001](https://github.com/AntennaPod/AntennaPod/issues/9001) / [PR #9003](https://github.com/AntennaPod/AntennaPod/pull/9003)），上游 CI **12/12 全绿**，`PR #9003` 已获社区贡献者 `ibrahim-iqbal` **APPROVED**。
- **原始档案**：[`artifacts/antennapod/`](https://github.com/mobile-dev-harness/pstack_mobile_landing/tree/main/artifacts/antennapod)（含 TLA+ 故障/修复双模型、TLC 输出、Robolectric 复现测试与两个 Unified Patch）。

---

## 一、如何被 pstack 发现（Discover）

### 1.1 状态机建模与 4 条业务不变式

在 `AntennaPod` 中，睡眠定时器横跨 **播放服务字段**（`Media3PlaybackService.sleepTimer`）、**EventBus 订阅与 Sticky 事件**、以及 **硬件加速度计监听**（`ShakeListener`）四套独立状态。人工代码审阅极易忽略跨组件交错路径。

我们按 `pstack` 的 `/create-formal-verification-skill` 与 `/statechart` 流程，将 `Media3PlaybackService` × `ClockSleepTimer` × `EpisodeSleepTimer` 抽象为 6 个核心状态变量的 TLA+ 模型（`AntennaPodSleepTimer.tla`）：

```tla
VARIABLES
    mode,          \* "None" | "Clock" | "Episode"
    phase,         \* "Off" | "Far" (>10s or >1 ep) | "Near" (<10s on last ep) | "Zero" (timeLeft==0)
    serviceRef,    \* "Null" | "Live" | "Dead" (Media3PlaybackService.sleepTimer)
    busReg,        \* BOOLEAN: timer instance registered on EventBus.getDefault()
    shakeReg,      \* BOOLEAN: ShakeListener registered on SensorManager
    stickyActive   \* BOOLEAN: sticky SleepTimerUpdatedEvent reports active
```

并定下 4 条人话级业务红线作为 TLA+ `INVARIANT`：

1. **`NoZombieTimer`**：只要服务认为没有活跃定时器（`serviceRef = "Null"`），定时器绝不能还挂在 EventBus 或传感器上。
2. **`StickyMatchesService`**：EventBus 的 sticky 状态（驱动通知栏图标）必须与服务真实状态一致。
3. **`AutoEnableNotBlocked`**：定时器一旦结束，`serviceRef` 绝不能残留成非空死引用（`"Dead"`），否则 `Media3PlaybackService:441` 会静默跳过自动开启睡眠定时。
4. **`ShakeOnlyNearExpiry`**：在远离到期（`phase = "Far"`，如重置回 30 分钟或延长后）时，`ShakeListener` 加速度计必须已注销。

### 1.2 TLC 穷举与 `/statechart` 故障状态图

使用 `pstack/skills/statechart/scripts/statechart` + 官方 `tla2tools.jar v1.7.4` 对 `AntennaPodSleepTimer.tla` 进行全状态空间穷举，共到达 **9 个状态、33 条迁移**，上述 **4 条不变式全部被 2–3 步最短反例击穿**：

```mermaid
stateDiagram-v2
  s0: Idle (no timer)
  s1: ClockTimer active (>10s)
  s2: EpisodeTimer active (>10s)
  s3: DANGLING - dead ref blocks Auto-Enable
  s4: ClockTimer expiring (<10s, Shake on)
  s5: EpisodeTimer expiring (<10s, Shake on)
  s6: ZOMBIE - service=null, EventBus+Shake leaked
  s7: ClockTimer >10s (LEAKED ShakeListener)
  s8: EpisodeTimer >10s (LEAKED ShakeListener)

  [*] --> s0
  s0 --> s1: start clock timer
  s0 --> s2: start 1-ep timer
  s1 --> s0: user disables timer
  s1 --> s4: enter last 10s
  s2 --> s0: user disables timer
  s2 --> s3: episode finishes naturally
  s2 --> s5: enter last 10s
  s2 --> s6: skip-ending / seek to end
  s3 --> s0: user disables timer
  s3 --> s1: start clock timer
  s3 --> s2: start 1-ep timer
  s4 --> s0: expires or user disables
  s4 --> s7: shake reset / extend timer
  s5 --> s0: user disables timer
  s5 --> s3: episode finishes naturally
  s5 --> s6: skip-ending / seek to end
  s5 --> s8: shake reset / extend timer
  s7 --> s0: user disables timer
  s7 --> s4: enter last 10s
  s8 --> s0: user disables timer
  s8 --> s3: episode finishes naturally
  s8 --> s5: enter last 10s
  s8 --> s6: skip-ending / seek to end

  classDef idle fill:#eff6ff,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#f0fdfa,stroke:#0d9488,color:#134e4a
  classDef bug fill:#fef2f2,stroke:#dc2626,stroke-width:2.5px,color:#991b1b
  class s0 idle
  class s1,s2,s4,s5 ok
  class s3,s6,s7,s8 bug
```

### 1.3 击穿的 3 个根因链（含历史疑难 Issue 命中）

1. **AP-01（高危 · 2 步反例）— `EpisodeSleepTimer` 跳过片尾或拖到结尾泄漏成僵尸定时器**
   - **最短路径**：`Idle -> start 1-ep timer -> skip-ending / seek to end -> ZOMBIE`
   - **源码链**：跳过片尾（`Media3PlaybackService.java:560`）或手动拖动调用 `player.seekTo(duration)`，发出 `PlaybackPositionEvent(duration, duration)` → `EpisodeSleepTimer.playbackPositionUpdate()`（`:31-44`）算出 `currentEpisodeTimeLeft = 0`，发送非 sticky 的 `SleepTimerUpdatedEvent.updated(1, 0)` 并调用 `notifyAboutExpiry()` 注册加速度计 `ShakeListener` → `SleepTimerUpdatedEvent.isOver()` 以 `millisValue == 0` 判定定时结束 → `Media3PlaybackService.onSleepTimerUpdated()`（`:964-970`）直接暂停播放并置 `sleepTimer = null`，**全程漏掉 `sleepTimer.stop()`**。
   - **真实后果**：实例永久留在 EventBus 上且因 `service.sleepTimer == null` 用户点“关闭定时”也停不掉它；加速度计泄漏；通知栏 sticky 图标常亮；后续播任何新剧集到最后 10 秒都会幽灵降音（50%/10%）甚至自动暂停。**核查历史 Issue 后确认，这正是社区长期无法复现的 `#8712` 与主维护者临时兜底 `#8593` 的真正根因。**
2. **AP-02（中高危 · 2 步反例）— `EpisodeSleepTimer` 自然到期残留死引用阻断自动定时**
   - **最短路径**：`Idle -> start 1-ep timer -> episode finishes naturally -> DANGLING`
   - **源码链**：`Media3PlaybackService.handlePlaybackEnded()`（`:882-896`）调 `shouldContinueToNextEpisode()` 触发 `stop()` 并发出 `cancelled()` 事件，但 `handlePlaybackEnded()` 和 `onSleepTimerUpdated(isCancelled)` 均未把 `sleepTimer` 置 `null`。后续在自动定时时段再次起播时，`onIsPlayingChanged()`（`:441`）判断 `sleepTimer == null` 恒为 `false`，静默跳过自动定时。
3. **AP-03（中危 · 3 步反例）— 摇一摇重置或延长后 `ShakeListener` 永久不注销**
   - **最短路径**：`Idle -> start 30m timer -> enter last 10s (register ShakeListener) -> shake reset / extend -> LEAKED`
   - **源码链**：`ClockSleepTimer.updateRemainingTime()`（`:137-147`）重置了 `hasVibrated = false`（接续上游 `#8945`），但遗漏了 `shakeListener.pause(); shakeListener = null;`。重置回 30 分钟或延长到 40 分钟后，加速度计仍在 `SENSOR_DELAY_UI` 持续耗电并随时误触重置。

---

## 二、如何被复现（Reproduce）

按 `pstack` 铁律，我们将 3 条 TLC 反例 1:1 翻译为运行在**未修改生产源码**上的 Robolectric JUnit 复现测试 `Media3SleepTimerReplayTest.java`（完整代码归档在 `artifacts/antennapod/Media3SleepTimerReplayTest.java`）：

```java
@Test
public void bug1_episodeSleepTimerLeaksZombieOnEventBusAndSensorWhenSeekReachesEnd() throws Exception {
    EpisodeSleepTimer timer = new EpisodeSleepTimer(context);
    setField(service, "sleepTimer", timer);

    // TLC Step 1: start 1-episode sleep timer
    timer.start(1);

    // TLC Step 2: SkipEnding or seek hits position == duration
    EventBus.getDefault().post(new PlaybackPositionEvent(60_000, 60_000));

    // Service paused and nulled sleepTimer WITHOUT calling stop()
    verify(mockPlayer).pause();
    assertNull(getField(service, "sleepTimer"));

    // 4 concrete failure symptoms observed on unmodified AntennaPod @ 69ed9d1:
    assertTrue(EventBus.getDefault().isRegistered(timer));                  // 1) EventBus 僵尸残留
    assertEquals(1, shadowSensorManager.getListeners().size());             // 2) 加速度计传感器泄漏
    SleepTimerUpdatedEvent sticky = EventBus.getDefault().getStickyEvent(SleepTimerUpdatedEvent.class);
    assertFalse(sticky.isCancelled());                                      // 3) 通知栏 sticky 仍为激活态
    EventBus.getDefault().post(new PlaybackPositionEvent(55_000, 60_000));
    verify(mockPlayer, atLeastOnce()).setVolume(0.5f);                      // 4) 新剧集幽灵淡出音量
}
```

在未改动的 `develop @ 69ed9d1` 上执行：

```bash
./gradlew :playback:service:testFreeDebugUnitTest
```

**复现结果**：3 个缺陷复现用例 **3/3 全部命中证实**，无一依赖猜测。

---

## 三、如何被修复（Fix）

与维护者审阅习惯对齐，我们将 3 个缺陷按职责拆为 **2 个独立分支**（基于 `develop @ 69ed9d1`），生产代码总计仅 **+12 / -0 行**：

### 分支 1：`fix/episode-sleep-timer-lifecycle`（`47831bc` → [PR #9002](https://github.com/AntennaPod/AntennaPod/pull/9002)，修复 AP-01 & AP-02）

1. **`EpisodeSleepTimer.java`（+3 行）**：`currentEpisodeTimeLeft <= 0` 时直接 `return`，不再发出虚假 `isOver()` 或注册 `ShakeListener`，交由 `handlePlaybackEnded()` 正常收尾。
2. **`Media3PlaybackService.java`（+5 行）**：
   - 在 `handlePlaybackEnded()` 剧集定时结束分支置 `sleepTimer = null`；
   - 在 `onSleepTimerUpdated(isOver)` 置空前防御性调用 `expiredTimer.stop()`（防任何未来路径遗漏清理，且通过 `expiredTimer.isActive()` 避免对已停止的 `ClockSleepTimer` 重复触发）。

```diff
--- a/playback/service/src/main/java/de/danoeh/antennapod/playback/service/Media3PlaybackService.java
+++ b/playback/service/src/main/java/de/danoeh/antennapod/playback/service/Media3PlaybackService.java
@@ -882,6 +882,7 @@ public class Media3PlaybackService extends MediaLibraryService {
         if (sleepTimer != null && sleepTimer.isActive()) {
             sleepTimer.episodeFinishedPlayback();
             if (!sleepTimer.shouldContinueToNextEpisode()) {
+                sleepTimer = null;
                 int startPosition = playbackStartPosition;
@@ -967,7 +968,11 @@ public class Media3PlaybackService extends MediaLibraryService {
                 applyVolumeAdaption(1.0f);
                 player.pause();
             }
+            SleepTimer expiredTimer = sleepTimer;
             sleepTimer = null;
+            if (expiredTimer != null && expiredTimer.isActive()) {
+                expiredTimer.stop();
+            }
             sessionCallback.refreshNotification(mediaSession);

--- a/playback/service/src/main/java/de/danoeh/antennapod/playback/service/internal/EpisodeSleepTimer.java
+++ b/playback/service/src/main/java/de/danoeh/antennapod/playback/service/internal/EpisodeSleepTimer.java
@@ -34,6 +34,9 @@ public class EpisodeSleepTimer extends ClockSleepTimer {
         if (isEndingThisEpisode(playbackPositionEvent.getPosition())) {
+            if (currentEpisodeTimeLeft <= 0) {
+                return;
+            }
```

### 分支 2：`fix/clock-sleep-timer-shake-leak`（`efa9427` → [PR #9003](https://github.com/AntennaPod/AntennaPod/pull/9003)，修复 AP-03）

**`ClockSleepTimer.java`（+4 行）**：在 `updateRemainingTime()` 中同步暂停并清空 `shakeListener`（`reset()` 与延长操作均走此方法，且下次再次进入最后 10 秒时 `notifyAboutExpiry()` 会在 `shakeListener == null` 时按需重建）。

```diff
--- a/playback/service/src/main/java/de/danoeh/antennapod/playback/service/internal/ClockSleepTimer.java
+++ b/playback/service/src/main/java/de/danoeh/antennapod/playback/service/internal/ClockSleepTimer.java
@@ -137,6 +137,10 @@ public class ClockSleepTimer implements SleepTimer {
     public void updateRemainingTime(long waitingTimeOrEpisodes) {
         this.timeLeft = waitingTimeOrEpisodes;
         hasVibrated = false;
+        if (shakeListener != null) {
+            shakeListener.pause();
+            shakeListener = null;
+        }
     }
```

---

## 四、修复后如何验证（Verify）

### 4.1 形式化模型收敛验证（`AntennaPodSleepTimerFixed.tla`）

将修复逻辑同步进 `AntennaPodSleepTimerFixed.tla` 重跑 TLC：状态空间从 **9 状态 / 33 迁移** 收敛为 **5 个干净状态 / 20 迁移（10 条可视化转移）**，全部 **6 条不变式**（`TypeOK`、`NoZombieTimer`、`StickyMatchesService`、`AutoEnableNotBlocked`、`ShakeClearedAfterResetOrExtend`、`NoDeadlock`）**100% 通过（`exit 0`）**：

```mermaid
stateDiagram-v2
  s0: Idle (no timer)
  s1: ClockTimer active (>10s)
  s2: EpisodeTimer active (>10s)
  s3: ClockTimer expiring (<10s, Shake on)
  s4: EpisodeTimer expiring (<10s, Shake on)

  [*] --> s0
  s0 --> s1: start clock timer
  s0 --> s2: start 1-ep timer
  s1 --> s0: user disables timer
  s1 --> s3: enter last 10s
  s2 --> s0: user disables or episode finishes naturally
  s2 --> s4: enter last 10s
  s3 --> s0: expires or user disables
  s3 --> s1: shake reset / extend timer (Shake cleared)
  s4 --> s0: user disables or episode finishes naturally
  s4 --> s2: shake reset / extend timer (Shake cleared)

  classDef idle fill:#eff6ff,stroke:#2563eb,color:#1e3a8a
  classDef ok fill:#f0fdfa,stroke:#0d9488,color:#134e4a
  class s0 idle
  class s1,s2,s3,s4 ok
```

### 4.2 本地测试与官方静态检查

| 验证项 | PR #9002（分支 1） | PR #9003（分支 2） |
| :--- | :--- | :--- |
| 新增回归单测 | `EpisodeSleepTimerTest` + `Media3PlaybackServiceSleepTimerTest`（共 5 个用例） | `ClockSleepTimerTest`（新增 2 个用例） |
| `:playback:service:testFreeDebugUnitTest` | **12 / 12 PASSED** | **9 / 9 PASSED** |
| `:playback:service:checkstyle` | **PASSED** | **PASSED** |
| `:playback:service:spotbugsFreeDebug` | **PASSED** | **PASSED** |
| `:playback:service:lintFreeDebug` | **PASSED** | **PASSED** |

### 4.3 上游 GitHub Actions CI 与社区评审

- **PR #9002**：上游 GitHub Actions **12 / 12 全部通过**（`PR Conventions`、`Gradle Wrapper Validation`、`Static Code Analysis`、3 组 `Unit Test`、5 组 Android `Emulator Test`、`CI Summary`），`MERGEABLE / CLEAN`，等待维护者合入。
- **PR #9003**：上游 GitHub Actions **12 / 12 全部通过**，`MERGEABLE / CLEAN`，且已获社区贡献者 `ibrahim-iqbal`（`CONTRIBUTOR`）针对最新提交 `efa9427` 的 **`APPROVED`** Review（确认 `reset()` 经由 `updateRemainingTime()` 覆盖两条路径，且 `notifyAboutExpiry()` 在 `shakeListener == null` 时会重建监听）。
- **未运行项说明**：本地未执行全仓其他无关模块及真机手工 UI 交互回归（上游 CI 已覆盖 5 组 Android 模拟器自动化测试）。
