---
layout: home

hero:
  name: pstack Mobile Landing
  text: 移动端开源仓库缺陷挖掘与实证修复档案
  tagline: 记录使用 pstack（TLA+ / TLC 状态机模型检测 + 白盒溯源 + TDD 复现 + 最小修复）在 AntennaPod、Jellyfin Android TV、Next Player 三个活跃 Android 仓库中的发现、复现、修复与验证全链路。
  actions:
    - theme: brand
      text: 阅读方法论闭环
      link: /methodology
    - theme: alt
      text: 查看全量修复台账
      link: /ledger
    - theme: alt
      text: GitHub 原始档案库
      link: https://github.com/mobile-dev-harness/pstack_mobile_landing

features:
  - title: 1. 形式化 + 白盒双路发现
    details: 对播放生命周期与并发队列用 TLA+ / TLC 穷举最短反例（2–7 步），对 Compose 状态、第三方库字节码与网络协议栈用白盒追踪挖掘隐式耦合。
  - title: 2. 真实代码先跑挂再动手
    details: 严守“未在未改动的真实代码上复现失败不算实锤”铁律，全部 19 个已修复缺陷均有 Robolectric / Kotest / JUnit / 本地 HttpServer 复现记录。
  - title: 3. 最小根因修复与零胶水补丁
    details: 拆分为 11 个单职责独立分支，避免无关重构；同步记录未运行检查与上游 AI 政策踩坑复盘，确保每一项结论可核查。
---

## 全局实战数据总览

<div class="kpi-grid">
  <div class="kpi-card">
    <div class="kpi-value">3</div>
    <div class="kpi-label">目标开源仓库</div>
    <div class="kpi-sub">AntennaPod · Jellyfin Android TV · Next Player</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-value">19 + 2</div>
    <div class="kpi-label">实锤缺陷 + 待验线索</div>
    <div class="kpi-sub">19 个已单测复现并修复，2 个待实机/单测复现</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-value">11</div>
    <div class="kpi-label">独立修复分支</div>
    <div class="kpi-sub">4 组已提上游 Issue/PR · 7 组本地已验证待决策</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-value">100%</div>
    <div class="kpi-label">可追溯原始证据</div>
    <div class="kpi-sub">TLA+ 模型 · TLC 反例 · 复现测试 · Unified Patch 全归档</div>
  </div>
</div>

## pstack 端到端四阶段实证闭环

所有进入本档案库的案例，均严格走完以下四个阶段，并明确区分「已实测验证」与「待验证线索」：

<div class="stage-grid">
  <div class="stage-card">
    <div class="stage-num">STEP 01 · DISCOVER</div>
    <h4>如何被 pstack 发现</h4>
    <p>抽取状态变量与异步中断点，用 TLA+ / TLC（<code>statechart</code>）穷举违背不变式的最短路径，或结合依赖库字节码与 Compose 生命周期规则定向审计。</p>
  </div>
  <div class="stage-card">
    <div class="stage-num">STEP 02 · REPRODUCE</div>
    <h4>如何被真实复现</h4>
    <p>将反例步骤 1:1 翻译为未改动源码上的失败测试（Robolectric / Kotest / JUnit / 本地 HttpServer），确认断言失败并排除模型误报。</p>
  </div>
  <div class="stage-card">
    <div class="stage-num">STEP 03 · FIX</div>
    <h4>如何被最小修复</h4>
    <p>在干净的基线分支上按单职责拆分独立修复分支，直击根因（如补齐资源注销、重置残留状态、<code>collectLatest</code> 取消陈旧协程、RFC 3986 编码）。</p>
  </div>
  <div class="stage-card">
    <div class="stage-num">STEP 04 · VERIFY</div>
    <h4>修复后如何验证</h4>
    <p>重跑修复后 TLA+ 模型收敛全绿 + 回归单测 + 官方静态门禁（Checkstyle / SpotBugs / Lint / Detekt / ktlintCheck）+ 上游 CI，并明确标注未覆盖项。</p>
  </div>
</div>

```mermaid
flowchart LR
  A["目标仓库与贡献规范检查<br/>AI Policy / AGENTS.md / 分支基线"] --> B["Stage 1: 缺陷发现<br/>TLA+ / TLC 状态机穷举 + 白盒字节码/生命周期审计"]
  B --> C{"能否在未改动真代码上<br/>稳定复现?"}
  C -- 暂未跑实测 --> D["归类为待验证线索<br/>不提 PR / 显式标注"]
  C -- 复现失败确认 --> E["Stage 2: 归档复现证据<br/>反例步进 + 失败测试断言"]
  E --> F["Stage 3: 最小根因修复<br/>单职责分支 + 回归单测"]
  F --> G["Stage 4: 多层验证交付<br/>修复模型全绿 + 单测 + 静态检查 + CI"]
```

## 三大仓库深度案例入口

<div class="repo-grid">
  <div class="repo-card">
    <div>
      <h3>AntennaPod / AntennaPod</h3>
      <div class="repo-meta">
        <span class="pill pill-green">3 个实锤缺陷</span>
        <span class="pill pill-blue">2 Issue · 2 PR OPEN</span>
        <span class="pill pill-green">CI 12/12 全绿</span>
      </div>
      <p>通过 <code>AntennaPodSleepTimer.tla</code> 在 9 状态空间内一次性击穿 4 条不变式，定位困扰社区已久的僵尸定时器 <code>#8712</code> 根因，PR <code>#9003</code> 已获社区贡献者 APPROVED。</p>
    </div>
    <p><a href="./cases/antennapod">进入 AntennaPod 全链路实录 →</a></p>
  </div>

  <div class="repo-card">
    <div>
      <h3>jellyfin / jellyfin-androidtv</h3>
      <div class="repo-meta">
        <span class="pill pill-green">10 个实锤 + 1 线索</span>
        <span class="pill pill-amber">3 个修复分支</span>
        <span class="pill pill-red">触及 AI 政策已停推</span>
      </div>
      <p>用 <code>QueueLifecycle.tla</code> 与 <code>MediaStreamAndBackend.tla</code> 挖出洗牌越界、队列状态残留与异步流解析竞态 10 个实锤缺陷；同时完整复盘因未提前核查 AI 政策导致 Issue 被关的教训。</p>
    </div>
    <p><a href="./cases/jellyfin-androidtv">进入 Jellyfin Android TV 实录 →</a></p>
  </div>

  <div class="repo-card">
    <div>
      <h3>anilbeesetti / nextplayer</h3>
      <div class="repo-meta">
        <span class="pill pill-green">6 个实锤 + 1 线索</span>
        <span class="pill pill-blue">6 个本地分支</span>
        <span class="pill pill-green">自带 AGENTS.md</span>
      </div>
      <p>命中 2 个上游 Open Issue（<code>#2180</code>、<code>#2157</code>）并白盒新挖 4 个缺陷：Compose 音量广播绑定陈旧、<code>smbj</code> 共享 <code>DiskShare</code> 被提前关闭、FTP 控制连接泄漏与 WebDAV 路径未编码。</p>
    </div>
    <p><a href="./cases/nextplayer">进入 Next Player 实录 →</a></p>
  </div>
</div>

> **口径说明**：此前在研究工具本身时，我们也在 `backnotprop/pstack` 源码中顺带发现 3 处代码/脚本缺陷（`watch-pr` 同仓环状 PR 死循环、输出清洗不全与强绑 Bun、`worktree-audit.sh` 路径正则边界）。因 `pstack` 是被研究的方法论工具而非移动端靶标仓库，未计入上述 3 仓 / 19 缺陷统计，详见 [全量修复台账](./ledger)。
