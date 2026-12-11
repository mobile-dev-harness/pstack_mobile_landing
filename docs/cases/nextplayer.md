# Next Player：Compose 状态与网络媒体协议栈 6+1 缺陷实录

- **目标仓库**：[`anilbeesetti/nextplayer`](https://github.com/anilbeesetti/nextplayer)（现代 Kotlin + Jetpack Compose + Media3 Android 视频播放器，★4.9k+，自带 `AGENTS.md` 对 Agent 协作友好）
- **基线版本**：`main @ 17354e9`
- **覆盖模块**：`feature:player`（Compose 播放控制与音量状态）、`core:data`（M3U 歌单解析）、`core:media`（SMB / FTP / WebDAV 网络媒体客户端）
- **交付成果**：**6 个已复现并完成最小修复的实锤缺陷**（2 个直接命中上游 Open Issue 且无竞争 PR + 4 个白盒深度新发现），严格拆为 **6 个独立本地分支（0 已推送）**；另记录 **1 个早期未跑单测线索**。
- **原始档案**：[`artifacts/nextplayer/patches/`](https://github.com/mobile-dev-harness/pstack_mobile_landing/tree/main/artifacts/nextplayer/patches)（6 份含生产修复与完整回归测试的 Unified Patch）。

---

## 一、6 个缺陷发现全景图

与前两个仓库聚焦单一播放服务状态机不同，`nextplayer` 的 6 个缺陷横跨 **UI 声明式生命周期、文本协议解析、第三方 SMB 库隐式缓存契约、TCP 控制通道异常清理、RFC 3986 路径编码** 五类典型移动端工程边界：

```mermaid
flowchart LR
  NP["nextplayer @ 17354e9"] --> UI["feature:player · Compose 状态"]
  NP --> DATA["core:data · 歌单解析"]
  NP --> NET["core:media · 网络媒体客户端"]

  UI --> B1["NP-01: Issue #2180<br/>后台切回控制栏不自动隐藏"]
  UI --> B3["NP-03: 白盒新发现<br/>音量键广播绑在废弃 player=null"]
  DATA --> B2["NP-02: Issue #2157<br/>M3U 含空格/方括号 URL 被丢弃"]
  NET --> B4["NP-04: 白盒 + 字节码审计<br/>SmbClient 误关共享 DiskShare"]
  NET --> B5["NP-05: 白盒异常路径审计<br/>FtpClient 控制连接泄漏"]
  NET --> B6["NP-06: 白盒编码边界审计<br/>WebDavClient 路径未百分号编码"]
```

---

## 二、逐案四阶段详情（发现 → 复现 → 修复 → 验证）

### 1. NP-01（上游 Issue `#2180`）：后台播放切回前台控制栏永不自动隐藏

- **分支与位置**：`fix/controls-auto-hide-on-resume`（`07e1a6f`）｜`feature/player/.../state/ControlsVisibilityState.kt`
- **如何发现**：顺着上游 Open Issue `#2180` 追踪 `rememberControlsVisibilityState()` 与 `observe()` 的状态流转。用户开启后台播放后切回前台，Activity 重建导致 `MediaController` 重连并创建新的 `ControlsVisibilityState`（初始 `controlsVisible = true`）；但此时 `player.isPlaying` 早已经是 `true`，不会再触发 `Player.EVENT_IS_PLAYING_CHANGED`，导致 `autoHideControls()` 永远不被调度。同时 `remember { ... }` 缺少 `(player, hideAfter)` key，`LaunchedEffect` 绑的是 `player` 而非 `controlsVisibilityState`。
- **如何复现**：在 `ControlsVisibilityStateTest.kt` 中新增 4 条回归用例（模拟 `player.isPlaying == true` 时进入 `observe()`、暂停态不误隐藏、取消协程清理定时任务等），改前核心用例必挂。
- **如何修复**：
  ```diff
  -    val controlsVisibilityState = remember {
  +    val controlsVisibilityState = remember(player, hideAfter) {
  -    LaunchedEffect(key1 = player) { controlsVisibilityState.observe() }
  +    LaunchedEffect(key1 = controlsVisibilityState) { controlsVisibilityState.observe() }
  ...
       suspend fun observe() {
  -        player.listen { events ->
  +        try {
  +            if (controlsVisible && player.isPlaying) {
  +                autoHideControls()
  +            }
  +            player.listen { events ->
  +                if (events.contains(Player.EVENT_IS_PLAYING_CHANGED)) {
  +                    if (player.isPlaying && controlsVisible) {
  +                        autoHideControls()
  +                    }
  +                }
  +            }
  +        } finally {
  +            autoHideControlsJob?.cancel()
  +        }
       }
  ```
- **如何验证**：`ControlsVisibilityStateTest` **8 / 8 PASSED** + `:feature:player:ktlintCheck` **PASSED**。

---

### 2. NP-02（上游 Issue `#2157`）：M3U 含空格/方括号绝对 URL 被静默丢弃

- **分支与位置**：`fix/m3u-parser-urls-with-spaces`（`430cf53`）｜`core/data/.../playlist/M3UParser.kt`
- **如何发现**：排查上游 Issue `#2157` 时检查 `String.toUriOrNull()`（`:307-320`）。当输入 `http://localhost/a1 test.mp4` 等含空格或 `[` `]` 的绝对 URL 时，`URI(this)` 抛 `URISyntaxException`，进入 `recoverCatching` 后被 `require(':' !in this && '\\' !in this)` 直接拦死——任何带 scheme（含 `:`）的绝对 URL 都被静默返回 `null` 丢弃；同时 `parseUrl()` 直接调 `URI(url)` 也不支持空格。
- **如何复现**：在 `M3UParserTest.kt` 新增 3 条用例，覆盖含空格/方括号/裸 `%` 的绝对 URL、IPv6 host、已编码 `%20` 不二次双编码，以及非法 host 空格 / `..` / 反斜杠安全拒绝。改前含空格与方括号条目返回空列表。
- **如何修复**：新增 `encodeAbsoluteHierarchicalUri()`，先匹配合法绝对分层前缀 `[A-Za-z][A-Za-z0-9+.-]*://[^/?#\s\\]*`（拒绝 host 空格与反斜杠），仅对路径/查询/片段中的未编码非法字符和裸 `%` 做百分号编码，保留合法 `%XX` 防双编码；`parseUrl()` 统一复用 `toUriOrNull()`。
- **如何验证**：`:core:data:testDebugUnitTest` 全部 **23 / 23 PASSED** + `:core:data:ktlintCheck` **PASSED**。

---

### 3. NP-03（白盒新发现）：实体音量键广播永久绑定在废弃的 `player == null` 实例

- **分支与位置**：`fix/volume-state-receiver-lifecycle`（`fd98ec5`）｜`feature/player/.../state/VolumeState.kt`
- **如何发现**：白盒审计 `feature:player` 全部 Compose Effect 依赖 key 时发现，`MediaPlayerContent` 在 `if (player == null) return` 之前调用 `rememberVolumeState(player, ...)`。播放器启动时 `player` 从 `null` 异步变为 `MediaController`，`remember(player)` 创建了新的活跃 `VolumeState`；但 `DisposableEffect(key1 = context)` **未依赖 `volumeState`**，导致系统 `VOLUME_CHANGED_ACTION` 广播接收器永远绑在首帧已废弃的 `player == null` 实例上，实体音量键变化无法同步到活跃 UI 状态；`showVolumePanelIfHeadsetIsOn` 也缺少 `remember` key。
- **如何复现**：新建 Compose + Robolectric 测试 `VolumeStateTest.kt`，模拟首帧 `player = null` 后重组为非空 `player`，再发送系统音量变化广播；**改前稳定复现失败：`expected:<10> but was:<5>`**。
- **如何修复**：
  ```diff
  -    val volumeState = remember(player) {
  +    val volumeState = remember(player, context, showVolumePanelIfHeadsetIsOn) {
  ...
  -    LaunchedEffect(key1 = player) { volumeState.initialize() }
  -    DisposableEffect(key1 = context) { volumeState.handleLifecycle(disposableEffectScope = this) }
  +    LaunchedEffect(key1 = volumeState) { volumeState.initialize() }
  +    DisposableEffect(context, volumeState) { volumeState.handleLifecycle(disposableEffectScope = this) }
  ```
- **如何验证**：`VolumeStateTest` **2 / 2 PASSED** + `:feature:player:ktlintCheck` **PASSED**。

---

### 4. NP-04（白盒 + 依赖字节码新发现）：SMB 共享 `DiskShare` 被提前关闭中断播放

- **分支与位置**：`fix/smb-shared-diskshare-close`（`e39e205`）｜`core/media/.../network/clients/SmbClient.kt`
- **如何发现**：审计 `SmbClient.kt` 时注意到 `connect()`、`listFiles()`、`fileSize()` 与 `openStream().close()` 都在频繁调用 `(sess.connectShare(name) as DiskShare).use { ... }` 或 `share.close()`。直接反编译核查 `smbj-0.14.0` 字节码确认：**`Session.connectShare(name)` 会从 `TreeConnectTable` 返回同一个缓存复用的 `DiskShare` 对象**，而 `Session.logoff()` / `Session.close()` 负责断连时统一释放。在任意一次查文件大小、列目录或关闭另一条流时调 `share.close()`，都会直接断开同一 share 上正在播放的视频流！此外重连 `connect()` 前未关闭旧 session/connection 资源。
- **如何复现**：在 `SmbClientTest.kt` 新增 2 条回归测试：① 验证在共享缓存 `DiskShare` 上并发执行 `openStream()` + `fileSize()` + `listFiles()` + 关掉第二条流时，共享 `DiskShare` 绝不被关闭且流关闭幂等；② 验证重复 `connect()` 会释放旧 session/connection/client。
- **如何修复**：移除 `connect()`、`listFiles()`、`fileSize()`、`openStream()` 中的 `share.close()` / `.use`，只关闭具体 `File` 句柄；流 `close()` 增加 `AtomicBoolean` 幂等守卫；`connect()` 开头先调用 `closeResources()`。
- **如何验证**：`SmbClientTest` **9 / 9 PASSED** + `:core:media:ktlintCheck` **PASSED**。

---

### 5. NP-05（白盒新发现）：FTP 控制连接在 seek 关流与重连异常时泄漏

- **分支与位置**：`fix/ftp-control-socket-leak`（`99c50f9`）｜`core/media/.../network/clients/FtpClient.kt`
- **如何发现**：审计 `FtpClient.kt` 流关闭逻辑时发现，`openStream()` 返回的 `InputStream.close()` 把三步清理塞在同一个 `runCatching` 块里：
  ```kotlin
  runCatching {
      if (streamClient.isConnected) {
          streamClient.completePendingCommand()
          streamClient.logout()
          streamClient.disconnect()
      }
  }
  ```
  当视频 seek 中途关闭数据流时，服务端常返回 `426 Transfer aborted` 或抛 `IOException`，导致 `completePendingCommand()` 或 `logout()` 抛出异常后直接跳出 `runCatching`，**永久跳过 `disconnect()` 泄漏 TCP 控制连接**；同理 `retrieveFileStream()` 抛异常、重复 `connect()` 覆盖旧 `ftpClient`、以及 `disconnect()` 中 `logout()` 抛异常均会泄漏。
- **如何复现**：新建 `FtpClientTest.kt` 4 条用例覆盖上述 4 条异常路径（含 `close()` 幂等校验），**改前 4/4 全部复现控制连接未 `disconnect()` 泄漏**。
- **如何修复**：将 `completePendingCommand()`、`logout()`、`disconnect()` 拆分为 3 个独立 `runCatching` 确保 `disconnect()` 必然执行；`openStream()` 建流阶段用 `try/catch` 兜底断开；流 `close()` 改为 `AtomicBoolean` 幂等；`connect()` 前先 `closeBrowsingClient()`。
- **如何验证**：`FtpClientTest` **4 / 4 PASSED** + `:core:media:ktlintCheck` **PASSED**。

---

### 6. NP-06（白盒新发现）：WebDAV 路径特殊字符未编码致 400 / 404

- **分支与位置**：`fix/webdav-url-path-encoding`（`eeb590d`）｜`core/media/.../network/clients/WebDavClient.kt`
- **如何发现**：检查 `WebDavClient.buildUrl()`（`:26-40`）发现其直接用字符串拼接 `"$authority/$base/$clean"`，未对路径段做 RFC 3986 百分号编码。只要目录或文件名含 `#`、`?`、`%`、`[`、`]` 或空格（例如影视库常见命名 `Season #1 [100%]/Episode #01?.mp4`），URL 就会在 `#` / `?` 处被截断或因非法字符触发 400 / 404。
- **如何复现**：在 `WebDavClientTest.kt` 搭建真实本地 `HttpServer` 端到端用例，对 `Season #1 [100%]/Episode #01?.mp4` 执行 `listFiles()`、`fileSize()`、`openStream()`，验证服务端收到的原始 `rawPath` 与响应正确性。
- **如何修复**：改用 OkHttp `HttpUrl.Builder()` + 按 UTF-8 字节逐段执行 RFC 3986 路径段编码（兼顾 IPv6 host、方括号与中文/多字节 UTF-8 文件名）。
- **如何验证**：`WebDavClientTest` + `WebDavPlaybackTest` **7 / 7 PASSED** + `:core:media:ktlintCheck` **PASSED**。

---

## 三、待验证线索与未运行检查说明

1. **早期未复现线索（LEAD-02）**：首轮快扫时在 `DecoderRecoveryManager.kt:144-147` 观察到 `onNonDecoderError()` 清空 `state` 但未清 `pendingRetry`，可能导致后续 `onVideoReady()` 在第 30 行被提前拦住。目前尚未跑单测复现，因此未开分支、不计入 6 个实锤修复。
2. **明确未运行项**：本轮 6 个分支均完成了各自所属模块的 JVM / Robolectric / 本地 `HttpServer` 回归单测与 `ktlintCheck`；**尚未运行**全仓 `./gradlew test`、`assembleDebug` 或 Android 模拟器手工验证（仓库 `AGENTS.md` 建议 UI 相关 PR 附带模拟器验证记录，拟在正式推送 PR 前按需补齐）。
