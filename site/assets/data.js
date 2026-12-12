window.PSTACK_DATA = {
  repoBaseUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing',

  pipelineStages: {
    discover: {
      tag: 'STAGE 01 · DISCOVER / 如何被 pstack 发现',
      text: '按模块特征双路切入：对异步播放状态机与并发队列，用 TLA+ / TLC（pstack /statechart + tla2tools.jar v1.7.4）对齐主线程与协程中断点穷举 2–7 步最短反例；对 Jetpack Compose 生命周期、第三方依赖（如 smbj-0.14.0 字节码）与网络协议边界，用白盒追踪挖掘隐式契约违背。'
    },
    reproduce: {
      tag: 'STAGE 02 · REPRODUCE / 如何被真实复现',
      text: '严格执行 principle-prove-it-works：任何模型反例或静态线索，必须在未改动目标源码上先跑出真实失败单测（Robolectric / Kotest / JUnit / 本地 HttpServer）才计入实锤。未跑实测的 2 条线索（ExoPlayerBackend、DecoderRecoveryManager）明确隔离，绝不混入修复列表。'
    },
    fix: {
      tag: 'STAGE 03 · FIX / 如何被最小修复',
      text: '按根因域拆为 11 个单职责分支，直击根因不打胶水补丁：补齐资源注销与引用置空（AntennaPod 仅 +12/-0 行）、collectLatest + 透传 CancellationException 取消陈旧协程（Jellyfin）、停止误关共享 DiskShare / 拆分 FTP 断开步骤 / RFC 3986 路径编码（Next Player）。'
    },
    verify: {
      tag: 'STAGE 04 · VERIFY / 修复后如何验证',
      text: '四层递进校验：修改后 TLA+ 模型穷举收敛全绿（exit 0）→ 改前必挂 / 改后全绿回归单测 → 仓库官方静态门禁（Checkstyle / SpotBugs / Lint / Detekt / ktlintCheck）→ 上游 CI 矩阵与社区评审。同时强制标注未运行的验证边界。'
    }
  },

  repos: {
    antennapod: {
      name: 'AntennaPod / AntennaPod',
      subtitle: 'Android 开源播客播放器（★8.4k+）· 基线 develop @ 69ed9d1 · 模块 playback:service',
      summary: '通过 TLA+ / TLC 对 Media3PlaybackService × SleepTimer 状态机建模，在 9 状态空间内一次性击穿 4 条业务不变式，挖出社区长期无法复现的僵尸定时器 #8712 根因，拆为 2 组极简 PR 提交上游，CI 12/12 全绿。',
      links: [
        { label: 'Issue #9000', url: 'https://github.com/AntennaPod/AntennaPod/issues/9000' },
        { label: 'PR #9002 (CI 12/12)', url: 'https://github.com/AntennaPod/AntennaPod/pull/9002' },
        { label: 'Issue #9001', url: 'https://github.com/AntennaPod/AntennaPod/issues/9001' },
        { label: 'PR #9003 (APPROVED)', url: 'https://github.com/AntennaPod/AntennaPod/pull/9003' },
        { label: 'TLA+ & Patch 档案 ↗', url: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/tree/main/artifacts/antennapod' }
      ],
      dossiers: [
        {
          id: 'AP-01 / AP-02',
          anchor: 'case-ap-01',
          title: 'EpisodeSleepTimer 跳过片尾僵尸泄漏 & 自然到期阻断自动定时',
          branch: 'fix/episode-sleep-timer-lifecycle @ 47831bc',
          badges: [
            { text: '高危 · 命中 #8712 / #8593', tone: 'red' },
            { text: 'PR #9002 · OPEN', tone: 'blue' },
            { text: 'CI 12/12 全绿', tone: 'green' }
          ],
          discover: '对 Media3PlaybackService 与 SleepTimer 建 6 变量 TLA+ 模型。TLC 2 步最短反例分别击穿 NoZombieTimer、StickyMatchesService 与 AutoEnableNotBlocked：① 跳过片尾或拖到末尾触发 PlaybackPositionEvent(duration, duration)，EpisodeSleepTimer 发出非 sticky 的 updated(1, 0) 并注册 ShakeListener，Service 判定 isOver() 后直接置 sleepTimer = null 漏调 stop()；② 自然播完后 handlePlaybackEnded() 调完 stop() 却漏置 sleepTimer = null，阻断第 441 行自动定时。',
          reproduce: '在未改动 develop @ 69ed9d1 上编写 Robolectric 复现测试 Media3SleepTimerReplayTest，实测观测到 4 个故障现象同时成立：EventBus.isRegistered(timer) == true、加速度计监听数 == 1、sticky 事件仍为激活态、且后续播放新剧集到最后 10 秒时被僵尸定时器幽灵调用 player.setVolume(0.5f)。',
          fix: '生产代码仅改动 2 个文件 +8/-0 行：① EpisodeSleepTimer.java 在 currentEpisodeTimeLeft <= 0 时直接 return，交由 handlePlaybackEnded() 正常收尾；② Media3PlaybackService.java 在自然结束分支置 sleepTimer = null，并在 onSleepTimerUpdated(isOver) 置空前防御性调用 expiredTimer.stop()。',
          verify: '① 修复模型 AntennaPodSleepTimerFixed.tla 收敛为 5 状态 / 10 迁移，6 条不变式全绿（exit 0）；② 新增 EpisodeSleepTimerTest + Media3PlaybackServiceSleepTimerTest（5 条回归用例），:playback:service:testFreeDebugUnitTest 12/12 PASSED；③ checkstyle / spotbugsFreeDebug / lintFreeDebug 全过；④ 上游 GitHub Actions 12/12 全绿（含 5 组 Android 模拟器测试）。',
          diff: `--- a/playback/service/.../Media3PlaybackService.java
+++ b/playback/service/.../Media3PlaybackService.java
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

--- a/playback/service/.../internal/EpisodeSleepTimer.java
+++ b/playback/service/.../internal/EpisodeSleepTimer.java
@@ -34,6 +34,9 @@ public class EpisodeSleepTimer extends ClockSleepTimer {
         if (isEndingThisEpisode(playbackPositionEvent.getPosition())) {
+            if (currentEpisodeTimeLeft <= 0) {
+                return;
+            }`,
          reproCode: `// Media3SleepTimerReplayTest.java (未改动 develop @ 69ed9d1 实测)
timer.start(1);
EventBus.getDefault().post(new PlaybackPositionEvent(60_000, 60_000));

verify(mockPlayer).pause();
assertNull(getField(service, "sleepTimer"));                 // Service 已置空
assertTrue(EventBus.getDefault().isRegistered(timer));       // BUG: 仍在 EventBus
assertEquals(1, shadowSensorManager.getListeners().size());  // BUG: 加速度计泄漏
EventBus.getDefault().post(new PlaybackPositionEvent(55_000, 60_000));
verify(mockPlayer, atLeastOnce()).setVolume(0.5f);           // BUG: 下集幽灵淡出音量`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/antennapod/patches/01-fix-episode-sleep-timer-lifecycle.patch'
        },
        {
          id: 'AP-03',
          anchor: 'case-ap-03',
          title: 'ClockSleepTimer 摇一摇重置或延长后永久泄漏 ShakeListener 加速度计',
          branch: 'fix/clock-sleep-timer-shake-leak @ efa9427',
          badges: [
            { text: '中危 · 传感器持续耗电', tone: 'amber' },
            { text: 'PR #9003 · APPROVED', tone: 'green' },
            { text: 'CI 12/12 全绿', tone: 'green' }
          ],
          discover: 'TLC 3 步最短反例击穿 ShakeOnlyNearExpiry：Idle → 开启 30 分钟定时 → 进入最后 10 秒注册 ShakeListener → 摇一摇 reset() 或点延长回到 >10s。检查 ClockSleepTimer.java:137-147 发现 updateRemainingTime() 重置了 hasVibrated = false（接续 #8945），却漏掉了注销 shakeListener。',
          reproduce: '在未改动源码上运行 Robolectric 复现测试，进入最后 10 秒后分别调用 timer.reset()（回 30 分钟）与 timer.updateRemainingTime(40 分钟)，断言观测到 ShadowSensorManager 监听数仍持续为 1。',
          fix: '在 ClockSleepTimer.updateRemainingTime() 中补齐 4 行释放逻辑：若 shakeListener != null，执行 shakeListener.pause(); shakeListener = null;。因 reset() 经由 updateRemainingTime() 执行，一处改动同时覆盖两条路径，再次进入最后 10 秒时 notifyAboutExpiry() 会按需重建。',
          verify: '① ClockSleepTimerTest 新增 2 条回归用例，:playback:service:testFreeDebugUnitTest 9/9 PASSED；② checkstyle / spotbugs / lint 全过；③ 上游 CI 12/12 全绿，并获社区贡献者 ibrahim-iqbal 提交 APPROVED Review。',
          diff: `--- a/playback/service/.../internal/ClockSleepTimer.java
+++ b/playback/service/.../internal/ClockSleepTimer.java
@@ -137,6 +137,10 @@ public class ClockSleepTimer implements SleepTimer {
     public void updateRemainingTime(long waitingTimeOrEpisodes) {
         this.timeLeft = waitingTimeOrEpisodes;
         hasVibrated = false;
+        if (shakeListener != null) {
+            shakeListener.pause();
+            shakeListener = null;
+        }
     }`,
          reproCode: `// Media3SleepTimerReplayTest.java (BUG 3 复现)
timer.start(30 * 60 * 1000L);
timer.updateRemainingTime(5_000L);
timer.playbackPositionUpdate(new PlaybackPositionEvent(0, 60_000));
assertEquals(1, shadowSensorManager.getListeners().size());

timer.reset(); // 摇一摇重置回 30 分钟
assertEquals(1, shadowSensorManager.getListeners().size()); // BUG: 传感器仍未注销`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/antennapod/patches/02-fix-clock-sleep-timer-shake-leak.patch'
        }
      ]
    },

    jellyfin: {
      name: 'jellyfin / jellyfin-androidtv',
      subtitle: 'Jellyfin Android TV 客户端（★4.8k+）· 基线 master @ 9ec1b7b · 模块 playback:core',
      summary: '用 QueueLifecycle.tla 与 MediaStreamAndBackend.tla 挖出 10 个实锤状态机与协程竞态缺陷（+ 1 个待验 ExoPlayerBackend 线索），本地全仓 151 Gradle tasks + Detekt 0 告警通过；因触及 Jellyfin LLM/AI 政策且未用官方 Issue 模板，已礼貌回复并主动撤回关闭 PR #6073/#6074，同时暂停第 3 分支推送。',
      links: [
        { label: 'Issue #6071 (CLOSED/AI Policy)', url: 'https://github.com/jellyfin/jellyfin-androidtv/issues/6071' },
        { label: 'PR #6073 (CLOSED · 已撤回)', url: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6073' },
        { label: 'Issue #6072 (CLOSED/AI Policy)', url: 'https://github.com/jellyfin/jellyfin-androidtv/issues/6072' },
        { label: 'PR #6074 (CLOSED · 已撤回)', url: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6074' },
        { label: 'TLA+ & Patch 档案 ↗', url: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/tree/main/artifacts/jellyfin-androidtv' }
      ],
      dossiers: [
        {
          id: 'JF-01 ~ JF-04',
          anchor: 'case-jf-01',
          title: 'Shuffle / RandomOrderIndexProvider 越界、缓存丢项、重复抽样与空队列崩溃',
          branch: 'fix/shuffle-random-order-index-provider @ 20618d2',
          badges: [
            { text: '4 个实锤缺陷', tone: 'green' },
            { text: 'PR #6073 · 触及 AI 政策已撤回/关闭', tone: 'red' },
            { text: '151 tasks PASSED', tone: 'blue' }
          ],
          discover: 'QueueLifecycle.tla 2–3 步反例击穿 NoCrash（空队列调 Random.nextInt(0)）与 NoShuffleOutOfBounds（ShuffleOrderIndexProvider.kt:20 闭区间 0..size 抽出越界下标 size）；源码交叉核对另发现缓存判断 i < nextIndices.lastIndex 静默丢弃预取项，及未排除 currentIndex 导致 peekNext 产出重复曲目。',
          reproduce: 'PlaybackStateMachineReproTests.kt（BUG-1a ~ 1d）在未改动 master @ 9ec1b7b 上 4/4 稳定复现失败：抓到下标 == size、连续 peekNext(1) 丢项、重复下标与 IllegalArgumentException 崩溃。',
          fix: 'ShuffleOrderIndexProvider 改用 0 until size、修正缓存判断 i <= nextIndices.lastIndex、构造 excluded 集合排除 currentIndex 与 playedIndices、多条预取用 removeAt 消除重复；RandomOrderIndexProvider 补 size <= 0 / amount <= 0 守卫并清理越界缓存；两者 useNextIndex() 改用 removeFirstOrNull()。',
          verify: '新增 8 条 Kotest 回归测试（RandomOrderIndexProviderTests + ShuffleOrderIndexProviderTests），本地跑通 :playback:core:testDebugUnitTest、detekt（0 告警）、:playback:core:lint 及全仓 ./gradlew test（151 tasks 全过）。',
          diff: `--- a/playback/core/src/main/kotlin/queue/order/ShuffleOrderIndexProvider.kt
+++ b/playback/core/src/main/kotlin/queue/order/ShuffleOrderIndexProvider.kt
@@ -13,22 +14,29 @@ internal class ShuffleOrderIndexProvider : OrderIndexProvider {
-		val remainingIndices = (0..size).filterNot {
-			it in playedIndices || it in nextIndices
-		}
-		List(min(amount, remainingItemsSize)) { i ->
-			if (i < nextIndices.lastIndex) nextIndices[i]
-			else remainingIndices.random().also { nextIndices.add(it) }
+		if (amount <= 0 || size <= 0) return emptyList()
+		val excluded = buildSet { addAll(playedIndices); if (currentIndex in 0 until size) add(currentIndex) }
+		nextIndices.removeAll { it !in 0 until size || it in excluded }
+		val remainingIndices = (0 until size).filterNotTo(mutableListOf()) { it in excluded || it in nextIndices }
+		return List(min(amount, nextIndices.size + remainingIndices.size)) { i ->
+			if (i <= nextIndices.lastIndex) nextIndices[i]
+			else remainingIndices.removeAt(Random.nextInt(remainingIndices.size)).also { nextIndices.add(it) }
 		}`,
          reproCode: `// PlaybackStateMachineReproTests.kt (未改动 master @ 9ec1b7b 4/4 复现失败)
test("BUG-1a: ShuffleOrderIndexProvider generates out-of-bounds index == size") {
    repeat(50) { seen.addAll(ShuffleOrderIndexProvider().provideIndices(3, 3, emptyList(), 0)) }
    seen.forEach { it shouldBeLessThan 3 } // FAILS: observed index 3!
}
test("BUG-1d: RandomOrderIndexProvider crashes on size == 0") {
    RandomOrderIndexProvider().provideIndices(1, 0, emptyList(), Queue.INDEX_NONE) // Throws IAE!
}`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/jellyfin-androidtv/patches/01-fix-shuffle-random-order-index-provider.patch'
        },
        {
          id: 'JF-05 ~ JF-08',
          anchor: 'case-jf-05',
          title: 'QueueService.clear() 状态泄漏、removeEntry() 残留已删项与过期结束事件误跳曲',
          branch: 'fix/queue-service-lifecycle @ 796d42e',
          badges: [
            { text: '4 个实锤缺陷', tone: 'green' },
            { text: 'PR #6074 · 触及 AI 政策已撤回/关闭', tone: 'red' },
            { text: '151 tasks PASSED', tone: 'blue' }
          ],
          discover: 'QueueLifecycle.tla 2–4 步反例依次击穿 EntryIndexConsistent（删当前末项后 _entry 未清）、EstimatedSizeAccurate（clear() 漏重置 removedEntries 扣减新队列长度）、NoStaleStreamEnd（延迟到达的旧曲 MediaStreamEnded 误跳过新曲）；全仓检索同时确认 OrderIndexProvider.reset() 零调用。',
          reproduce: 'PlaybackStateMachineReproTests.kt（BUG-2a ~ 2d）在未改动 master 上 4/4 复现失败，完整复现切新专辑播 1 首就停、大洗牌切小队列中断、删末项残留已删条目及旧流结束事件连跳两首。',
          fix: 'QueueService.clear() 补齐 removedEntries = 0 与 orderIndexProvider.reset()；MediaStreamEnded 顶部校验 if (currentEntry !== _entry.value) return@onEach；removeEntry() 删除当前项时不提前误改 _entryIndex，无下一项置 INDEX_NONE，有下一项传 saveHistory = false；顺手修空队列 repeat 返回 -1 边界。',
          verify: 'QueueServiceTests 新增 9 条 Kotest 单测，本地跑通 :playback:core:testDebugUnitTest、detekt（0 告警）、:playback:core:lint 及全仓 ./gradlew test（151 tasks 全过）。',
          diff: `--- a/playback/core/src/main/kotlin/queue/QueueService.kt
+++ b/playback/core/src/main/kotlin/queue/QueueService.kt
@@ -61,6 +61,8 @@ class QueueService internal constructor() : PlayerService(), Queue {
 			.onEach { event ->
 				val currentEntry = event.stream.queueEntry
+				if (currentEntry !== _entry.value) return@onEach
@@ -148,10 +163,12 @@ class QueueService internal constructor() : PlayerService(), Queue {
 		fetchedEntries.clear()
+		removedEntries = 0
 		_entries.value = emptyList()
 		_entry.value = null
 		_entryIndex.value = Queue.INDEX_NONE
 		currentQueueIndicesPlayed.clear()
+		orderIndexProvider.reset()`,
          reproCode: `// PlaybackStateMachineReproTests.kt (BUG-2d 过期 MediaStreamEnded 复现)
manager.queue.setIndex(0) // playing A
manager.queue.setIndex(1) // user manually skips to B
backend.emitMediaStreamEnd(makeStream(a)) // late end event for A
delay(100)
manager.queue.entry.value shouldBe b // FAILS on master: jumped to C!`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/jellyfin-androidtv/patches/02-fix-queue-service-lifecycle.patch'
        },
        {
          id: 'JF-09 / JF-10',
          anchor: 'case-jf-09',
          title: 'MediaStreamService 异步 IO 解析竞态（误跳新曲 & 停播后拉起旧曲）',
          branch: 'fix/media-stream-service-race @ 4859dc2',
          badges: [
            { text: '2 个实锤 + 1 待验线索', tone: 'amber' },
            { text: '本地已验 · 尊重 AI 政策暂停推送', tone: 'muted' }
          ],
          discover: 'MediaStreamAndBackend.tla 建模 Dispatchers.IO 挂起解析窗口，TLC 用 4 步反例击穿 NoSkipValidItem 与 NoPlayStaleItem、6 步反例击穿 NoPrepareWhileStopped（同时用 7 步反例抓出 ExoPlayerBackend.stop() 待验线索 LEAD-01）。',
          reproduce: 'MediaStreamServiceReproTests.kt 用 CompletableDeferred 精确卡住条目 A 的 IO 解析，切到 B 或调用 state.stop() 后再释放 A，在未改动 master 上 2/2 复现失败（B 被跳至 C；已停止播放器调用了 playItem(A)）。',
          fix: '将 entry.onEach 替换为 collectLatest 并在切换/停止时取消在途 preloadJob；在 ensureMediaStream() 的 runCatching 中显式 if (it is CancellationException) throw it 防止吞掉协程取消；解析恢复后再次核对 manager.queue.entry.value === entry 再调用 backend。',
          verify: '新增 MediaStreamServiceTests（3 条 Kotest 竞态与预加载取消用例），通过 :playback:core:testDebugUnitTest、detekt 与 lint；因该仓禁止 AI 贡献已主动停推。另注：LEAD-01（ExoPlayerBackend）未跑真实 ExoPlayer 单测，不计入修复。',
          diff: `--- a/playback/core/src/main/kotlin/mediastream/MediaStreamService.kt
+++ b/playback/core/src/main/kotlin/mediastream/MediaStreamService.kt
@@ -23,18 +23,26 @@ internal class MediaStreamService(
+	private var preloadJob: Job? = null
 	override suspend fun onInitialize() {
-		manager.queue.entry.onEach { entry ->
+		coroutineScope.launch(Dispatchers.Main) {
+			manager.queue.entry.collectLatest { entry ->
+				preloadJob?.cancel()
+				preloadJob = null
@@ -44,6 +52,7 @@ internal class MediaStreamService(
 			}.onFailure {
+				if (it is CancellationException) throw it
@@ -70,6 +79,7 @@ internal class MediaStreamService(
 		val hasMediaStream = entry.ensureMediaStream()
+		if (manager.queue.entry.value !== entry) return`,
          reproCode: `// MediaStreamServiceReproTests.kt (BUG-3a & BUG-3b)
manager.queue.addSupplier(SimpleSupplier(listOf(a, b, c)))
aStarted.await()
manager.queue.setIndex(1)   // user switched to B while A is on IO
aRelease.complete(null)     // stale A fails
delay(150)
manager.queue.entry.value shouldBe b // FAILS on master: skipped B to C!`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/jellyfin-androidtv/patches/03-fix-media-stream-service-race.patch'
        }
      ]
    },

    nextplayer: {
      name: 'anilbeesetti / nextplayer',
      subtitle: 'Kotlin + Compose + Media3 Android 视频播放器（★4.9k+）· 基线 main @ 17354e9 · 自带 AGENTS.md',
      summary: '仓库明确欢迎规范的 Agent 协作。本轮结合上游 Issue 溯源与白盒生命周期/字节码/协议栈审计，完成 6 个实锤缺陷的复现与独立分支修复（2 个命中上游 Open Issue、4 个白盒新发现），外加 1 个早期未跑单测线索。目前 0 已推送，等待确定推送批次。',
      links: [
        { label: '上游 Issue #2180', url: 'https://github.com/anilbeesetti/nextplayer/issues/2180' },
        { label: '上游 Issue #2157', url: 'https://github.com/anilbeesetti/nextplayer/issues/2157' },
        { label: '全部 6 份 Unified Patch ↗', url: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/tree/main/artifacts/nextplayer/patches' }
      ],
      dossiers: [
        {
          id: 'NP-01',
          anchor: 'case-np-01',
          title: '上游 Issue #2180：后台播放切回前台控制栏永不自动隐藏',
          branch: 'fix/controls-auto-hide-on-resume @ 07e1a6f',
          badges: [
            { text: '命中上游 #2180', tone: 'blue' },
            { text: 'Compose 生命周期', tone: 'green' },
            { text: '本地分支待推', tone: 'amber' }
          ],
          discover: '追踪 Issue #2180 检查 ControlsVisibilityState.kt：后台播放切回前台重建 ControlsVisibilityState 时初始 controlsVisible = true，但 player.isPlaying 早就是 true，不会触发 EVENT_IS_PLAYING_CHANGED，导致 autoHideControls() 永不调度；同时 remember 缺少 (player, hideAfter) key。',
          reproduce: '在 ControlsVisibilityStateTest.kt 新增 4 条用例覆盖已播放态进入 observe()、暂停态不误隐藏、取消协程清理定时任务，改前核心用例必挂。',
          fix: 'observe() 启动时若 controlsVisible && player.isPlaying 立即调度 autoHideControls()，finally 取消 autoHideControlsJob；补齐 remember(player, hideAfter) 与 LaunchedEffect(controlsVisibilityState)。',
          verify: 'ControlsVisibilityStateTest 8/8 PASSED + :feature:player:ktlintCheck PASSED。（未运行项：全仓测试 / assembleDebug / 模拟器手测）',
          diff: `--- a/feature/player/.../state/ControlsVisibilityState.kt
+++ b/feature/player/.../state/ControlsVisibilityState.kt
@@ -22,14 +22,17 @@ fun rememberControlsVisibilityState(player: Player, hideAfter: Duration)
-    val controlsVisibilityState = remember {
+    val controlsVisibilityState = remember(player, hideAfter) {
-    LaunchedEffect(key1 = player) { controlsVisibilityState.observe() }
+    LaunchedEffect(key1 = controlsVisibilityState) { controlsVisibilityState.observe() }
@@ -89,12 +92,19 @@ class ControlsVisibilityState(
     suspend fun observe() {
+        try {
+            if (controlsVisible && player.isPlaying) autoHideControls()
             player.listen { events -> ... }
+        } finally {
+            autoHideControlsJob?.cancel()
+        }
     }`,
          reproCode: `// ControlsVisibilityStateTest.kt (改前必挂回归用例)
// Given player.isPlaying == true before observe() starts (returning from background)
// Expect controls.controlsVisible transitions from true -> false after hideAfter`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/nextplayer/patches/01-fix-controls-auto-hide-on-resume.patch'
        },
        {
          id: 'NP-02',
          anchor: 'case-np-02',
          title: '上游 Issue #2157：M3U 含空格 / 方括号的绝对 URL 被静默丢弃',
          branch: 'fix/m3u-parser-urls-with-spaces @ 430cf53',
          badges: [
            { text: '命中上游 #2157', tone: 'blue' },
            { text: 'URI 解析边界', tone: 'green' },
            { text: '本地分支待推', tone: 'amber' }
          ],
          discover: '审计 M3UParser.kt:307-320：String.toUriOrNull() 对 http://localhost/a1 test.mp4 调 URI(this) 抛异常后，recoverCatching 里 require(":" !in this && "\\\\" !in this) 直接拦截全部带 scheme 的绝对 URL 并静默返回 null；parseUrl() 同样直接调 URI(url) 不支持空格。',
          reproduce: 'M3UParserTest.kt 新增 3 条用例覆盖含空格/方括号/裸 % URL、IPv6、保留合法 %20 防双编码，以及非法 host 空格 / .. / 反斜杠安全拒绝，改前含空格与方括号条目返回空列表。',
          fix: '新增 encodeAbsoluteHierarchicalUri() 仅对合法分层绝对 URI 的 path/query/fragment 做安全百分号转义（不破坏 %XX、拒绝 host 空格与反斜杠），parseUrl() 统一复用 toUriOrNull()。',
          verify: ':core:data:testDebugUnitTest 全部 23/23 PASSED + :core:data:ktlintCheck PASSED。',
          diff: `--- a/core/data/.../playlist/M3UParser.kt
+++ b/core/data/.../playlist/M3UParser.kt
@@ -42,7 +42,8 @@ class M3UParser(
-            val sourceUri = URI(url).takeIf { it.isValidNetworkUri(schemes = HTTP_SCHEMES) }
+            val sourceUri = url.toUriOrNull()
+                ?.takeIf { it.isValidNetworkUri(schemes = HTTP_SCHEMES) }
@@ -307,10 +308,14 @@ private fun String.toUriOrNull(): URI? = runCatching { URI(this) }
     .recoverCatching {
-        require(value = ':' !in this && '\\\\' !in this)
-        URI(null, null, this, null)
+        encodeAbsoluteHierarchicalUri()?.let(::URI) ?: run {
+            require(value = ':' !in this && '\\\\' !in this)
+            URI(null, null, this, null)
+        }
     }`,
          reproCode: `// M3UParserTest.kt
// Input:  https://example.com/My%20Shows/Episode 1 [1080p].mp4?token=a b#part 1
// Expect: https://example.com/My%20Shows/Episode%201%20%5B1080p%5D.mp4?token=a%20b#part%201
// Reject: http://localhost/my dir/../secret.mp4 & backslash paths`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/nextplayer/patches/02-fix-m3u-parser-urls-with-spaces.patch'
        },
        {
          id: 'NP-03',
          anchor: 'case-np-03',
          title: '白盒新发现：音量键广播接收器永久绑定在已废弃的 player == null 实例',
          branch: 'fix/volume-state-receiver-lifecycle @ fd98ec5',
          badges: [
            { text: '白盒新发现', tone: 'green' },
            { text: 'Compose Effect 漏 Key', tone: 'blue' },
            { text: '本地分支待推', tone: 'amber' }
          ],
          discover: '白盒审计 feature:player 全部 Compose Effect key：MediaPlayerContent 在 if (player == null) return 前调用 rememberVolumeState。启动时 player 从 null 变为 MediaController 重建 VolumeState，但 DisposableEffect(key1 = context) 未依赖 volumeState，导致系统 VOLUME_CHANGED_ACTION 广播永久绑在已废弃的旧实例上。',
          reproduce: '新建 Compose + Robolectric 测试 VolumeStateTest.kt，模拟首帧 player = null 重组为非空 player 后发送音量广播，改前稳定复现失败：expected:<10> but was:<5>。',
          fix: '将 remember、LaunchedEffect 与 DisposableEffect 统一绑定到完整参数（player, context, showVolumePanelIfHeadsetIsOn）与当前 volumeState 实例。',
          verify: 'VolumeStateTest 2/2 PASSED + :feature:player:ktlintCheck PASSED。',
          diff: `--- a/feature/player/.../state/VolumeState.kt
+++ b/feature/player/.../state/VolumeState.kt
@@ -37,16 +37,23 @@ fun rememberVolumeState(player: Player?, showVolumePanelIfHeadsetIsOn: Boolean)
-    val volumeState = remember(player) {
+    val volumeState = remember(player, context, showVolumePanelIfHeadsetIsOn) {
         VolumeState(player = player, context = context, ...)
     }
-    LaunchedEffect(key1 = player) { volumeState.initialize() }
-    DisposableEffect(key1 = context) { volumeState.handleLifecycle(disposableEffectScope = this) }
+    LaunchedEffect(key1 = volumeState) { volumeState.initialize() }
+    DisposableEffect(context, volumeState) { volumeState.handleLifecycle(disposableEffectScope = this) }`,
          reproCode: `// VolumeStateTest.kt (Compose + Robolectric)
// Frame 1: player = null -> DisposableEffect registers receiver on old VolumeState
// Frame 2: player = fakePlayer -> new VolumeState created, old receiver still active
// Broadcast VOLUME_CHANGED_ACTION(volume = 10) -> before fix: expected:<10> but was:<5>`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/nextplayer/patches/03-fix-volume-state-receiver-lifecycle.patch'
        },
        {
          id: 'NP-04',
          anchor: 'case-np-04',
          title: '白盒 + 字节码审计：SmbClient 提前关闭共享 DiskShare 中断正在播放的流',
          branch: 'fix/smb-shared-diskshare-close @ e39e205',
          badges: [
            { text: 'smbj-0.14.0 字节码实锤', tone: 'amber' },
            { text: '白盒新发现', tone: 'green' },
            { text: '本地分支待推', tone: 'amber' }
          ],
          discover: '审计 SmbClient.kt 并直接核查 smbj-0.14.0 字节码：Session.connectShare(name) 会从 TreeConnectTable 返回同一个缓存 DiskShare，由 Session.logoff() 断连时统一关闭。而 SmbClient 在 listFiles、fileSize 与 openStream().close() 中均调用了 share.close()，会直接断开同 share 上正在播放的并发流；且重连未释放旧 session。',
          reproduce: '在 SmbClientTest.kt 新增 2 条用例模拟共享缓存 DiskShare：验证并发 fileSize/listFiles/关第二条流时不会断连共享 share，以及重复 connect() 释放旧 session/connection/client。',
          fix: '所有读写与列目录操作仅关闭 File 句柄不再关 DiskShare；流 close() 改为 AtomicBoolean 幂等；connect() 开头先调用 closeResources()。',
          verify: 'SmbClientTest 9/9 PASSED + :core:media:ktlintCheck PASSED。',
          diff: `--- a/core/media/.../network/clients/SmbClient.kt
+++ b/core/media/.../network/clients/SmbClient.kt
@@ -82,6 +83,7 @@ class SmbClient internal constructor(
+            closeResources()
@@ -162,13 +165,12 @@ class SmbClient internal constructor(
-            (sess.connectShare(selectedShare) as DiskShare).use { share ->
-                openReadFile(share, sharePath).use { ... }
-            }
+            val share = sess.connectShare(selectedShare) as DiskShare
+            openReadFile(share, sharePath).use { ... }
@@ -218,8 +216,14 @@ class SmbClient internal constructor(
                 override fun close() {
+                    if (!closed.compareAndSet(false, true)) return
                     runCatching { file.close() }
-                    runCatching { share.close() }
                 }`,
          reproCode: `// SmbClientTest.kt
fun \`fileSize listFiles and closing another stream keep shared DiskShare connected\`() {
    // openStream() + fileSize() + listFiles() + close() on cached DiskShare
    assertFalse(shareDisconnected) // Before fix: share.close() killed active stream!
}`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/nextplayer/patches/04-fix-smb-shared-diskshare-close.patch'
        },
        {
          id: 'NP-05',
          anchor: 'case-np-05',
          title: '白盒新发现：FTP seek 关流（426）与重连异常跳过 disconnect() 泄漏控制连接',
          branch: 'fix/ftp-control-socket-leak @ 99c50f9',
          badges: [
            { text: 'TCP 连接泄漏', tone: 'red' },
            { text: '白盒新发现', tone: 'green' },
            { text: '本地分支待推', tone: 'amber' }
          ],
          discover: '审计 FtpClient.kt 异常路径：流 close() 把 completePendingCommand()、logout()、disconnect() 塞在同一个 runCatching 块里。视频 seek 中途关流时服务端常返回 426 中断或抛 IOException，导致跳过 disconnect() 永久泄漏控制连接；retrieveFileStream() 抛异常与重复 connect() 同样泄漏。',
          reproduce: '新建 FtpClientTest.kt 4 条用例覆盖 completePendingCommand 抛异常、logout 抛异常、retrieveFileStream 抛异常与重连/断连异常，改前 4/4 全部复现未调用 disconnect()。',
          fix: '抽取 closeClient() 将 completePendingCommand / logout / disconnect 拆为 3 个独立 runCatching 确保 disconnect() 必达；建流阶段加 try/catch 兜底断开；流 close() 改为 AtomicBoolean 幂等；connect() 前先 closeBrowsingClient()。',
          verify: 'FtpClientTest 4/4 PASSED + :core:media:ktlintCheck PASSED。',
          diff: `--- a/core/media/.../network/clients/FtpClient.kt
+++ b/core/media/.../network/clients/FtpClient.kt
@@ -156,15 +157,26 @@ class FtpClient
                 override fun close() {
-                    runCatching {
-                        if (streamClient.isConnected) {
-                            streamClient.completePendingCommand()
-                            streamClient.logout()
-                            streamClient.disconnect()
-                        }
-                    }
+                    if (!closed.compareAndSet(false, true)) return
+                    runCatching { raw.close() }
+                    closeClient(client = streamClient, completePending = true)
                 }
+    private fun closeClient(client: FTPClient, completePending: Boolean = false) {
+        if (completePending) runCatching { if (client.isConnected) client.completePendingCommand() }
+        runCatching { if (client.isConnected) client.logout() }
+        runCatching { if (client.isConnected) client.disconnect() }
+    }`,
          reproCode: `// FtpClientTest.kt (改前 4/4 复现控制连接泄漏)
// 1) completePendingCommand() throws IOException (e.g., 426) -> disconnect() skipped!
// 2) logout() throws IOException -> disconnect() skipped!
// 3) retrieveFileStream() throws IOException -> streamClient leaked!
// 4) reconnect / disconnect when logout throws -> browsing client leaked!`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/nextplayer/patches/05-fix-ftp-control-socket-leak.patch'
        },
        {
          id: 'NP-06',
          anchor: 'case-np-06',
          title: '白盒新发现：WebDAV 路径特殊字符（# ? % [ ]）未编码致 400 / 404',
          branch: 'fix/webdav-url-path-encoding @ eeb590d',
          badges: [
            { text: 'RFC 3986 路径编码', tone: 'blue' },
            { text: '白盒新发现', tone: 'green' },
            { text: '本地分支待推', tone: 'amber' }
          ],
          discover: '审计 WebDavClient.buildUrl()（:26-40）：直接字符串拼接 "$authority/$base/$clean"，未对路径段做 RFC 3986 百分号编码。文件名或目录只要含 #、?、%、[、]（如影视库常见 Season #1 [100%]/Episode #01?.mp4）就会在 # / ? 处被截断或触发 400 / 404。',
          reproduce: '在 WebDavClientTest.kt 起真实本地 HttpServer 端到端用例，对含保留字符的路径依次执行 listFiles()、fileSize()、openStream()，核对服务端收到的 rawPath。',
          fix: '改用 OkHttp HttpUrl.Builder() + 按 UTF-8 字节逐段执行 RFC 3986 路径段编码（兼顾 IPv6 host、方括号与多字节中文路径）。',
          verify: 'WebDavClientTest + WebDavPlaybackTest 7/7 PASSED + :core:media:ktlintCheck PASSED。',
          diff: `--- a/core/media/.../network/clients/WebDavClient.kt
+++ b/core/media/.../network/clients/WebDavClient.kt
@@ -26,15 +27,21 @@ class WebDavClient(private val connection: NetworkConnection)
     private fun buildUrl(path: String, isDirectory: Boolean = false): String {
-        val authority = "$scheme://\${connection.host}:\${connection.effectivePort}"
-        ...
+        val builder = HttpUrl.Builder()
+            .scheme(scheme).host(connection.host).port(connection.effectivePort)
+        val segments = listOf(connection.path, path)
+            .flatMap { it.split('/') }.filter(predicate = String::isNotEmpty)
+        segments.forEach { builder.addEncodedPathSegment(it.encodePathSegment()) }
+        if (isDirectory && segments.isNotEmpty()) builder.addEncodedPathSegment("")
+        return builder.build().toString()
     }`,
          reproCode: `// WebDavClientTest.kt (真实本地 HttpServer 端到端验证)
// Path: Season #1 [100%]/Episode #01?.mp4
// Verified rawPath on server matches RFC 3986 percent-encoding across listFiles / fileSize / openStream`,
          artifactUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/nextplayer/patches/06-fix-webdav-url-path-encoding.patch'
        }
      ]
    }
  },

  emulatorProofs: [
    {
      id: 'np-01',
      tabLabel: 'NP-01 · 控制条隐藏',
      repo: 'Next Player · Issue #2180',
      title: '后台播放切回前台，控制层 6.5s 后仍卡死不隐藏 vs 干净全屏',
      subtitle: 'Android 15 (pmv_api35_phone) · MadeAgents/mobile-use Environment · Tier 1 零改码',
      layout: 'landscape',
      red: {
        badge: 'RED · origin/main (17354e9)',
        caption: '后台切回后等待 6.5s，Play/Pause 覆盖层与状态栏仍卡死在播放画面上（76 个 UI 节点）。',
        img: './assets/evidence/np01-red.png',
        metric: 'Play/Pause found = true · total_nodes = 76'
      },
      green: {
        badge: 'GREEN · fix/controls-auto-hide-on-resume (07e1a6f)',
        caption: '同一套自动化流程下 4s 倒计时正常启动，6.5s 后控制层自动隐藏，进入纯净全屏播放（9 个 UI 节点）。',
        img: './assets/evidence/np01-green.png',
        metric: 'Play/Pause found = false · total_nodes = 9'
      },
      probeLabel: 'UIAUTOMATOR2 PROBE · controls_after_autohide_wait',
      probeSnippet: 'RED:   controls_on_resume=true (76 nodes) -> +6.5s -> controls_after_autohide_wait=true  (76 nodes, STUCK)\nGREEN: controls_on_resume=true (76 nodes) -> +6.5s -> controls_after_autohide_wait=false (9 nodes, FULLSCREEN)',
      specUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/repros/nextplayer-np01-controls-autohide.yaml',
      redVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/nextplayer-np01-controls-autohide/red/verdict.json',
      greenVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/nextplayer-np01-controls-autohide/green/verdict.json'
    },
    {
      id: 'np-03',
      tabLabel: 'NP-03 · 音量广播',
      repo: 'Next Player · VolumeState.kt',
      title: '外部音量广播跳至 93%：左侧音量条卡死在 20 vs 实时跳至 93',
      subtitle: 'Android 15 (pmv_api35_phone) · VOLUME_CHANGED_ACTION 广播注入 · Tier 1 零改码',
      layout: 'landscape',
      red: {
        badge: 'RED · origin/main (17354e9)',
        caption: 'STREAM_MUSIC 经 AudioManager 跳至 14/15 (93%)，因接收器绑在旧 player==null 实例，音量条死锁在 20。',
        img: './assets/evidence/np03-red.png',
        metric: 'UI Volume Pill = "20" · STREAM_MUSIC = 14/15 (93%)'
      },
      green: {
        badge: 'GREEN · fix/volume-state-receiver-lifecycle (fd98ec5)',
        caption: 'DisposableEffect(context, volumeState) 随实例重绑广播接收器，收到广播瞬间刷新为 93。',
        img: './assets/evidence/np03-green.png',
        metric: 'UI Volume Pill = "93" · STREAM_MUSIC = 14/15 (93%)'
      },
      probeLabel: 'UIAUTOMATOR2 + DUMPSYS AUDIO · volume_overlay_after_broadcast',
      probeSnippet: 'AudioManager: STREAM_MUSIC 3/15 (20%) -> 14/15 (93%) [VOLUME_CHANGED_ACTION]\nRED:   texts=["20"] (found_93=false, stale receiver mutating discarded VolumeState)\nGREEN: texts=["93"] (found_93=true, live VolumeState synced immediately)',
      specUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/repros/nextplayer-np03-volume-broadcast.yaml',
      redVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/nextplayer-np03-volume-broadcast/red/verdict.json',
      greenVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/nextplayer-np03-volume-broadcast/green/verdict.json'
    },
    {
      id: 'np-06',
      tabLabel: 'NP-06 · WebDAV 编码',
      repo: 'Next Player · WebDavClient.kt',
      title: '含 # ? % [ ] 目录触发 404 截断 vs 正确编码并硬解起播',
      subtitle: 'Android 15 (pmv_api35_phone) · 内置 LocalWebDavServer + adb reverse · Tier 1 零改码',
      layout: 'mixed',
      red: {
        badge: 'RED · origin/main (17354e9)',
        caption: '点击 Season #1 [100%] 时，URL 在 # 处被 OkHttp 截断，发出 PROPFIND /Season%20 报 404 Not Found。',
        img: './assets/evidence/np06-red.png',
        metric: 'Wire: PROPFIND /Season%20 -> 404 (truncated at #)'
      },
      green: {
        badge: 'GREEN · fix/webdav-url-path-encoding (eeb590d)',
        caption: '逐段 RFC 3986 百分号编码，先 207 列出 Episode #01?.mp4，点击后经 HTTP 207/200/206 流畅硬解起播。',
        img: './assets/evidence/np06-green-dir.png',
        extraImg: './assets/evidence/np06-green-play.png',
        extraCaption: 'GREEN 播放实录：Episode #01?.mp4 经 WebDAV Range 206 硬解起播（HW · 00:02 / 01:30）',
        metric: 'Wire: 207 dir-match + 207 file-stat + 200/206 video stream'
      },
      probeLabel: 'LOCAL WEBDAV WIRE LEDGER · probe-webdav_requests.json',
      probeSnippet: 'RED:   PROPFIND /Season%20                                                    -> 404 Not Found\nGREEN: PROPFIND /Season%20%231%20%5B100%25%5D/                                -> 207 dir-match\nGREEN: PROPFIND /Season%20%231%20%5B100%25%5D/Episode%20%2301%3F.mp4          -> 207 file-stat-match\nGREEN: GET      /Season%20%231%20%5B100%25%5D/Episode%20%2301%3F.mp4 (Range)  -> 200 / 206 file-match',
      specUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/repros/nextplayer-np06-webdav-encoding.yaml',
      redVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/nextplayer-np06-webdav-encoding/red/verdict.json',
      greenVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/nextplayer-np06-webdav-encoding/green/verdict.json'
    },
    {
      id: 'ap-03',
      tabLabel: 'AP-03 · 摇一摇泄漏',
      repo: 'AntennaPod · Issue #9001 / PR #9003',
      title: 'pmv mock shake 注入真实 3.56g 摇动：传感器持续泄漏 vs 即刻注销',
      subtitle: 'Android 15 (pmv_api35_phone) · adb emu sensor 加速度注入 + dumpsys sensorservice · Tier 1 零改码',
      layout: 'portrait',
      red: {
        badge: 'STEP 1 · 临近到期（00:00:07，ShakeListener 已注册）',
        caption: '1 分钟定时进入最后 10s 阈值，ShakeListener 注册硬件加速度计（15Hz）；随后注入 pmv mock shake（3.56g）。',
        img: './assets/evidence/ap03-expiring.png',
        metric: 'RED 重置后: ShakeListener 触发 11x · active_count = 1 (LEAKED)'
      },
      green: {
        badge: 'STEP 2 · 摇动重置回 00:00:57（GREEN 立即注销传感器）',
        caption: '修复后 updateRemainingTime() 立即调用 shakeListener.pause()，logcat 仅触发 1 次并记录传感器注销。',
        img: './assets/evidence/ap03-after-shake.png',
        metric: 'GREEN 重置后: ShakeListener 触发 1x · active_count = 0 (CLEAN)'
      },
      probeLabel: 'DUMPSYS SENSORSERVICE + LOGCAT · sensors_after_shake_reset',
      probeSnippet: 'RED   (69ed9d1): Detected shake 3.56g (x11) | active_connections=[ShakeListener | uid 10207] (active_count=1)\nGREEN (efa9427): Detected shake 3.56g (x1)  | 08:42:37 - 0x00000000 ShakeListener | active_connections=[] (active_count=0)',
      specUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/repros/antennapod-ap03-shake-leak.yaml',
      redVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/antennapod-ap03-shake-leak/red/verdict.json',
      greenVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/antennapod-ap03-shake-leak/green/verdict.json'
    },
    {
      id: 'ap-01',
      tabLabel: 'AP-01 · 僵尸传感器',
      repo: 'AntennaPod · Issue #9000 / PR #9002',
      title: '肉眼看截图毫无异常，系统探针抓出播停后 15Hz 隐形耗电泄漏',
      subtitle: 'Android 15 (pmv_api35_phone) · 内置 LocalPodcastRssServer + dumpsys sensorservice · Tier 1 零改码',
      layout: 'portrait',
      red: {
        badge: 'STEP 1 · 武装 1-Episode 睡眠定时',
        caption: '通过本地 RSS Mock Server 订阅播客并起播，设定「1 集后停止」睡眠定时，随后拖拽进度条至 99.5% 结尾。',
        img: './assets/evidence/ap01-armed.png',
        metric: '拖拽前 sensorservice active_count = 0'
      },
      green: {
        badge: 'STEP 2 · 播放停止且播放器已关闭（纯截图根本看不出泄漏）',
        caption: '画面上播放已完全停止，但 RED 版的 dumpsys sensorservice 仍挂着 15Hz 加速度计连接；GREEN 版彻底清零。',
        img: './assets/evidence/ap01-after-seek.png',
        metric: 'RED active_count = 1 (LEAKED) -> GREEN active_count = 0'
      },
      probeLabel: 'WHY SYSTEM PROBES BEAT SCREENSHOT-ONLY VLMS · dumpsys sensorservice',
      probeSnippet: 'RED   (69ed9d1): Connection #2: de.danoeh.antennapod...ShakeListener | uid 10207 | Goldfish Accelerometer status: active (active_count=1)\nGREEN (47831bc): active_connections=[] (active_count=0 — expiredTimer.stop() cleanly released hardware sensor)',
      specUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/repros/antennapod-ap01-zombie-sleeptimer.yaml',
      redVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/antennapod-ap01-zombie-sleeptimer/red/verdict.json',
      greenVerdictUrl: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/antennapod-ap01-zombie-sleeptimer/green/verdict.json'
    }
  ],

  ledger: [
    { id: 'AP-01', repo: 'antennapod', repoLabel: 'AntennaPod', title: 'EpisodeSleepTimer 跳过片尾/拖到结尾泄漏为僵尸定时器（命中 #8712）', file: 'EpisodeSleepTimer.java:31-44 · Media3PlaybackService.java:963-971', method: 'TLC 2 步反例 + Robolectric + Android 15 真模拟器 ✅', status: 'PR #9002 · CI 12/12 ✅', tone: 'green', link: 'https://github.com/AntennaPod/AntennaPod/pull/9002' },
    { id: 'AP-02', repo: 'antennapod', repoLabel: 'AntennaPod', title: 'EpisodeSleepTimer 自然到期残留死引用阻断自动睡眠定时', file: 'Media3PlaybackService.java:441,882-896', method: 'TLC 2 步反例 + Robolectric', status: 'PR #9002 · CI 12/12 ✅', tone: 'green', link: 'https://github.com/AntennaPod/AntennaPod/pull/9002' },
    { id: 'AP-03', repo: 'antennapod', repoLabel: 'AntennaPod', title: 'ClockSleepTimer 摇一摇重置或延长后未注销 ShakeListener', file: 'ClockSleepTimer.java:137-147', method: 'TLC 3 步反例 + Robolectric + Android 15 摇动实测 ✅', status: 'PR #9003 · APPROVED', tone: 'green', link: 'https://github.com/AntennaPod/AntennaPod/pull/9003' },
    { id: 'JF-01', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'ShuffleOrderIndexProvider 闭区间 (0..size) 产出越界下标 size', file: 'ShuffleOrderIndexProvider.kt:20', method: 'TLC 3 步反例 + Kotest', status: 'PR #6073 · 触及 AI 政策已撤回/关闭', tone: 'red', link: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6073' },
    { id: 'JF-02', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'ShuffleOrderIndexProvider 缓存判断 i < lastIndex 静默丢弃预取曲目', file: 'ShuffleOrderIndexProvider.kt:25', method: '契约审查 + Kotest', status: 'PR #6073 · 触及 AI 政策已撤回/关闭', tone: 'red', link: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6073' },
    { id: 'JF-03', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'ShuffleOrderIndexProvider 未排除 currentIndex 且多条预取产出重复下标', file: 'ShuffleOrderIndexProvider.kt:20-31', method: '状态机建模 + Kotest', status: 'PR #6073 · 触及 AI 政策已撤回/关闭', tone: 'red', link: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6073' },
    { id: 'JF-04', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'RandomOrderIndexProvider 缺 size <= 0 守卫致空队列抛 IAE 崩溃', file: 'RandomOrderIndexProvider.kt:19', method: 'TLC 2 步反例 + Kotest', status: 'PR #6073 · 触及 AI 政策已撤回/关闭', tone: 'red', link: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6073' },
    { id: 'JF-05', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'QueueService.clear() 漏重置 removedEntries 扣减新队列长度', file: 'QueueService.kt:146-155', method: 'TLC 4 步反例 + Kotest', status: 'PR #6074 · 触及 AI 政策已撤回/关闭', tone: 'red', link: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6074' },
    { id: 'JF-06', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'QueueService.clear() 漏调 orderIndexProvider.reset() 残留大下标', file: 'QueueService.kt:146-155', method: '状态交叉检验 + Kotest', status: 'PR #6074 · 触及 AI 政策已撤回/关闭', tone: 'red', link: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6074' },
    { id: 'JF-07', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'QueueService.removeEntry() 删末项残留已删 _entry 及重复写历史', file: 'QueueService.kt:123-144', method: 'TLC 2 步反例 + Kotest', status: 'PR #6074 · 触及 AI 政策已撤回/关闭', tone: 'red', link: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6074' },
    { id: 'JF-08', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'QueueService 未校验过期 MediaStreamEnded 事件致误跳过新曲', file: 'QueueService.kt:60-74', method: 'TLC 4 步反例 + Kotest', status: 'PR #6074 · 触及 AI 政策已撤回/关闭', tone: 'red', link: 'https://github.com/jellyfin/jellyfin-androidtv/pull/6074' },
    { id: 'JF-09', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'MediaStreamService 旧条目 IO 解析失败仍调 queue.next() 跳过新曲', file: 'MediaStreamService.kt:27-86', method: 'TLC 4 步反例 + Kotest', status: '本地已验 · 停推', tone: 'muted', link: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/jellyfin-androidtv/patches/03-fix-media-stream-service-race.patch' },
    { id: 'JF-10', repo: 'jellyfin', repoLabel: 'Jellyfin TV', title: 'MediaStreamService 旧解析成功/预加载在切歌或停止后拉起旧曲', file: 'MediaStreamService.kt:27-99', method: 'TLC 4/6 步反例 + Kotest', status: '本地已验 · 停推', tone: 'muted', link: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/jellyfin-androidtv/patches/03-fix-media-stream-service-race.patch' },
    { id: 'NP-01', repo: 'nextplayer', repoLabel: 'Next Player', title: '上游 Issue #2180：后台播放切回前台后控制栏永不自动隐藏', file: 'ControlsVisibilityState.kt:22-99', method: 'Issue 溯源 + TDD 8/8 + Android 15 真模拟器 ✅', status: '模拟器 RED→GREEN ✅', tone: 'green', link: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/nextplayer-np01-controls-autohide/green/verdict.json' },
    { id: 'NP-02', repo: 'nextplayer', repoLabel: 'Next Player', title: '上游 Issue #2157：M3U 含空格/方括号的绝对 URL 被静默丢弃', file: 'M3UParser.kt:42,307-320', method: 'Issue 溯源 + TDD 23/23', status: '本地已验 · 待推 PR', tone: 'amber', link: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/nextplayer/patches/02-fix-m3u-parser-urls-with-spaces.patch' },
    { id: 'NP-03', repo: 'nextplayer', repoLabel: 'Next Player', title: '音量键广播接收器永久绑定在已废弃的 player == null 实例', file: 'VolumeState.kt:37-50', method: '白盒审计 + Compose + Android 15 真模拟器 ✅', status: '模拟器 RED→GREEN ✅', tone: 'green', link: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/nextplayer-np03-volume-broadcast/green/verdict.json' },
    { id: 'NP-04', repo: 'nextplayer', repoLabel: 'Next Player', title: 'SmbClient 提前关闭 smbj 共享缓存 DiskShare 中断播放流及重连泄漏', file: 'SmbClient.kt:82-225', method: '字节码审计 + TDD 9/9', status: '本地已验 · 待推 PR', tone: 'amber', link: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/nextplayer/patches/04-fix-smb-shared-diskshare-close.patch' },
    { id: 'NP-05', repo: 'nextplayer', repoLabel: 'Next Player', title: 'FtpClient seek 关流 426 / 重连异常跳过 disconnect() 泄漏控制连接', file: 'FtpClient.kt:65-170', method: '异常路径审计 + TDD 4/4', status: '本地已验 · 待推 PR', tone: 'amber', link: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/nextplayer/patches/05-fix-ftp-control-socket-leak.patch' },
    { id: 'NP-06', repo: 'nextplayer', repoLabel: 'Next Player', title: 'WebDavClient 路径拼接未做 RFC 3986 编码致含 # ? % [ ] 报 400/404', file: 'WebDavClient.kt:26-40', method: '编码审计 + HttpServer + Android 15 真模拟器 ✅', status: '模拟器 RED→GREEN ✅', tone: 'green', link: 'https://github.com/mobile-dev-harness/pstack_mobile_verify/blob/main/evidence/nextplayer-np06-webdav-encoding/green/verdict.json' },
    { id: 'LEAD-01', repo: 'lead', repoLabel: 'Jellyfin TV', title: 'ExoPlayerBackend.stop() 未清 mediaItems 回切缓存曲目可能卡死 STATE_IDLE', file: 'ExoPlayerBackend.kt:249-310', method: 'TLC 7 步反例（未跑实测）', status: '待实机/单测复现', tone: 'blue', link: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/artifacts/jellyfin-androidtv/report-backend.md' },
    { id: 'LEAD-02', repo: 'lead', repoLabel: 'Next Player', title: 'DecoderRecoveryManager.onNonDecoderError() 清 state 未清 pendingRetry', file: 'DecoderRecoveryManager.kt:144-147', method: '静态线索（未跑单测）', status: '待单测复现', tone: 'blue', link: 'https://github.com/mobile-dev-harness/pstack_mobile_landing/blob/main/docs/cases/nextplayer.md' }
  ]
};
