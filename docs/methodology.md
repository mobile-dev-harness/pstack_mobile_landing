# pstack 移动端缺陷挖掘与验证闭环

本文提炼我们在三个真实 Android 开源项目（`AntennaPod`、`jellyfin-androidtv`、`nextplayer`）中落地 **pstack**（`backnotprop/pstack`）工程工作流的实际打法，说明每一个缺陷是如何经历 **发现 → 复现 → 修复 → 验证** 四个环节并沉淀为可审计证据的。

---

## 一、为什么这套方法在移动端有效？

移动端播放器与媒体客户端普遍存在四类传统单测极难覆盖的高危区域：

1. **多源异步事件交错状态机**：如播放位置回调（`PlaybackPositionEvent`）× 跳过片尾（`seekTo(duration)`）× 传感器监听（`ShakeListener`）× EventBus Sticky 事件（`AntennaPod`）。
2. **跨操作队列与协程竞态**：如 `clear()` / `removeEntry()` / `SHUFFLE` 缓存跨队列残留，以及 `Dispatchers.IO` 解析慢于用户切歌/停止操作（`jellyfin-androidtv`）。
3. **声明式 UI 与宿主生命周期错配**：Jetpack Compose 中 `remember` / `LaunchedEffect` / `DisposableEffect` 的 key 漏写，导致广播接收器或监听协程永久滞留在已废弃状态对象上（`nextplayer`）。
4. **底层网络协议栈与第三方库隐式契约**：如 `smbj` 内部 `Session.connectShare()` 缓存复用同一个 `DiskShare`、Apache Commons Net `FTPClient` 在 `426` 异常时跳过 `disconnect()`、WebDAV 路径段未按 RFC 3986 编码（`nextplayer`）。

---

## 二、四阶段标准执行流程

### 阶段 1：如何被 pstack 发现（Discover）

我们在实战中根据模块性质分两条路发现缺陷，不“拿着锤子找钉子”：

| 发现路径 | 对应 pstack 机制 | 适用模块 | 实际产出 |
| :--- | :--- | :--- | :--- |
| **路径 A：TLA+ / TLC 形式化穷举** | `/create-formal-verification-skill` + `/statechart`（`tla2tools.jar v1.7.4`） | 状态变量明确、异步事件交错密集的核心服务（`SleepTimer`、`QueueService`、`MediaStreamService`、`ExoPlayerBackend`） | AntennaPod 3 个缺陷（2–3 步反例）；Jellyfin 10 个实锤 + 1 线索（2–7 步反例） |
| **路径 B：白盒契约与字节码审计** | `investigation` / `blast-radius` / `boundary-discipline` | Compose UI 状态、URI/M3U 解析器、SMB/FTP/WebDAV 客户端与第三方库调用边界 | Next Player 6 个实锤（2 上游 Issue + 4 白盒新挖）+ 1 线索 |

**发现阶段的三条硬纪律**：
- **模型原子步对齐真实中断点**：建模时每个 TLA+ Action 对应主线程不可分方法或真实的协程挂起点（如 `Dispatchers.IO` 解析），绝不把可被打断的两步异步操作合并成一步。
- **不变式写成人话业务红线**：例如 `NoZombieTimer`（服务置空后定时器不得仍挂在 EventBus 上）、`NoPlayStaleItem`（切歌或停止后陈旧流解析结果不得触发播放）、`EstimatedSizeAccurate`（清队列后新队列长度不得被旧删除计数污染）。
- **直查依赖库真实字节码**：遇到 `smbj-0.14.0` 的 `Session.connectShare()` 生命周期不确定时，不靠猜文档，直接核查 JAR 字节码确认 `TreeConnectTable` 缓存复用机制。

---

### 阶段 2：如何被复现（Reproduce）

对应 `pstack` 的 `principle-prove-it-works` 与 `tdd` 原则：**TLC 反例或静态阅读发现的问题，必须先在未修改的生产代码上写出失败单测，否则绝不列为实锤。**

1. **反例 1:1 翻译为自动化测试**：
   - **AntennaPod**：编写 Robolectric 测试 `Media3SleepTimerReplayTest.java`，在未改动的 `develop @ 69ed9d1` 上精准观测到 `EventBus.isRegistered(timer) == true`、加速度计监听数 `1`、sticky 事件未取消、且下一集被幽灵淡出音量 `setVolume(0.5f)`。
   - **Jellyfin Android TV**：编写 `PlaybackStateMachineReproTests.kt`（8 条）与 `MediaStreamServiceReproTests.kt`（2 条），在未改动的 `master @ 9ec1b7b` 上 **10/10 复现失败**。
   - **Next Player**：分别为 6 个缺陷编写先挂后绿的 TDD 回归测试（含 Compose + Robolectric 复现 `expected:<10> but was:<5>`、Mock `DiskShare`/`FTPClient` 复现提前关闭与 4/4 连接泄漏、本地 `HttpServer` 端到端复现 400/404）。
