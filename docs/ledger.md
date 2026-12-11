# 全量问题与修复台账

本页汇总 `pstack` 在 **3 个目标开源仓库** 中的全部排查结果（**19 个已复现并修复的实锤缺陷 + 2 个待单测验证线索**，共 **11 个独立修复分支**），以及此前源码研究 `backnotprop/pstack` 本身时顺带记录的 3 处缺陷。

状态核对基线时间：`2026-12-11`（GitHub 实时查询 + 本地分支提交校验）。

---

## 一、全局统计矩阵

| 目标仓库 | 基线 Commit | 实锤已修复 | 待验证线索 | 修复分支数 | 上游提交状态 | 验证级别 |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **AntennaPod/AntennaPod** | `develop @ 69ed9d1` | **3** | 0 | **2** | 2 Issue (`OPEN`) + 2 PR (`OPEN`)，CI 12/12 全绿，`#9003` 已获 APPROVED | TLC 穷举 + Robolectric + Checkstyle / SpotBugs / Lint + 上游 CI（含 5 组模拟器测试） |
| **jellyfin/jellyfin-androidtv** | `master @ 9ec1b7b` | **10** | 1 | **3** | 2 Issue (`CLOSED / NOT_PLANNED`，触及 AI 政策) + 2 PR (`CLOSED`，已主动撤回/关闭) + 1 本地分支暂停推送 | TLC 穷举 + Kotest + Detekt / Lint + 全仓 `./gradlew test`（151 tasks） |
| **anilbeesetti/nextplayer** | `main @ 17354e9` | **6** | 1 | **6** | **0 已推送**（全部在本地分支待确认；仓库自带 `AGENTS.md`） | 模块 JVM / Robolectric / HttpServer 回归测试 + `ktlintCheck` |
| **合计（目标仓库）** | — | **19** | **2** | **11** | **4 Issue + 4 PR（2 OPEN / 2 已撤回）+ 7 本地分支** | — |

---

## 二、19 个实锤缺陷逐条明细

### 1. AntennaPod / AntennaPod（3 个缺陷 → 2 个 PR）

