(function () {
  const DATA = window.PSTACK_DATA;
  if (!DATA) return;

  function setHidden(el, shouldHide) {
    if (!el) return;
    if (shouldHide) {
      el.setAttribute('hidden', '');
    } else {
      el.removeAttribute('hidden');
    }
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderDiffHtml(diffText) {
    return diffText.split('\n').map(function (line) {
      const safe = esc(line);
      if (line.startsWith('+') && !line.startsWith('+++')) {
        return '<span class="diff-line diff-add">' + safe + '</span>';
      }
      if (line.startsWith('-') && !line.startsWith('---')) {
        return '<span class="diff-line diff-del">' + safe + '</span>';
      }
      if (line.startsWith('@@') || line.startsWith('---') || line.startsWith('+++')) {
        return '<span class="diff-line diff-hunk">' + safe + '</span>';
      }
      return '<span class="diff-line">' + safe + '</span>';
    }).join('');
  }

  // 1. Pipeline interactive stage switcher
  const pipeTag = document.getElementById('pipeline-explain-tag');
  const pipeText = document.getElementById('pipeline-explain-text');
  const pipeTabs = document.querySelectorAll('[data-pipe-stage]');
  const pipeNodes = document.querySelectorAll('[data-pipe-node]');

  function selectPipelineStage(stage) {
    const info = DATA.pipelineStages[stage];
    if (!info) return;
    if (pipeTag) pipeTag.textContent = info.tag;
    if (pipeText) pipeText.textContent = info.text;

    pipeTabs.forEach(function (btn) {
      const active = btn.getAttribute('data-pipe-stage') === stage;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    pipeNodes.forEach(function (node) {
      const active = node.getAttribute('data-pipe-node') === stage;
      node.setAttribute('opacity', active ? '1' : '0.45');
    });
  }

  pipeTabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      selectPipelineStage(btn.getAttribute('data-pipe-stage'));
    });
  });
  pipeNodes.forEach(function (node) {
    node.addEventListener('click', function () {
      selectPipelineStage(node.getAttribute('data-pipe-node'));
    });
  });

  // 2. Repo switcher & dynamic 4-stage dossier renderer
  const repoBtns = document.querySelectorAll('[data-repo-tab]');
  const repoDiagrams = document.querySelectorAll('[data-repo-diagram]');
  const repoHeaderSlot = document.getElementById('repo-summary-slot');
  const dossierSlot = document.getElementById('repo-dossier-slot');

  function renderDossiers(repoKey) {
    const repo = DATA.repos[repoKey];
    if (!repo || !repoHeaderSlot || !dossierSlot) return;

    repoHeaderSlot.innerHTML =
      '<div class="repo-summary-info">' +
        '<h3>' + esc(repo.name) + '</h3>' +
        '<p>' + esc(repo.subtitle) + '</p>' +
        '<p style="margin-top:8px;color:#d6e3f5;">' + esc(repo.summary) + '</p>' +
      '</div>' +
      '<div class="repo-summary-links">' +
        repo.links.map(function (l) {
          return '<a class="mini-link" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + esc(l.label) + '</a>';
        }).join('') +
      '</div>';

    dossierSlot.innerHTML = repo.dossiers.map(function (d, idx) {
      const drawerId = 'drawer-' + repoKey + '-' + idx;
      const defaultOpen = idx === 0;
      return (
        '<article class="dossier-card" id="' + esc(d.anchor) + '">' +
          '<div class="dossier-head">' +
            '<div class="dossier-title-group">' +
              '<div class="dossier-id-row">' +
                '<span class="dossier-id">' + esc(d.id) + '</span>' +
                d.badges.map(function (b) {
                  return '<span class="pill pill-' + esc(b.tone) + '">' + esc(b.text) + '</span>';
                }).join('') +
              '</div>' +
              '<h4>' + esc(d.title) + '</h4>' +
              '<span class="dossier-branch">branch: ' + esc(d.branch) + '</span>' +
            '</div>' +
            '<a class="mini-link" href="' + esc(d.artifactUrl) + '" target="_blank" rel="noopener noreferrer">完整 Patch ↗</a>' +
          '</div>' +
          '<div class="dossier-stages">' +
            '<div class="stage-box">' +
              '<div class="stage-box-label s-discover">01 / 如何被 pstack 发现</div>' +
              '<p>' + esc(d.discover) + '</p>' +
            '</div>' +
            '<div class="stage-box">' +
              '<div class="stage-box-label s-repro">02 / 如何被真实复现</div>' +
              '<p>' + esc(d.reproduce) + '</p>' +
            '</div>' +
            '<div class="stage-box">' +
              '<div class="stage-box-label s-fix">03 / 如何被最小修复</div>' +
              '<p>' + esc(d.fix) + '</p>' +
            '</div>' +
            '<div class="stage-box">' +
              '<div class="stage-box-label s-verify">04 / 修复后如何验证</div>' +
              '<p>' + esc(d.verify) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="dossier-evidence">' +
            '<div class="evidence-toggle-bar">' +
              '<div class="evidence-tabs">' +
                '<button type="button" class="evidence-btn' + (defaultOpen ? ' active' : '') + '" data-ev-target="' + drawerId + '" data-ev-mode="diff">最小生产 Diff</button>' +
                '<button type="button" class="evidence-btn" data-ev-target="' + drawerId + '" data-ev-mode="repro">复现测试片段</button>' +
                '<button type="button" class="evidence-btn" data-ev-target="' + drawerId + '" data-ev-mode="hide">收起代码</button>' +
              '</div>' +
              '<span class="dossier-branch">点击切换源码级证据视图</span>' +
            '</div>' +
            '<div class="code-drawer" id="' + drawerId + '"' + (defaultOpen ? '' : ' hidden') + '>' +
              '<pre data-panel-diff>' + renderDiffHtml(d.diff) + '</pre>' +
              '<pre data-panel-repro hidden><code>' + esc(d.reproCode) + '</code></pre>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    bindEvidenceButtons();
  }

  function bindEvidenceButtons() {
    dossierSlot.querySelectorAll('[data-ev-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const targetId = btn.getAttribute('data-ev-target');
        const mode = btn.getAttribute('data-ev-mode');
        const drawer = document.getElementById(targetId);
        if (!drawer) return;

        const bar = btn.closest('.evidence-tabs');
        if (bar) {
          bar.querySelectorAll('.evidence-btn').forEach(function (b) {
            b.classList.toggle('active', b === btn && mode !== 'hide');
          });
        }

        if (mode === 'hide') {
          drawer.hidden = true;
          return;
        }
        drawer.hidden = false;
        const diffPre = drawer.querySelector('[data-panel-diff]');
        const reproPre = drawer.querySelector('[data-panel-repro]');
        if (diffPre) diffPre.hidden = mode !== 'diff';
        if (reproPre) reproPre.hidden = mode !== 'repro';
      });
    });
  }

  function selectRepo(repoKey) {
    repoBtns.forEach(function (btn) {
      const active = btn.getAttribute('data-repo-tab') === repoKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    repoDiagrams.forEach(function (panel) {
      panel.hidden = panel.getAttribute('data-repo-diagram') !== repoKey;
    });
    renderDossiers(repoKey);
  }

  repoBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      selectRepo(btn.getAttribute('data-repo-tab'));
    });
  });

  // 3. AntennaPod Buggy <-> Fixed state machine switcher
  const apModeBtns = document.querySelectorAll('[data-ap-mode]');
  const apBuggySvg = document.getElementById('svg-antennapod-buggy');
  const apFixedSvg = document.getElementById('svg-antennapod-fixed');
  const apExplainTag = document.getElementById('ap-explain-tag');
  const apExplainText = document.getElementById('ap-explain-text');

  apModeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const mode = btn.getAttribute('data-ap-mode');
      apModeBtns.forEach(function (b) {
        b.classList.remove('active-danger', 'active-success');
        if (b === btn) {
          b.classList.add(mode === 'buggy' ? 'active-danger' : 'active-success');
        }
      });
      setHidden(apBuggySvg, mode !== 'buggy');
      setHidden(apFixedSvg, mode !== 'fixed');
      if (apExplainTag && apExplainText) {
        if (mode === 'buggy') {
          apExplainTag.textContent = 'BUGGY MODEL · 9 STATES · 4 INVARIANTS BROKEN';
          apExplainText.textContent = '未修复前，TLC 在 9 个可达状态中击穿全部 4 条业务不变式：2 步抵达 ZOMBIE（EventBus + 加速度计 + 通知栏 Sticky 全泄漏，命中 #8712），2 步抵达 DANGLING（永久阻断自动定时），3 步抵达 LEAKED（摇一摇/延长后加速度计常驻耗电）。';
        } else {
          apExplainTag.textContent = 'FIXED MODEL · 5 STATES · 6/6 INVARIANTS PASS (EXIT 0)';
          apExplainText.textContent = '合入 +12/-0 行最小修复后，AntennaPodSleepTimerFixed.tla 状态空间收敛为 5 个干净状态、20 条迁移（10 条外部转移），全部 4 个违规红框状态彻底消失，6 条不变式 100% 通过。';
        }
      }
    });
  });

  // 4. Jellyfin Race <-> QueueLifecycle diagram switcher
  const jfModeBtns = document.querySelectorAll('[data-jf-mode]');
  const jfRaceSvg = document.getElementById('svg-jellyfin-race');
  const jfQueueSvg = document.getElementById('svg-jellyfin-queue');
  const jfExplainTag = document.getElementById('jf-explain-tag');
  const jfExplainText = document.getElementById('jf-explain-text');

  jfModeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const mode = btn.getAttribute('data-jf-mode');
      jfModeBtns.forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      setHidden(jfRaceSvg, mode !== 'race');
      setHidden(jfQueueSvg, mode !== 'queue');
      if (jfExplainTag && jfExplainText) {
        if (mode === 'race') {
          jfExplainTag.textContent = 'MEDIASTREAMAND-BACKEND.TLA · 协程挂起竞态';
          jfExplainText.textContent = '当条目 A 在 Dispatchers.IO 挂起解析流时，用户切到 B 或点击停止：旧协程恢复后既未取消也未核对当前条目，失败时调 queue.next() 跳走 B（4 步反例），成功时拉起已停止的播放器播放 A（4/6 步反例）。改为 collectLatest + 透传 CancellationException 根治。';
        } else {
          jfExplainTag.textContent = 'QUEUELIFECYCLE.TLA · 6 条不变式击穿映射';
          jfExplainText.textContent = '在 17 个状态变量的 QueueLifecycle 模型中，TLC 用 2–4 步最短反例依次击穿 NoCrash、EntryIndexConsistent、NoShuffleOutOfBounds、EstimatedSizeAccurate 与 NoStaleStreamEnd，对应 JF-01 ~ JF-08 全部 8 个队列与洗牌缺陷。';
        }
      }
    });
  });

  // 5. Next Player SVG card click -> scroll & pulse highlight dossier
  document.querySelectorAll('[data-jump-case]').forEach(function (el) {
    el.addEventListener('click', function () {
      const id = el.getAttribute('data-jump-case');
      const card = document.getElementById(id);
      if (!card) return;
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.remove('highlight-pulse');
      void card.offsetWidth;
      card.classList.add('highlight-pulse');
      setTimeout(function () {
        card.classList.remove('highlight-pulse');
      }, 1800);
    });
  });

  // 6. Filterable master ledger
  const ledgerBody = document.getElementById('ledger-tbody');
  const ledgerCount = document.getElementById('ledger-count');
  const filterBtns = document.querySelectorAll('[data-ledger-filter]');

  function renderLedger(filter) {
    if (!ledgerBody) return;
    const rows = DATA.ledger.filter(function (row) {
      if (filter === 'all') return true;
      return row.repo === filter;
    });
    if (ledgerCount) {
      ledgerCount.textContent = '当前显示 ' + rows.length + ' / ' + DATA.ledger.length + ' 条记录';
    }
    ledgerBody.innerHTML = rows.map(function (r) {
      return (
        '<tr>' +
          '<td class="td-id">' + esc(r.id) + '</td>' +
          '<td><span class="pill pill-muted">' + esc(r.repoLabel) + '</span></td>' +
          '<td><span class="td-title">' + esc(r.title) + '</span><span class="td-sub">' + esc(r.file) + '</span></td>' +
          '<td>' + esc(r.method) + '</td>' +
          '<td><a href="' + esc(r.link) + '" target="_blank" rel="noopener noreferrer"><span class="pill pill-' + esc(r.tone) + '">' + esc(r.status) + ' ↗</span></a></td>' +
        '</tr>'
      );
    }).join('');
  }

  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const f = btn.getAttribute('data-ledger-filter');
      filterBtns.forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      renderLedger(f);
    });
  });

  // 7. Interactive Android 15 RED -> GREEN Emulator Proof switcher & copy command
  const emuTabsSlot = document.getElementById('emu-tabs-slot');
  const emuStageSlot = document.getElementById('emu-stage-slot');

  function renderEmulatorProof(proofId) {
    if (!emuStageSlot || !DATA.emulatorProofs || !DATA.emulatorProofs.length) return;
    const item = DATA.emulatorProofs.find(function (p) { return p.id === proofId; }) || DATA.emulatorProofs[0];

    if (emuTabsSlot) {
      emuTabsSlot.querySelectorAll('[data-emu-id]').forEach(function (btn) {
        const active = btn.getAttribute('data-emu-id') === item.id;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }

    const extraCardHtml = item.green.extraImg
      ? (
        '<article class="emu-card emu-card-green">' +
          '<div class="emu-card-badge">GREEN · 硬件解码实播验证</div>' +
          '<div class="emu-shot-wrap"><img src="' + esc(item.green.extraImg) + '" alt="' + esc(item.green.extraCaption || item.title) + '" loading="lazy" /></div>' +
          '<div class="emu-card-foot">' +
            '<p>' + esc(item.green.extraCaption || '') + '</p>' +
            '<span class="emu-metric">HW Decoder · HTTP 207 / 200 / 206</span>' +
          '</div>' +
        '</article>'
      )
      : '';

    emuStageSlot.innerHTML =
      '<div class="emu-stage-head">' +
        '<div>' +
          '<div class="emu-stage-repo">' + esc(item.repo) + '</div>' +
          '<h3>' + esc(item.title) + '</h3>' +
          '<div class="emu-stage-sub">' + esc(item.subtitle) + '</div>' +
        '</div>' +
        '<div class="emu-stage-links">' +
          '<a class="mini-link" href="' + esc(item.specUrl) + '" target="_blank" rel="noopener noreferrer">Repro Spec YAML ↗</a>' +
          '<a class="mini-link" href="' + esc(item.redVerdictUrl) + '" target="_blank" rel="noopener noreferrer">RED verdict.json ↗</a>' +
          '<a class="mini-link" href="' + esc(item.greenVerdictUrl) + '" target="_blank" rel="noopener noreferrer">GREEN verdict.json ↗</a>' +
        '</div>' +
      '</div>' +
      '<div class="emu-grid layout-' + esc(item.layout) + '">' +
        '<article class="emu-card emu-card-red">' +
          '<div class="emu-card-badge">' + esc(item.red.badge) + '</div>' +
          '<div class="emu-shot-wrap"><img src="' + esc(item.red.img) + '" alt="' + esc(item.red.badge) + '" loading="lazy" /></div>' +
          '<div class="emu-card-foot">' +
            '<p>' + esc(item.red.caption) + '</p>' +
            '<span class="emu-metric">' + esc(item.red.metric) + '</span>' +
          '</div>' +
        '</article>' +
        '<article class="emu-card emu-card-green">' +
          '<div class="emu-card-badge">' + esc(item.green.badge) + '</div>' +
          '<div class="emu-shot-wrap"><img src="' + esc(item.green.img) + '" alt="' + esc(item.green.badge) + '" loading="lazy" /></div>' +
          '<div class="emu-card-foot">' +
            '<p>' + esc(item.green.caption) + '</p>' +
            '<span class="emu-metric">' + esc(item.green.metric) + '</span>' +
          '</div>' +
        '</article>' +
        extraCardHtml +
      '</div>' +
      '<div class="emu-telemetry">' +
        '<div class="emu-telemetry-label">' + esc(item.probeLabel) + '</div>' +
        '<pre>' + esc(item.probeSnippet) + '</pre>' +
      '</div>';
  }

  if (emuTabsSlot && DATA.emulatorProofs) {
    emuTabsSlot.innerHTML = DATA.emulatorProofs.map(function (p, idx) {
      return '<button type="button" class="emu-tab' + (idx === 0 ? ' active' : '') + '" role="tab" aria-selected="' + (idx === 0 ? 'true' : 'false') + '" data-emu-id="' + esc(p.id) + '">' + esc(p.tabLabel) + '</button>';
    }).join('');

    emuTabsSlot.querySelectorAll('[data-emu-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        renderEmulatorProof(btn.getAttribute('data-emu-id'));
      });
    });
  }

  const copyBtn = document.getElementById('copy-skills-cmd');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      const cmd = copyBtn.getAttribute('data-copy-text') || 'npx skills add mobile-dev-harness/pstack_mobile_verify';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(cmd).then(function () {
          copyBtn.textContent = 'Copied ✓';
          copyBtn.classList.add('copied');
          setTimeout(function () {
            copyBtn.textContent = 'Copy';
            copyBtn.classList.remove('copied');
          }, 1800);
        });
      }
    });
  }

  // Initialize defaults (supports ?repo=antennapod|jellyfin|nextplayer&ap=fixed&jf=queue&emu=np-06)
  const params = new URLSearchParams(window.location.search);
  const initRepo = params.get('repo');
  selectPipelineStage('discover');
  selectRepo(DATA.repos[initRepo] ? initRepo : 'antennapod');
  if (params.get('ap') === 'fixed') {
    const btn = document.querySelector('[data-ap-mode="fixed"]');
    if (btn) btn.click();
  }
  if (params.get('jf') === 'queue') {
    const btn = document.querySelector('[data-jf-mode="queue"]');
    if (btn) btn.click();
  }
  renderEmulatorProof(params.get('emu') || 'np-01');
  renderLedger('all');
})();