2. **诚实隔离未复现线索**：
   - Jellyfin 的 `ExoPlayerBackend.stop()`（已完成 TLC 7 步反例，未跑真实 ExoPlayer 实例单测）和 Next Player 的 `DecoderRecoveryManager.onNonDecoderError()`（静态代码线索，未跑单测）均被**明确标记为待验证线索**，不混入实锤修复列表，也不盲目提交 PR。

---

### 阶段 3：如何被修复（Fix）

对应 `pstack` 的 `bug-fix` 与单职责拆分原则：

1. **按根因域拆分独立分支**：绝不把多个不相关修复揉进一个巨型 PR（例如 AntennaPod 最终按方案 B 拆成 2 个独立分支，生产代码分别仅 `+8` 行和 `+4` 行；Next Player 6 个问题严格拆成 6 个独立分支）。
2. **修根因不打表面补丁**：
   - `AntennaPod`：不仅在 `EpisodeSleepTimer` 拦截 `currentEpisodeTimeLeft <= 0`，还在 `Media3PlaybackService.onSleepTimerUpdated(isOver)` 补防御性 `expiredTimer.stop()`，并对齐 `ClockSleepTimer.updateRemainingTime()` 注销 `shakeListener`。
   - `Jellyfin`：`MediaStreamService` 改用 `collectLatest` 并在 `ensureMediaStream()` 显式 `if (it is CancellationException) throw it`，防止 Kotlin `runCatching` 吞掉结构化并发取消信号。
   - `Next Player`：`SmbClient` 停止在单次查询/关流中误关共享 `DiskShare` 并将流 `close()` 改为 `AtomicBoolean` 幂等；`FtpClient` 拆分独立 `runCatching` 保证 `disconnect()` 必达；`WebDavClient` 改用 `HttpUrl.Builder` + RFC 3986 UTF-8 路径段编码。
3. **测试伴随提交**：每个分支都带入最小、确定性的回归单元测试，确保未来重构不会回归。

---

### 阶段 4：修复后如何验证（Verify）

我们执行四层递进验证，并强制披露「未运行项」：

```mermaid
flowchart TD
  V1["第 1 层：形式化模型重验<br/>修改后 TLA+ 穷举全部不变式通过（exit 0）"] --> V2["第 2 层：模块与全仓回归单测<br/>改前必挂 / 改后全绿（Robolectric / Kotest / JUnit / HttpServer）"]
  V2 --> V3["第 3 层：仓库官方静态质量门禁<br/>Checkstyle · SpotBugs · Android Lint · Detekt · ktlintCheck"]
  V3 --> V4["第 4 层：上游 CI 与社区 Review<br/>GitHub Actions 单元 + 模拟器矩阵 + 维护者/贡献者审查"]
```

- **AntennaPod**：修复后 `AntennaPodSleepTimerFixed.tla` 从 9 状态收敛至 5 个干净状态、6 条不变式全绿；本地单测、Checkstyle、SpotBugs、Lint 全过；上游 GitHub Actions **12/12 全绿**（含 3 组 Unit Test + 5 组 Emulator Test），PR `#9003` 获得社区贡献者 `ibrahim-iqbal` 的 `APPROVED`。
- **Jellyfin Android TV**：本地 `:playback:core:testDebugUnitTest`、`detekt`、`:playback:core:lint` 及全仓 `./gradlew test`（**151 tasks 全部通过**）。
- **Next Player**：6 个分支均完成各自模块 JVM / Robolectric 回归单测与对应模块 `ktlintCheck`；**尚未运行项**明确标注为全仓 `./gradlew test`、`assembleDebug` 与 Android 模拟器 UI 手测。

---

## 三、重要工程教训：先查 AI 贡献政策再提外部 PR

在 `jellyfin/jellyfin-androidtv` 的实战中，我们虽然产出了本地 151 tasks 全绿、Detekt 0 告警的高质量修复，但提交的 Issue `#6071`、`#6072` 被维护者以**未使用官方模板且违反 Jellyfin LLM/AI Development Policy**关闭（`NOT_PLANNED`）。

这一真实踩坑直接固化为后续排查的 **第 0 步前置闸门**：

1. 克隆目标仓库后，**第一时间检查** `CONTRIBUTING.md`、`AGENTS.md`、`.github/ISSUE_TEMPLATE/` 与组织级 AI Policy。
2. 明确禁止 AI 贡献的仓库（如 `jellyfin/jellyfin-androidtv`）：立即停止外部推送，仅保留本地技术复盘与学习记录。
3. 明确欢迎或规范了 Agent 协作的仓库（如自带 `AGENTS.md` 的 `anilbeesetti/nextplayer`、接受小而精准验证修复的 `AntennaPod/AntennaPod`）：严格按官方分支基线、模板与测试要求提交。
