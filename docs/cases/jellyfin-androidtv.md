# Jellyfin Android TV：播放队列与异步流竞态 10+1 缺陷实录

- **目标仓库**：[`jellyfin/jellyfin-androidtv`](https://github.com/jellyfin/jellyfin-androidtv)（Jellyfin Android TV 官方客户端，★4.8k+）
- **基线版本**：`master @ 9ec1b7b`
- **覆盖模块**：`playback:core`（`ShuffleOrderIndexProvider`、`RandomOrderIndexProvider`、`QueueService`、`MediaStreamService`）与 `playback:media3:exoplayer`（`ExoPlayerBackend`）
- **交付成果**：**10 个实锤单测复现缺陷**（拆为 3 个独立修复分支）+ **1 个待实机验证线索**。前 2 组已提 Issue/PR（`#6071`/`#6073`、`#6072`/`#6074`），第 3 组保留本地分支；后因触及 Jellyfin LLM/AI 政策且未用官方 Issue 模板，**已主动撤回关闭 PR `#6073`/`#6074`，暂停第 3 分支推送并做完整复盘**。
- **原始档案**：[`artifacts/jellyfin-androidtv/`](https://github.com/mobile-dev-harness/pstack_mobile_landing/tree/main/artifacts/jellyfin-androidtv)（含 2 份 TLA+ 规范、TLC 反例报告、2 份 Kotest 复现集与 3 个 Unified Patch）。

---

## 一、如何被 pstack 发现（Discover）

我们在 `playback:core` 上建立了两份贴合真实源码中断点的 TLA+ 模型，用 `pstack` 的 `/statechart` + TLC 穷举反例路径：

### 1.1 模型一：`QueueLifecycle.tla`（队列与排序索引提供器）

建模 `QueueService` 与 `Default / Shuffle / Random` 三种 `OrderIndexProvider` 的状态交互（17 个状态变量，覆盖 `addSupplier`、`clear`、`removeEntry`、`SwitchOrder`、`SetRepeat`、`EmitStreamEnded` 与 `HandleStreamEnded`）。

TLC 在状态空间内迅速击穿 **6 条核心不变式**：

| 被击穿不变式 | 最短反例步数 | 揭示的缺陷（对应实锤编号） |
| :--- | :---: | :--- |
| `NoCrash` | **2 步** | `Init -> SwitchOrder(RANDOM) -> RandomPeek1`：`RandomOrderIndexProvider.kt:19` 未守卫 `size <= 0`，调 `Random.nextInt(0)` 抛 `IllegalArgumentException`（**JF-04**） |
| `EntryIndexConsistent` | **2 步** | `Init -> AddSupplier(1) -> RemoveEntry(current)`：`QueueService.removeEntry()` 删掉末项/唯一项后 `_entryIndex = -1`，但 `_entry` 仍指向已被删除的条目（**JF-07**） |
| `NoShuffleOutOfBounds` / `NextIndicesInBounds` | **3 步** | `Init -> AddSupplier(1) -> SwitchOrder(SHUFFLE) -> ShufflePeek1`：`ShuffleOrderIndexProvider.kt:20` 用闭区间 `(0..size)` 抽出越界下标 `size`（**JF-01**） |
| `EstimatedSizeAccurate` | **4 步** | `AddSupplier(1) -> RemoveEntry -> ClearQueue -> AddSupplier(2)`：`QueueService.clear()` 漏重置 `removedEntries`，新队列 `estimatedSize` 被旧队列删除数扣减（**JF-05**） |
| `NoStaleStreamEnd` | **4 步** | `AddSupplier(2) -> EmitStreamEnded(1) -> NextDefault(切到 2) -> HandleStreamEnded(1)`：延迟到达的旧曲结束事件未核对 `queueEntry === _entry.value`，直接把新曲跳走（**JF-08**） |

配合源码契约与状态交叉排查，同步定位出另外 3 处紧密关联的同模块缺陷：
- **JF-02**：`ShuffleOrderIndexProvider.kt:25` 缓存命中判断写成 `i < nextIndices.lastIndex`（严格小于，对照 `RandomOrderIndexProvider.kt:16` 为 `<=`），当缓存剩 1 项时跳过已预取项 `x` 另抽 `y`，随后 `useNextIndex()` 删的却是队头 `x`，导致**UI 展示并已预加载的下一首被静默丢弃**。
- **JF-03**：`ShuffleOrderIndexProvider.kt:20-31` 的 `remainingIndices` 在循环外一次性算出且未排除 `currentIndex`，导致 `peekNext(15)` / `peekNext(100)` 产出重复下标或立刻重复当前正在播的曲目。
- **JF-06**：`QueueService.clear()` 全仓零调用 `orderIndexProvider.reset()`；在 `SHUFFLE` 模式下从大队列切到小队列时，`StateFlow` 值未变不会重建 provider，残留大下标导致 `next()` 越界停播。

### 1.2 模型二：`MediaStreamAndBackend.tla`（异步流解析与 ExoPlayer 后端）

建模 `MediaStreamService` 在 `Dispatchers.IO` 挂起解析流与用户切歌/停播/预加载的并发交错，TLC 击穿 3 条关键并发不变式：

```mermaid
sequenceDiagram
  participant U as 用户 / QueueService
  participant M as MediaStreamService (onEach)
  participant IO as Dispatchers.IO Resolver
  participant B as PlayerBackend

  U->>M: 选中条目 A
  M->>IO: ensureMediaStream(A) 挂起解析
  U->>U: 用户快速切到条目 B（或点击停止）
  alt 竞态 A：旧解析失败 (JF-09)
    IO-->>M: A 解析返回 null
    M->>U: 仍执行 manager.queue.next()
    Note over U: 刚切到的有效条目 B 被误跳过到 C！
  else 竞态 B：旧解析成功 / 预加载晚到 (JF-10)
    IO-->>M: A 返回有效流（或 preload 返回）
    M->>B: 仍调用 backend.playItem(A) / prepareItem()
    Note over B: 已停止或已切歌的播放器被拉起播放陈旧条目 A！
  end
```

- **JF-09（4 步反例 `NoSkipValidItem`）**：`Init -> UserSelect(1) -> StartResolve(1) -> UserSelect(2) -> FinishResolveFail(1)` → 旧条目失败调 `queue.next()` 误跳过有效条目 2。
- **JF-10（4 步反例 `NoPlayStaleItem` & 6 步反例 `NoPrepareWhileStopped`）**：旧条目成功/在途预加载在切歌或 `UserStop` 后仍调用 `backend.playItem()` / `backend.prepareItem()`。
- **待验证线索 LEAD-01（7 步反例 `NoStuckInIdleAfterPlay`）**：`ExoPlayerBackend.kt:249-310` 中 `stop()` 未清空 ExoPlayer 内部 mediaItems；回切已缓存 `mediaStream` 的条目时命中 `preparedItemIndex != null` 会跳过 `prepareItem()`，在 `STATE_IDLE` 直接调 `play()` 可能卡死。*因未跑真实 ExoPlayer 实例单测，严格归类为待验证线索，未纳入修复 PR。*

---

## 二、如何被复现（Reproduce）

我们在未修改的 `master @ 9ec1b7b` 上编写了两套独立的 Kotest / JUnit5 复现测试（完整代码归档在 `artifacts/jellyfin-androidtv/`）：

1. **`PlaybackStateMachineReproTests.kt`**（8 条用例：BUG-1a ~ BUG-1d、BUG-2a ~ BUG-2d）
2. **`MediaStreamServiceReproTests.kt`**（2 条协程竞态用例：使用 `CompletableDeferred` 精确卡住 A 的 `Dispatchers.IO` 解析，待切歌/停播后再释放 A 的失败或成功结果）

执行 `./gradlew :playback:core:testDebugUnitTest` 后，**10 / 10 复现用例全部按预期失败**，精准复现全部 10 个缺陷：

```kotlin
// MediaStreamServiceReproTests.kt (BUG-3a 关键片段)
manager.queue.addSupplier(SimpleSupplier(listOf(a, b, c)))
aStarted.await()

// While A is resolving on IO, user skips to B
manager.queue.setIndex(1)
manager.queue.entry.value shouldBe b

// Now stale A resolution fails (returns null)
aRelease.complete(null)
delay(150)

// Unmodified master fails here: queue jumped from B to C!
manager.queue.entry.value shouldBe b
```

---

## 三、如何被修复（Fix）

按单职责拆分为 3 个独立分支（均基于 `master @ 9ec1b7b`）：

### 第 1 组：`fix/shuffle-random-order-index-provider`（`20618d2` → PR `#6073`，修复 JF-01 ~ JF-04）

- **`ShuffleOrderIndexProvider.kt`**：`0..size` 改为 `0 until size`；合并 `playedIndices` 与合法 `currentIndex` 为 `excluded` 集合并清理越界/已排除缓存；缓存命中条件修正为 `i <= nextIndices.lastIndex`；多条预取时 `remainingIndices.removeAt(Random.nextInt(...))` 消除重复；`useNextIndex()` 改用 `removeFirstOrNull()`。
- **`RandomOrderIndexProvider.kt`**：增加 `if (amount <= 0 || size <= 0) return emptyList()` 守卫、清理越界缓存与 `removeFirstOrNull()`。

### 第 2 组：`fix/queue-service-lifecycle`（`796d42e` → PR `#6074`，修复 JF-05 ~ JF-08）

- **`QueueService.kt`**：
  - `clear()` 补齐 `removedEntries = 0` 与 `orderIndexProvider.reset()`；
  - `MediaStreamEnded` 回调顶部增加 `if (currentEntry !== _entry.value) return@onEach`；
  - `removeEntry()` 删除当前项时不提前误减 `_entryIndex`，无下一项时调用 `setIndex(Queue.INDEX_NONE, saveHistory = false)` 同步清空 `_entry` 与 `_entryIndex`，有下一项时传 `saveHistory = false` 避免重复写历史；
  - 顺手修复空队列（`_entryIndex == INDEX_NONE`）下 `REPEAT_ENTRY_ONCE` / `REPEAT_ENTRY_INFINITE` 返回非法 `-1` 下标的边界。

### 第 3 组：`fix/media-stream-service-race`（`4859dc2` · 仅本地分支未推送，修复 JF-09 & JF-10）

- **`MediaStreamService.kt`**：
  - 将 `manager.queue.entry.onEach` 改为 `collectLatest`，切歌或停止时自动取消前一条目的解析任务并取消在途 `preloadJob`；
  - 在 `ensureMediaStream()` 的 `runCatching.onFailure` 中显式透传 `if (it is CancellationException) throw it`，防止取消异常被吞掉误判为解析失败；
  - `playEntry()` 与 `preloadNextEntry()` 在挂起恢复后均校验 `manager.queue.entry.value === entry / currentEntry` 再操作 `backend`。

```diff
--- a/playback/core/src/main/kotlin/mediastream/MediaStreamService.kt
+++ b/playback/core/src/main/kotlin/mediastream/MediaStreamService.kt
@@ -23,18 +23,26 @@ internal class MediaStreamService(
+	private var preloadJob: Job? = null
+
 	override suspend fun onInitialize() {
-		manager.queue.entry.onEach { entry ->
+		coroutineScope.launch(Dispatchers.Main) {
+			manager.queue.entry.collectLatest { entry ->
+				preloadJob?.cancel()
+				preloadJob = null
@@ -44,6 +52,7 @@ internal class MediaStreamService(
 			}.onFailure {
+				if (it is CancellationException) throw it
 				Timber.e(it, "Media stream resolver failed for $this")
@@ -70,6 +79,7 @@ internal class MediaStreamService(
 		val hasMediaStream = entry.ensureMediaStream()
+		if (manager.queue.entry.value !== entry) return
```

---

## 四、修复后如何验证（Verify）与政策复盘

### 4.1 本地验证结果

| 分支 | 新增 Kotest 回归单测 | 模块测试 & 静态检查 | 全仓测试 |
| :--- | :--- | :--- | :--- |
| `fix/shuffle-random-order-index-provider` | `RandomOrderIndexProviderTests` + `ShuffleOrderIndexProviderTests`（共 8 条） | `:playback:core:testDebugUnitTest` + `detekt`（0 告警）+ `:playback:core:lint` **PASSED** | `./gradlew test` **151 tasks PASSED** |
| `fix/queue-service-lifecycle` | `QueueServiceTests`（新增 9 条） | `:playback:core:testDebugUnitTest` + `detekt`（0 告警）+ `:playback:core:lint` **PASSED** | `./gradlew test` **151 tasks PASSED** |
| `fix/media-stream-service-race` | `MediaStreamServiceTests`（新增 3 条） | `:playback:core:testDebugUnitTest` + `detekt` + `:playback:core:lint` **PASSED** | 本地分支已验证，暂停外部推送 |

### 4.2 真实踩坑复盘：上游 AI 贡献政策红线

> **事实记录**：Issue [#6071](https://github.com/jellyfin/jellyfin-androidtv/issues/6071) 与 [#6072](https://github.com/jellyfin/jellyfin-androidtv/issues/6072) 提交后，维护者 `nielsvanvelzen` 将两条 Issue 关闭（`CLOSED / NOT_PLANNED`），指出未按官方 Issue 模板填写且违反了 Jellyfin 的 LLM/AI Development Policy，明确表示不接收该贡献。对应 PR `#6073` 与 `#6074` 未获批准运行外部 CI，已于 `2026-12-11` 礼貌回复致谢并主动撤回关闭（`CLOSED`）。

**后续行动准则**：
1. 立即暂停向 `jellyfin/jellyfin-androidtv` 推送本地第 3 个分支 `fix/media-stream-service-race`；
2. 尊重社区边界，不与维护者争辩，已按 Jellyfin 政策规范回复致谢并主动撤回关闭 `#6073` / `#6074`（后续待补齐更清晰的动态复现与更务实的修复后验证、并严格按模板与政策规范后再评估重提）；
3. 技术资产本身（TLA+ 模型、10 条实锤反例与最小修复）完整沉淀在本档案库中供学习与复用，并将“先检核仓库 AI Policy”前移为所有外部排查的第 0 步。