| ID | 缺陷摘要 | 源码位置 | 发现方式 | 复现方式 | 修复分支 / Commit | 上游链接与状态 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AP-01** | `EpisodeSleepTimer` 在跳过片尾或拖到结尾（`position == duration`）时泄漏为僵尸定时器（EventBus + `ShakeListener` + Sticky 未清理，命中 `#8712` / `#8593`） | `EpisodeSleepTimer.java:31-44`<br/>`Media3PlaybackService.java:963-971` | TLA+ / TLC 2 步反例（击穿 `NoZombieTimer`、`StickyMatchesService`） | `Media3SleepTimerReplayTest`（Robolectric）观测到 EventBus 残留、传感器=1、下集幽灵降音 `0.5f` | `fix/episode-sleep-timer-lifecycle`<br/>(`47831bc`) | [Issue #9000](https://github.com/AntennaPod/AntennaPod/issues/9000)<br/>[PR #9002](https://github.com/AntennaPod/AntennaPod/pull/9002)<br/>`OPEN` · CI 12/12 ✅ |
| **AP-02** | `EpisodeSleepTimer` 自然播完到期后未将 `Media3PlaybackService.sleepTimer` 置 `null`，永久阻断自动睡眠定时 | `Media3PlaybackService.java:441,882-896` | TLA+ / TLC 2 步反例（击穿 `AutoEnableNotBlocked`） | `Media3SleepTimerReplayTest` 确认到期后 `isActive() == false` 但 `service.sleepTimer != null` | 同上（`47831bc`） | 同上（合并入 PR `#9002`） |
| **AP-03** | `ClockSleepTimer` 摇一摇 `reset()` 或点延长 `updateRemainingTime()` 后未注销 `ShakeListener` 加速度计 | `ClockSleepTimer.java:137-147` | TLA+ / TLC 3 步反例（击穿 `ShakeOnlyNearExpiry`） | `Media3SleepTimerReplayTest` 观测到 reset/extend 后传感器监听数仍为 `1` | `fix/clock-sleep-timer-shake-leak`<br/>(`efa9427`) | [Issue #9001](https://github.com/AntennaPod/AntennaPod/issues/9001)<br/>[PR #9003](https://github.com/AntennaPod/AntennaPod/pull/9003)<br/>`OPEN` · CI 12/12 ✅ · `APPROVED` |

> 完整补丁归档：`artifacts/antennapod/patches/01-fix-episode-sleep-timer-lifecycle.patch`、`02-fix-clock-sleep-timer-shake-leak.patch`

---

### 2. jellyfin / jellyfin-androidtv（10 个实锤缺陷 → 3 个分支）

| ID | 缺陷摘要 | 源码位置 | 发现方式 | 复现方式 | 修复分支 / Commit | 上游链接与状态 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **JF-01** | `ShuffleOrderIndexProvider` 使用闭区间 `(0..size)` 产出越界下标 `size` | `ShuffleOrderIndexProvider.kt:20` | `QueueLifecycle.tla` 3 步反例（`NoShuffleOutOfBounds`） | `PlaybackStateMachineReproTests`（BUG-1a） | `fix/shuffle-random-order-index-provider`<br/>(`20618d2`) | [Issue #6071](https://github.com/jellyfin/jellyfin-androidtv/issues/6071) (`CLOSED`)<br/>[PR #6073](https://github.com/jellyfin/jellyfin-androidtv/pull/6073) (`CLOSED · 触及 AI 政策已撤回/关闭`) |
| **JF-02** | `ShuffleOrderIndexProvider` 缓存判断 `i < nextIndices.lastIndex` 静默跳过并丢弃已预取曲目 | `ShuffleOrderIndexProvider.kt:25` | 源码契约对照 + 状态机建模 | `PlaybackStateMachineReproTests`（BUG-1b） | 同上（`20618d2`） | 同上 |
| **JF-03** | `ShuffleOrderIndexProvider` 未排除 `currentIndex` 且多条预取产出重复下标 | `ShuffleOrderIndexProvider.kt:20-31` | 状态机建模 + 不变式核查 | `PlaybackStateMachineReproTests`（BUG-1c） | 同上（`20618d2`） | 同上 |
| **JF-04** | `RandomOrderIndexProvider` 缺 `size <= 0` 守卫，空队列抛 `IllegalArgumentException` 崩溃 | `RandomOrderIndexProvider.kt:19` | `QueueLifecycle.tla` 2 步反例（`NoCrash`） | `PlaybackStateMachineReproTests`（BUG-1d） | 同上（`20618d2`） | 同上 |
| **JF-05** | `QueueService.clear()` 漏重置 `removedEntries`，新队列 `estimatedSize` 被旧删除数扣减致提前停播 | `QueueService.kt:146-155` | `QueueLifecycle.tla` 4 步反例（`EstimatedSizeAccurate`） | `PlaybackStateMachineReproTests`（BUG-2a） | `fix/queue-service-lifecycle`<br/>(`796d42e`) | [Issue #6072](https://github.com/jellyfin/jellyfin-androidtv/issues/6072) (`CLOSED`)<br/>[PR #6074](https://github.com/jellyfin/jellyfin-androidtv/pull/6074) (`CLOSED · 触及 AI 政策已撤回/关闭`) |
| **JF-06** | `QueueService.clear()` 漏调 `orderIndexProvider.reset()`，洗牌切小队列残留大下标中断播放 | `QueueService.kt:146-155` | `QueueLifecycle.tla` 状态交叉检验 | `PlaybackStateMachineReproTests`（BUG-2b） | 同上（`796d42e`） | 同上 |
| **JF-07** | `QueueService.removeEntry()` 删除当前末项/唯一项未清空 `_entry`，且 `_entryIndex` 错乱/重复写历史 | `QueueService.kt:123-144` | `QueueLifecycle.tla` 2 步反例（`EntryIndexConsistent`） | `PlaybackStateMachineReproTests`（BUG-2c） | 同上（`796d42e`） | 同上（PR 内顺手修空队列 repeat 返回 `-1` 边界） |
| **JF-08** | `QueueService` 处理 `MediaStreamEnded` 未校验 `queueEntry === _entry.value`，延迟旧事件误跳过新曲 | `QueueService.kt:60-74` | `QueueLifecycle.tla` 4 步反例（`NoStaleStreamEnd`） | `PlaybackStateMachineReproTests`（BUG-2d） | 同上（`796d42e`） | 同上 |
| **JF-09** | `MediaStreamService` 异步解析陈旧条目 A 失败时仍调 `queue.next()`，误跳过用户已切到的有效条目 B | `MediaStreamService.kt:27-37,70-86` | `MediaStreamAndBackend.tla` 4 步反例（`NoSkipValidItem`） | `MediaStreamServiceReproTests`（BUG-3a） | `fix/media-stream-service-race`<br/>(`4859dc2`) | 本地分支（因 AI 政策暂停推送） |
| **JF-10** | `MediaStreamService` 异步解析陈旧条目 A 成功/预加载在切歌或停止后仍调 `playItem()` / `prepareItem()` | `MediaStreamService.kt:27-37,70-99` | `MediaStreamAndBackend.tla` 4/6 步反例（`NoPlayStaleItem` / `NoPrepareWhileStopped`） | `MediaStreamServiceReproTests`（BUG-3b + 预加载取消单测） | 同上（`4859dc2`） | 本地分支（因 AI 政策暂停推送） |

> 完整补丁归档：`artifacts/jellyfin-androidtv/patches/01-*.patch` ~ `03-*.patch`

---

### 3. anilbeesetti / nextplayer（6 个实锤缺陷 → 6 个本地分支）

| ID | 缺陷摘要 | 源码位置 | 发现方式 | 复现方式 | 修复分支 / Commit | 上游关联与状态 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **NP-01** | 后台播放切回前台重建 `ControlsVisibilityState` 时 `isPlaying` 已为 `true`，控制栏永不自动隐藏 | `ControlsVisibilityState.kt:22-99` | 上游 Issue `#2180` 溯源 + Compose 生命周期审计 | `ControlsVisibilityStateTest` 新增 4 条用例（改前必挂） | `fix/controls-auto-hide-on-resume`<br/>(`07e1a6f`) | 命中上游 Issue `#2180` · 本地已验未推 |
| **NP-02** | `M3UParser` 将含空格/方括号的绝对 URL 静默丢弃，`parseUrl()` 也不兼容空格 | `M3UParser.kt:42,307-320` | 上游 Issue `#2157` 溯源 + URI 解析路径审计 | `M3UParserTest` 新增 3 条用例（空格/方括号/裸 `%`/IPv6/防双编码/路径穿越拒绝） | `fix/m3u-parser-urls-with-spaces`<br/>(`430cf53`) | 命中上游 Issue `#2157` · 本地已验未推 |
| **NP-03** | `rememberVolumeState` 的 `DisposableEffect(context)` 缺 `volumeState` key，音量广播永久绑在已废弃 `player == null` 实例 | `VolumeState.kt:37-50` | 白盒 Compose Effect 依赖审计 | `VolumeStateTest`（Compose + Robolectric，改前复现 `expected:<10> but was:<5>`） | `fix/volume-state-receiver-lifecycle`<br/>(`fd98ec5`) | 白盒新发现 · 本地已验未推 |
| **NP-04** | `SmbClient` 在 `listFiles`/`fileSize`/`openStream().close()` 误关 `Session` 缓存共享的 `DiskShare`，断开并发播放流 + 重连资源泄漏 | `SmbClient.kt:82-225` | 白盒协议审计 + `smbj-0.14.0` 字节码核查 `TreeConnectTable` | `SmbClientTest` 新增 2 条回归用例（验证共享 share 不被断连 + 重连释放旧资源） | `fix/smb-shared-diskshare-close`<br/>(`e39e205`) | 白盒新发现 · 本地已验未推 |
| **NP-05** | `FtpClient` 关流（如 seek 中断返回 426）/重连异常因共用 `runCatching` 跳过 `disconnect()` 导致控制连接泄漏 | `FtpClient.kt:65-170` | 白盒资源生命周期与异常路径审计 | `FtpClientTest` 新增 4 条用例（改前 4/4 复现控制连接泄漏） | `fix/ftp-control-socket-leak`<br/>(`99c50f9`) | 白盒新发现 · 本地已验未推 |
| **NP-06** | `WebDavClient.buildUrl()` 字符串拼接路径未做 RFC 3986 编码，含 `#`/`?`/`%`/`[`/`]` 触发 400/404 | `WebDavClient.kt:26-40` | 白盒 URL 构造与字符边界审计 | `WebDavClientTest` 本地 `HttpServer` 端到端用例（`Season #1 [100%]/Episode #01?.mp4`） | `fix/webdav-url-path-encoding`<br/>(`eeb590d`) | 白盒新发现 · 本地已验未推 |

> 完整补丁归档：`artifacts/nextplayer/patches/01-*.patch` ~ `06-*.patch`

---

## 三、2 个待单测复现线索（明确不计入已修复）

| 线索 ID | 所属仓库 | 源码位置 | 现状与缺口 |
| :--- | :--- | :--- | :--- |
| **LEAD-01** | `jellyfin/jellyfin-androidtv` | `playback/media3/exoplayer/.../ExoPlayerBackend.kt:249-310` | `stop()` 未清理 ExoPlayer 内部 mediaItems；回切已缓存条目时命中 `preparedItemIndex != null` 跳过 `prepareItem()`，在 `STATE_IDLE` 直接 `play()` 可能卡死。**已完成代码审查与 TLC 7 步反例（`NoStuckInIdleAfterPlay`），但尚未跑真实 ExoPlayer 实例单测。** |
| **LEAD-02** | `anilbeesetti/nextplayer` | `DecoderRecoveryManager.kt:144-147` | 首轮快扫发现 `onNonDecoderError()` 清空 `state` 但未清 `pendingRetry`，可能拦截后续 `onVideoReady()`。**尚未编写单测复现。** |

---

## 四、附注：研究 `backnotprop/pstack` 时顺带发现的 3 处缺陷

在项目启动前源码拆解 `backnotprop/pstack`（`0.15.51 @ 9fa04c9`）架构时，另发现 3 处自身代码/脚本问题（未计入移动端目标仓库统计）：

1. **`skills/poteto-mode/scripts/watch-pr/github.ts:691-698`**：`orderStack()` 向下找父 PR 缺少 `seen` 去重，同仓非 fork 环状 PR 会无限循环直至 OOM。
2. **`skills/poteto-mode/scripts/watch-pr/render.ts` & `bootstrap.ts`**：`renderPretty` 未对 `failing-checks` 与 `status-query` 做控制字符清洗；入口强绑 `bun` 且首次在插件目录内跑 `bun install`。
3. **`skills/poteto-mode/scripts/worktree-audit.sh:61,73,125`**：`rg -e "${wt}"` 把路径当正则、`xargs stat` 缺 `-0`、`mktemp` 缺 `EXIT` trap。

---

## 五、未运行项与验证边界声明

为保持工程严谨，以下未执行检查项显式留档：
- **AntennaPod**：本地已跑通 `:playback:service` 全套单测、Checkstyle、SpotBugs、Lint，上游 CI 已跑完 12/12（含 5 组 Android 模拟器测试）；但本地未执行真机手工 UI 回归。
- **Jellyfin Android TV**：本地已跑通全仓 `./gradlew test`（151 tasks）、Detekt 与 Lint；但因上游禁止 AI 贡献政策，上游 GitHub Actions 工作流未获批准触发。
- **Next Player**：6 个分支已分别通过对应模块 JVM/Robolectric/HttpServer 单测与 `ktlintCheck`；尚未运行全仓 `./gradlew test`、`assembleDebug` 以及 `AGENTS.md` 建议的 Android 模拟器 UI 手测。
