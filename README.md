# pstack Mobile Landing

记录使用 **pstack** 工程工作流（TLA+ / TLC 状态机形式化验证 + `/statechart` + 白盒契约/字节码审计 + TDD 复现 + 最小根因修复）在三个活跃 Android 开源媒体客户端中的**缺陷发现、真实复现、最小修复与多层验证**完整档案。

- **在线互动文档站（GitHub Pages）**：<https://mobile-dev-harness.github.io/pstack_mobile_landing/>
- **所属组织**：[`mobile-dev-harness`](https://github.com/mobile-dev-harness)

---

## 全局统计总览（截至 2026-12-11）

- **目标排查仓库**：**3 个**（`AntennaPod/AntennaPod`、`jellyfin/jellyfin-androidtv`、`anilbeesetti/nextplayer`）
- **实锤缺陷（已单测复现并修复）**：**19 个**
- **待单测复现线索**：**2 个**（`ExoPlayerBackend.stop()`、`DecoderRecoveryManager.onNonDecoderError()`，明确隔离不计入已修复）
- **独立修复分支**：**11 个**（已提交上游 **4 Issue + 4 PR**；**7 个本地分支**已验证待决策）

| 仓库 | 基线 Commit | 实锤修复 | 待验线索 | 独立分支 | 上游状态与验证摘要 | 深度实录 |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **AntennaPod/AntennaPod** | `develop @ 69ed9d1` | 3 | 0 | 2 | [Issue #9000](https://github.com/AntennaPod/AntennaPod/issues/9000) / [PR #9002](https://github.com/AntennaPod/AntennaPod/pull/9002) (`OPEN`, CI 12/12 ✅)<br/>[Issue #9001](https://github.com/AntennaPod/AntennaPod/issues/9001) / [PR #9003](https://github.com/AntennaPod/AntennaPod/pull/9003) (`OPEN`, CI 12/12 ✅, `APPROVED`) | [`docs/cases/antennapod.md`](./docs/cases/antennapod.md) |
| **jellyfin/jellyfin-androidtv** | `master @ 9ec1b7b` | 10 | 1 | 3 | [Issue #6071](https://github.com/jellyfin/jellyfin-androidtv/issues/6071) / [PR #6073](https://github.com/jellyfin/jellyfin-androidtv/pull/6073)、[Issue #6072](https://github.com/jellyfin/jellyfin-androidtv/issues/6072) / [PR #6074](https://github.com/jellyfin/jellyfin-androidtv/pull/6074)（Issue 因触及 Jellyfin AI 政策关闭，已停推第 3 分支）；本地全仓 151 tasks + Detekt/Lint 通过 | [`docs/cases/jellyfin-androidtv.md`](./docs/cases/jellyfin-androidtv.md) |
| **anilbeesetti/nextplayer** | `main @ 17354e9` | 6 | 1 | 6 | 2 个命中上游 Open Issue（`#2180`、`#2157`）+ 4 个白盒新发现（Compose 音量广播、SMB 共享 `DiskShare`、FTP 控制连接、WebDAV 路径编码）；0 已推送，各自模块单测 + `ktlintCheck` 通过 | [`docs/cases/nextplayer.md`](./docs/cases/nextplayer.md) |

> **口径附注**：此前在源码拆解工具 `backnotprop/pstack`（`0.15.51 @ 9fa04c9`）本身时，亦顺带记录 3 处代码/脚本缺陷（`watch-pr` 环状 PR 死循环、输出清洗不全/强绑 Bun、`worktree-audit.sh` 路径边界），未计入上述 3 仓 / 19 缺陷统计，详见 [`docs/ledger.md`](./docs/ledger.md)。

---

## 仓库目录结构与原始可验证资产

```text
pstack_mobile_landing/
├── site/                                # 零外链交互式 GitHub Pages 站点（深蓝蓝图页 + Excalidraw rough.js 手绘图）
│   ├── index.html                       # 总览、四阶段闭环、三仓手绘图谱与全量台账
│   └── assets/                          # style.css / rough.js / excalidraw-diagrams.js / data.js / site.js / mark.svg
├── docs/                                # 仓库内可直接阅读的完整 Markdown 深度复盘文档
│   ├── methodology.md                   # pstack 发现 → 复现 → 修复 → 验证方法论与 AI Policy 教训
│   ├── ledger.md                        # 全量 19+2 缺陷与 11 分支总台账
│   └── cases/
│       ├── antennapod.md                # AntennaPod 深度实录
│       ├── jellyfin-androidtv.md        # Jellyfin Android TV 深度实录
│       └── nextplayer.md                # Next Player 6 案深度实录
└── artifacts/                           # 可直接审计/复跑的原始工程证据
```

---

## 本地预览

```bash
python3 -m http.server 4173 --directory site
```

推送至 `main` 分支后，[`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) 会自动将 `site/` 发布到 GitHub Pages。
