(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const THEMES = {
    paper: {
      ink: '#1e293b',
      sub: '#475569',
      faint: '#64748b',
      arrow: '#334155',
      pillBg: '#ffffff',
      blue:   { base: '#eff6ff', hachure: '#bfdbfe', stroke: '#1d4ed8', text: '#1e3a8a', badge: '#dbeafe' },
      green:  { base: '#f0fdf4', hachure: '#bbf7d0', stroke: '#15803d', text: '#14532d', badge: '#dcfce7' },
      red:    { base: '#fef2f2', hachure: '#fecaca', stroke: '#dc2626', text: '#991b1b', badge: '#fee2e2' },
      amber:  { base: '#fffbeb', hachure: '#fde68a', stroke: '#b45309', text: '#78350f', badge: '#fef3c7' },
      violet: { base: '#f5f3ff', hachure: '#ddd6fe', stroke: '#6d28d9', text: '#4c1d95', badge: '#ede9fe' },
      slate:  { base: '#f8fafc', hachure: '#e2e8f0', stroke: '#334155', text: '#0f172a', badge: '#f1f5f9' }
    },
    dark: {
      ink: '#f1f5f9',
      sub: '#cbd5e1',
      faint: '#94a3b8',
      arrow: '#93c5fd',
      pillBg: '#122135',
      blue:   { base: '#162b4a', hachure: '#264a7e', stroke: '#60a5fa', text: '#dbeafe', badge: '#1b355c' },
      green:  { base: '#112e2e', hachure: '#1e544d', stroke: '#34d399', text: '#d1fae5', badge: '#143c38' },
      red:    { base: '#341822', hachure: '#632737', stroke: '#f87171', text: '#fee2e2', badge: '#471e2b' },
      amber:  { base: '#312514', hachure: '#5e451e', stroke: '#fbbf24', text: '#fef3c7', badge: '#423117' },
      violet: { base: '#251d42', hachure: '#46347a', stroke: '#a78bfa', text: '#ede9fe', badge: '#322659' },
      slate:  { base: '#182940', hachure: '#2b4363', stroke: '#94a3b8', text: '#f1f5f9', badge: '#1e324d' }
    }
  };

  const HAND_FONT = '"Virgil", "Comic Neue", "Segoe Print", "Bradley Hand", "Kaiti SC", "STKaiti", "KaiTi", "PingFang SC", cursive, sans-serif';
  const BODY_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif';
  const MONO_FONT = '"SFMono-Regular", ui-monospace, Menlo, Consolas, monospace';

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, String(attrs[k]));
      });
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function roundedRectPath(x, y, w, h, r) {
    const rr = Math.min(r || 12, w / 2, h / 2);
    return (
      'M ' + (x + rr) + ' ' + y +
      ' L ' + (x + w - rr) + ' ' + y +
      ' Q ' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + rr) +
      ' L ' + (x + w) + ' ' + (y + h - rr) +
      ' Q ' + (x + w) + ' ' + (y + h) + ' ' + (x + w - rr) + ' ' + (y + h) +
      ' L ' + (x + rr) + ' ' + (y + h) +
      ' Q ' + x + ' ' + (y + h) + ' ' + x + ' ' + (y + h - rr) +
      ' L ' + x + ' ' + (y + rr) +
      ' Q ' + x + ' ' + y + ' ' + (x + rr) + ' ' + y + ' Z'
    );
  }

  function text(parent, x, y, content, opts) {
    const o = opts || {};
    const t = el('text', {
      x: x,
      y: y,
      fill: o.fill || '#1e293b',
      'font-family': o.font || BODY_FONT,
      'font-size': o.size || 13,
      'font-weight': o.weight || 600,
      'text-anchor': o.anchor || 'start',
      'letter-spacing': o.tracking || '0'
    }, parent);
    t.textContent = content;
    return t;
  }

  // Draw an authentic Excalidraw hand-drawn rounded card (base fill + airy hachure + rough double outline)
  function sketchBox(rc, parent, x, y, w, h, pal, opts) {
    const o = opts || {};
    const r = o.radius != null ? o.radius : 14;
    const g = el('g', o.groupAttrs || {}, parent);
    const d = roundedRectPath(x, y, w, h, r);

    // 1. Clean soft background base so text stays razor legible
    el('path', {
      d: d,
      fill: pal.base,
      'fill-opacity': o.baseOpacity != null ? o.baseOpacity : 0.94,
      stroke: 'none'
    }, g);

    // 2. Signature Excalidraw rough.js hachure + hand-sketched outline
    const roughNode = rc.path(d, {
      stroke: pal.stroke,
      strokeWidth: o.strokeWidth || 1.85,
      roughness: o.roughness != null ? o.roughness : 1.25,
      bowing: o.bowing != null ? o.bowing : 1.15,
      fill: pal.hachure,
      fillStyle: o.fillStyle || 'hachure',
      hachureAngle: o.hachureAngle != null ? o.hachureAngle : -41,
      hachureGap: o.hachureGap != null ? o.hachureGap : 9,
      fillWeight: o.fillWeight != null ? o.fillWeight : 0.75,
      strokeLineDash: o.dash || undefined,
      seed: o.seed || 42
    });
    g.appendChild(roughNode);
    return g;
  }

  // Draw a small hand-drawn pill tag
  function sketchPill(rc, parent, x, y, w, h, label, pal, seed) {
    const d = roundedRectPath(x, y, w, h, 6);
    el('path', { d: d, fill: pal.badge, stroke: 'none' }, parent);
    parent.appendChild(rc.path(d, {
      stroke: pal.stroke,
      strokeWidth: 1.25,
      roughness: 0.9,
      bowing: 0.8,
      seed: seed || 17
    }));
    text(parent, x + w / 2, y + h / 2 + 4, label, {
      anchor: 'middle',
      fill: pal.text,
      font: MONO_FONT,
      size: 10,
      weight: 700
    });
  }

  // Draw an Excalidraw hand-drawn arrow along polyline points with organic V-head
  function sketchArrow(rc, parent, pts, color, opts) {
    const o = opts || {};
    const g = el('g', {}, parent);
    const seed = o.seed || 99;
    const strokeOpts = {
      stroke: color,
      strokeWidth: o.strokeWidth || 1.8,
      roughness: o.roughness != null ? o.roughness : 1.15,
      bowing: o.bowing != null ? o.bowing : 1.0,
      strokeLineDash: o.dash || undefined,
      seed: seed
    };

    if (o.curved && pts.length >= 3) {
      g.appendChild(rc.curve(pts, strokeOpts));
    } else {
      let d = 'M ' + pts[0][0] + ' ' + pts[0][1];
      for (let i = 1; i < pts.length; i++) {
        d += ' L ' + pts[i][0] + ' ' + pts[i][1];
      }
      g.appendChild(rc.path(d, strokeOpts));
    }

    // Sketched V arrowhead on final segment
    const p1 = pts[pts.length - 2];
    const p2 = pts[pts.length - 1];
    const angle = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
    const headLen = o.headLen || 10.5;
    const spread = 0.44;
    const ax1 = p2[0] - headLen * Math.cos(angle - spread);
    const ay1 = p2[1] - headLen * Math.sin(angle - spread);
    const ax2 = p2[0] - headLen * Math.cos(angle + spread);
    const ay2 = p2[1] - headLen * Math.sin(angle + spread);

    g.appendChild(rc.line(p2[0], p2[1], ax1, ay1, {
      stroke: color, strokeWidth: o.strokeWidth || 1.8, roughness: 0.85, seed: seed + 1
    }));
    g.appendChild(rc.line(p2[0], p2[1], ax2, ay2, {
      stroke: color, strokeWidth: o.strokeWidth || 1.8, roughness: 0.85, seed: seed + 2
    }));
    return g;
  }

  function labelPill(rc, parent, cx, cy, w, h, label, pal, theme, seed) {
    const x = cx - w / 2;
    const y = cy - h / 2;
    const d = roundedRectPath(x, y, w, h, 5);
    el('path', { d: d, fill: theme.pillBg, stroke: 'none' }, parent);
    parent.appendChild(rc.path(d, {
      stroke: pal.stroke,
      strokeWidth: 1.15,
      roughness: 0.85,
      seed: seed || 31
    }));
    text(parent, cx, cy + 3.5, label, {
      anchor: 'middle',
      fill: pal.text,
      font: MONO_FONT,
      size: 9.8,
      weight: 700
    });
  }

  // =========================================================================
  // 1. HERO SKETCH: PSTACK VERIFICATION ENGINE
  // =========================================================================
  function renderHero(svg, themeName) {
    svg.innerHTML = '';
    const T = THEMES[themeName];
    const rc = window.rough.svg(svg);

    // Hand-drawn subtle orbital sketch ellipse
    svg.appendChild(rc.ellipse(270, 210, 444, 248, {
      stroke: T.blue.stroke,
      strokeWidth: 1,
      roughness: 1.8,
      strokeLineDash: [6, 7],
      seed: 101
    }));

    // Hand-drawn curved connectors from 4 stages into core
    sketchArrow(rc, svg, [[116, 94], [134, 126], [164, 140]], T.blue.stroke, { curved: true, seed: 102 });
    sketchArrow(rc, svg, [[424, 94], [406, 126], [376, 140]], T.red.stroke, { curved: true, seed: 103 });
    sketchArrow(rc, svg, [[116, 326], [134, 294], [164, 280]], T.amber.stroke, { curved: true, seed: 104 });
    sketchArrow(rc, svg, [[424, 326], [406, 294], [376, 280]], T.green.stroke, { curved: true, seed: 105 });

    // 4 Corner Cards
    const c1 = sketchBox(rc, svg, 20, 22, 198, 70, T.blue, { seed: 111, hachureGap: 10 });
    text(c1, 36, 46, '01 · DISCOVER', { fill: T.blue.stroke, font: MONO_FONT, size: 10.5, weight: 700 });
    text(c1, 36, 71, 'TLA+ 反例 + 字节码审计', { fill: T.ink, font: HAND_FONT, size: 14.5, weight: 700 });

    const c2 = sketchBox(rc, svg, 322, 22, 198, 70, T.red, { seed: 112, hachureGap: 10 });
    text(c2, 338, 46, '02 · REPRODUCE', { fill: T.red.stroke, font: MONO_FONT, size: 10.5, weight: 700 });
    text(c2, 338, 71, '未改动源码 19/19 复现', { fill: T.ink, font: HAND_FONT, size: 14.5, weight: 700 });

    const c3 = sketchBox(rc, svg, 20, 328, 198, 70, T.amber, { seed: 113, hachureGap: 10 });
    text(c3, 36, 352, '03 · MINIMAL FIX', { fill: T.amber.stroke, font: MONO_FONT, size: 10.5, weight: 700 });
    text(c3, 36, 377, '11 个单职责独立分支', { fill: T.ink, font: HAND_FONT, size: 14.5, weight: 700 });

    const c4 = sketchBox(rc, svg, 322, 328, 198, 70, T.green, { seed: 114, hachureGap: 10 });
    text(c4, 338, 352, '04 · VERIFY', { fill: T.green.stroke, font: MONO_FONT, size: 10.5, weight: 700 });
    text(c4, 338, 377, '模型收敛 + 单测 + CI', { fill: T.ink, font: HAND_FONT, size: 14.5, weight: 700 });

    // Center Evidence Core Slate
    const core = sketchBox(rc, svg, 128, 126, 284, 168, T.slate, {
      seed: 120,
      strokeWidth: 2.2,
      hachureGap: 13,
      fillWeight: 0.55
    });
    text(core, 270, 154, 'VERIFIED EVIDENCE CORE', { anchor: 'middle', fill: T.blue.stroke, font: MONO_FONT, size: 10.5, weight: 700, tracking: '0.1em' });

    // Hand-drawn highlighter oval around "19 实锤"
    core.appendChild(rc.ellipse(270, 190, 168, 52, {
      stroke: T.amber.stroke,
      strokeWidth: 1.5,
      roughness: 1.8,
      seed: 125
    }));
    text(core, 270, 201, '19 实锤', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 34, weight: 700 });
    text(core, 270, 232, '+ 2 待验线索 · 3 个目标仓库', { anchor: 'middle', fill: T.sub, font: MONO_FONT, size: 11, weight: 600 });

    sketchPill(rc, core, 146, 248, 76, 28, 'AP · 3', T.green, 131);
    sketchPill(rc, core, 232, 248, 76, 28, 'JF · 10+1', T.blue, 132);
    sketchPill(rc, core, 318, 248, 76, 28, 'NP · 6+1', T.amber, 133);
  }

  // =========================================================================
  // 2. PIPELINE SKETCH: FOUR-STAGE EVIDENCE CLOSED LOOP
  // =========================================================================
  function renderPipeline(svg, themeName, activeStage) {
    svg.innerHTML = '';
    const T = THEMES[themeName];
    const rc = window.rough.svg(svg);

    // Step 00 Preflight dashed notebook banner
    const pre = sketchBox(rc, svg, 24, 14, 1032, 44, T.amber, {
      seed: 201,
      dash: [7, 5],
      hachureGap: 14,
      strokeWidth: 1.5
    });
    text(pre, 44, 41, 'STEP 00 · PRE-FLIGHT GATE', { fill: T.amber.stroke, font: MONO_FONT, size: 11.5, weight: 700 });
    text(pre, 260, 41, '克隆后先核查 CONTRIBUTING.md · AGENTS.md · 组织 AI/LLM 政策与目标分支基线', { fill: T.ink, font: HAND_FONT, size: 14, weight: 600 });

    // Arrows between 4 stages
    sketchArrow(rc, svg, [[258, 142], [286, 142]], T.arrow, { seed: 211 });
    sketchArrow(rc, svg, [[524, 142], [552, 142]], T.arrow, { seed: 212 });
    sketchArrow(rc, svg, [[790, 142], [818, 142]], T.arrow, { seed: 213 });

    const stages = [
      { key: 'discover', x: 24, w: 232, pal: T.blue, tag: '01 / DISCOVER', title: '形式化 + 白盒发现', l1: 'TLA+ / TLC 2–7 步最短反例', l2: 'Compose · smbj · RFC3986', seed: 221 },
      { key: 'reproduce', x: 290, w: 232, pal: T.red, tag: '02 / REPRODUCE', title: '未改动源码先跑挂', l1: '反例 1:1 翻译为失败单测', l2: 'Robolectric · Kotest · HttpServer', seed: 222 },
      { key: 'fix', x: 556, w: 232, pal: T.amber, tag: '03 / MINIMAL FIX', title: '单职责最小根因修复', l1: '按根因域拆分为 11 分支', l2: '零无关重构 · 伴随回归单测', seed: 223 },
      { key: 'verify', x: 822, w: 234, pal: T.green, tag: '04 / VERIFY', title: '模型收敛 + 门禁全绿', l1: '修复模型 exit 0 + 静态检查', l2: 'Checkstyle · Detekt · ktlint · CI', seed: 224 }
    ];

    stages.forEach(function (st) {
      const isActive = !activeStage || activeStage === st.key;
      const g = sketchBox(rc, svg, st.x, 82, st.w, 120, st.pal, {
        seed: st.seed,
        strokeWidth: isActive ? 2.3 : 1.5,
        hachureGap: isActive ? 8 : 13,
        groupAttrs: {
          class: 'svg-clickable',
          'data-pipe-node': st.key,
          opacity: isActive ? '1' : '0.48'
        }
      });
      text(g, st.x + 18, 108, st.tag, { fill: st.pal.stroke, font: MONO_FONT, size: 11, weight: 700 });
      text(g, st.x + 18, 138, st.title, { fill: T.ink, font: HAND_FONT, size: 17, weight: 700 });
      text(g, st.x + 18, 164, st.l1, { fill: T.sub, font: BODY_FONT, size: 12.2, weight: 500 });
      text(g, st.x + 18, 186, st.l2, { fill: T.faint, font: MONO_FONT, size: 10, weight: 600 });
    });

    // Bottom Quarantine Branch
    sketchArrow(rc, svg, [[406, 204], [406, 246], [438, 246]], T.amber.stroke, { dash: [5, 4], seed: 230 });
    const iso = sketchBox(rc, svg, 444, 224, 612, 44, T.slate, {
      seed: 231,
      dash: [6, 4],
      hachureGap: 14,
      strokeWidth: 1.4
    });
    text(iso, 462, 251, 'ISOLATION RULE', { fill: T.amber.stroke, font: MONO_FONT, size: 11, weight: 700 });
    text(iso, 582, 251, '尚未跑真代码实测的 2 条线索（LEAD-01 / LEAD-02）严格隔离，不提 PR', { fill: T.ink, font: HAND_FONT, size: 13, weight: 600 });
  }

  // =========================================================================
  // 3A. ANTENNAPOD BUGGY STATE MACHINE (EXCALIDRAW STYLE)
  // =========================================================================
  function renderAntennaPodBuggy(svg, themeName) {
    svg.innerHTML = '';
    const T = THEMES[themeName];
    const rc = window.rough.svg(svg);

    // Legend
    sketchPill(rc, svg, 24, 12, 92, 24, 'Idle 初始态', T.blue, 301);
    sketchPill(rc, svg, 128, 12, 96, 24, '正常激活态', T.green, 302);
    sketchPill(rc, svg, 236, 12, 198, 24, 'TLC 违规态（4 不变式击穿）', T.red, 303);

    // Normal Edges
    sketchArrow(rc, svg, [[180, 218], [212, 218], [212, 94], [244, 94]], T.blue.stroke, { seed: 311 });
    sketchArrow(rc, svg, [[180, 244], [212, 244], [212, 348], [244, 348]], T.blue.stroke, { seed: 312 });
    labelPill(rc, svg, 206, 76, 70, 20, 'start 1-ep', T.blue, T, 313);
    labelPill(rc, svg, 206, 368, 70, 20, 'start 30m', T.blue, T, 314);

    sketchArrow(rc, svg, [[355, 128], [355, 178]], T.green.stroke, { seed: 315 });
    text(svg, 366, 157, 'enter <10s', { fill: T.sub, font: MONO_FONT, size: 10.5, weight: 600 });

    sketchArrow(rc, svg, [[466, 348], [508, 348]], T.green.stroke, { seed: 316 });
    text(svg, 487, 338, '<10s', { anchor: 'middle', fill: T.sub, font: MONO_FONT, size: 10.5, weight: 600 });

    // Counterexample Red Edges
    sketchArrow(rc, svg, [[466, 82], [516, 82], [516, 72], [568, 72]], T.red.stroke, { strokeWidth: 2.2, seed: 321 });
    labelPill(rc, svg, 516, 56, 86, 20, 'seekTo(end)', T.red, T, 322);

    sketchArrow(rc, svg, [[466, 108], [516, 108], [516, 164], [568, 164]], T.red.stroke, { strokeWidth: 2.2, seed: 323 });
    labelPill(rc, svg, 516, 138, 92, 20, 'ends naturally', T.red, T, 324);

    sketchArrow(rc, svg, [[466, 214], [516, 214], [516, 246], [568, 246]], T.red.stroke, { strokeWidth: 1.9, dash: [6, 4], seed: 325 });
    labelPill(rc, svg, 516, 229, 86, 20, 'reset/extend', T.red, T, 326);

    sketchArrow(rc, svg, [[728, 348], [778, 348]], T.red.stroke, { strokeWidth: 2.2, seed: 327 });
    labelPill(rc, svg, 752, 328, 46, 20, 'reset', T.red, T, 328);

    // State Nodes
    const idle = sketchBox(rc, svg, 24, 196, 156, 70, T.blue, { seed: 331 });
    text(idle, 102, 226, 'Idle', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 17, weight: 700 });
    text(idle, 102, 248, 'sleepTimer = null', { anchor: 'middle', fill: T.blue.text, font: MONO_FONT, size: 10.2, weight: 600 });

    const ep1 = sketchBox(rc, svg, 246, 60, 220, 68, T.green, { seed: 332 });
    text(ep1, 356, 89, 'EpisodeTimer (>10s)', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 15, weight: 700 });
    text(ep1, 356, 112, 'busReg=T · shake=F', { anchor: 'middle', fill: T.green.text, font: MONO_FONT, size: 10.5, weight: 600 });

    const ep2 = sketchBox(rc, svg, 246, 180, 220, 68, T.green, { seed: 333 });
    text(ep2, 356, 209, 'EpisodeTimer (<10s)', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 15, weight: 700 });
    text(ep2, 356, 232, 'busReg=T · Shake ON', { anchor: 'middle', fill: T.green.text, font: MONO_FONT, size: 10.5, weight: 600 });

    const cl1 = sketchBox(rc, svg, 246, 314, 220, 68, T.green, { seed: 334 });
    text(cl1, 356, 343, 'ClockTimer (>10s)', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 15, weight: 700 });
    text(cl1, 356, 366, 'busReg=T · shake=F', { anchor: 'middle', fill: T.green.text, font: MONO_FONT, size: 10.5, weight: 600 });

    const cl2 = sketchBox(rc, svg, 510, 314, 218, 68, T.green, { seed: 335 });
    text(cl2, 619, 343, 'ClockTimer (<10s)', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 15, weight: 700 });
    text(cl2, 619, 366, 'busReg=T · Shake ON', { anchor: 'middle', fill: T.green.text, font: MONO_FONT, size: 10.5, weight: 600 });

    // 4 Red Violation Boxes (cross-hatch feel!)
    const b1 = sketchBox(rc, svg, 570, 30, 446, 80, T.red, { seed: 341, strokeWidth: 2.3, fillStyle: 'cross-hatch', hachureGap: 11, fillWeight: 0.6 });
    text(b1, 588, 56, 'BUG AP-01 · 2-STEP COUNTEREXAMPLE · NoZombieTimer', { fill: T.red.stroke, font: MONO_FONT, size: 10.2, weight: 700 });
    text(b1, 588, 80, 'ZOMBIE：service=null，EventBus + Shake 全泄漏', { fill: T.ink, font: HAND_FONT, size: 15, weight: 700 });
    text(b1, 588, 100, '关闭按钮失效，后续剧集最后 10s 幽灵降音/暂停（命中 #8712）', { fill: T.sub, font: BODY_FONT, size: 11.5, weight: 500 });

    const b2 = sketchBox(rc, svg, 570, 126, 446, 74, T.red, { seed: 342, strokeWidth: 2.3, fillStyle: 'cross-hatch', hachureGap: 11, fillWeight: 0.6 });
    text(b2, 588, 151, 'BUG AP-02 · 2-STEP · AutoEnableNotBlocked', { fill: T.red.stroke, font: MONO_FONT, size: 10.2, weight: 700 });
    text(b2, 588, 175, 'DANGLING：自然播完残留死引用，阻断自动定时', { fill: T.ink, font: HAND_FONT, size: 15, weight: 700 });
    text(b2, 588, 193, 'Media3PlaybackService:441 (sleepTimer == null) 恒为 false', { fill: T.sub, font: MONO_FONT, size: 10.5, weight: 500 });

    const b3 = sketchBox(rc, svg, 570, 216, 446, 60, T.red, { seed: 343, strokeWidth: 1.7, dash: [6, 4], hachureGap: 11 });
    text(b3, 588, 240, 'VIOLATION · EpisodeTimer >10s (LEAKED ShakeListener)', { fill: T.red.stroke, font: MONO_FONT, size: 10.2, weight: 700 });
    text(b3, 588, 263, '继承 notifyAboutExpiry() 且重置/延长后未注销加速度计', { fill: T.sub, font: BODY_FONT, size: 12, weight: 500 });

    const b4 = sketchBox(rc, svg, 780, 310, 236, 76, T.red, { seed: 344, strokeWidth: 2.3, fillStyle: 'cross-hatch', hachureGap: 11, fillWeight: 0.6 });
    text(b4, 796, 335, 'BUG AP-03 · 3-STEP', { fill: T.red.stroke, font: MONO_FONT, size: 10.2, weight: 700 });
    text(b4, 796, 358, 'Clock >10s LEAKED', { fill: T.ink, font: HAND_FONT, size: 15, weight: 700 });
    text(b4, 796, 377, '加速度计持续耗电误触', { fill: T.sub, font: BODY_FONT, size: 11.5, weight: 500 });
  }

  // =========================================================================
  // 3B. ANTENNAPOD FIXED STATE MACHINE (EXCALIDRAW STYLE)
  // =========================================================================
  function renderAntennaPodFixed(svg, themeName) {
    svg.innerHTML = '';
    const T = THEMES[themeName];
    const rc = window.rough.svg(svg);

    // Center TLC Verified Banner
    const ok = sketchBox(rc, svg, 290, 140, 704, 46, T.green, { seed: 360, strokeWidth: 2.0, hachureGap: 12 });
    text(ok, 642, 168, '✓ TLC VERIFIED · 5 CLEAN STATES · 20 STEPS · 6/6 INVARIANTS PASS (EXIT 0)', {
      anchor: 'middle', fill: T.green.text, font: MONO_FONT, size: 11.8, weight: 700
    });

    // Arrows
    sketchArrow(rc, svg, [[214, 146], [250, 146], [250, 74], [288, 74]], T.green.stroke, { seed: 361 });
    sketchArrow(rc, svg, [[214, 178], [250, 178], [250, 248], [288, 248]], T.green.stroke, { seed: 362 });
    labelPill(rc, svg, 246, 56, 68, 20, 'start 1-ep', T.green, T, 363);
    labelPill(rc, svg, 246, 268, 68, 20, 'start clock', T.green, T, 364);

    // Episode >10s <-> <10s
    sketchArrow(rc, svg, [[562, 62], [698, 62]], T.green.stroke, { seed: 365 });
    text(svg, 630, 52, 'enter last 10s', { anchor: 'middle', fill: T.sub, font: MONO_FONT, size: 10.2, weight: 600 });
    sketchArrow(rc, svg, [[700, 90], [564, 90]], T.green.stroke, { seed: 366 });
    text(svg, 630, 108, 'reset (Shake off)', { anchor: 'middle', fill: T.green.stroke, font: MONO_FONT, size: 10, weight: 700 });

    // Clock >10s <-> <10s
    sketchArrow(rc, svg, [[562, 236], [698, 236]], T.green.stroke, { seed: 367 });
    text(svg, 630, 226, 'enter last 10s', { anchor: 'middle', fill: T.sub, font: MONO_FONT, size: 10.2, weight: 600 });
    sketchArrow(rc, svg, [[700, 264], [564, 264]], T.green.stroke, { seed: 368 });
    text(svg, 630, 282, 'reset (Shake off)', { anchor: 'middle', fill: T.green.stroke, font: MONO_FONT, size: 10, weight: 700 });

    // Return to Idle dashed loops
    sketchArrow(rc, svg, [[848, 38], [848, 18], [122, 18], [122, 120]], T.blue.stroke, { dash: [6, 4], seed: 369 });
    text(svg, 486, 13, 'episode finishes naturally / user disables → stop() + sleepTimer = null', {
      anchor: 'middle', fill: T.blue.text, font: MONO_FONT, size: 10, weight: 600
    });

    sketchArrow(rc, svg, [[848, 284], [848, 304], [122, 304], [122, 204]], T.blue.stroke, { dash: [6, 4], seed: 370 });
    text(svg, 486, 319, 'clock expires / user disables → stop() + sleepTimer = null', {
      anchor: 'middle', fill: T.blue.text, font: MONO_FONT, size: 10, weight: 600
    });

    // 5 Clean Nodes
    const n0 = sketchBox(rc, svg, 30, 122, 184, 78, T.blue, { seed: 371 });
    text(n0, 122, 155, 'Idle (Clean)', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 17, weight: 700 });
    text(n0, 122, 179, 'ref=null · bus=F · shake=F', { anchor: 'middle', fill: T.blue.text, font: MONO_FONT, size: 10, weight: 600 });

    const n1 = sketchBox(rc, svg, 290, 40, 270, 70, T.green, { seed: 372 });
    text(n1, 425, 70, 'EpisodeTimer (>10s)', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 15.5, weight: 700 });
    text(n1, 425, 93, 'seekTo(end) 安全忽略 · shake=F', { anchor: 'middle', fill: T.green.text, font: BODY_FONT, size: 11.2, weight: 500 });

    const n2 = sketchBox(rc, svg, 702, 40, 292, 70, T.green, { seed: 373 });
    text(n2, 848, 70, 'EpisodeTimer (<10s · Shake)', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 15.5, weight: 700 });
    text(n2, 848, 93, '到期必调 stop() 并置 null', { anchor: 'middle', fill: T.green.text, font: BODY_FONT, size: 11.2, weight: 500 });

    const n3 = sketchBox(rc, svg, 290, 212, 270, 70, T.green, { seed: 374 });
    text(n3, 425, 242, 'ClockTimer (>10s)', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 15.5, weight: 700 });
    text(n3, 425, 265, '重置/延长后 shake=F', { anchor: 'middle', fill: T.green.text, font: BODY_FONT, size: 11.2, weight: 500 });

    const n4 = sketchBox(rc, svg, 702, 212, 292, 70, T.green, { seed: 375 });
    text(n4, 848, 242, 'ClockTimer (<10s · Shake)', { anchor: 'middle', fill: T.ink, font: HAND_FONT, size: 15.5, weight: 700 });
    text(n4, 848, 265, '按需重建 · 退出即注销', { anchor: 'middle', fill: T.green.text, font: BODY_FONT, size: 11.2, weight: 500 });
  }

  // =========================================================================
  // 4A. JELLYFIN RACE SEQUENCE (EXCALIDRAW STYLE)
  // =========================================================================
  function renderJellyfinRace(svg, themeName) {
    svg.innerHTML = '';
    const T = THEMES[themeName];
    const rc = window.rough.svg(svg);

    const actors = [
      { x: 40, w: 186, cx: 133, label: 'QueueService (Main)', pal: T.blue, seed: 401 },
      { x: 296, w: 194, cx: 393, label: 'MediaStreamService', pal: T.blue, seed: 402 },
      { x: 560, w: 190, cx: 655, label: 'Dispatchers.IO', pal: T.amber, seed: 403 },
      { x: 820, w: 180, cx: 910, label: 'PlayerBackend', pal: T.green, seed: 404 }
    ];

    // Dashed hand-drawn lifelines
    actors.forEach(function (a, i) {
      svg.appendChild(rc.line(a.cx, 64, a.cx, 336, {
        stroke: T.faint,
        strokeWidth: 1.2,
        roughness: 1.0,
        strokeLineDash: [6, 6],
        seed: 410 + i
      }));
      const box = sketchBox(rc, svg, a.x, 16, a.w, 46, a.pal, { seed: a.seed, hachureGap: 11 });
      text(box, a.cx, 44, a.label, { anchor: 'middle', fill: T.ink, font: MONO_FONT, size: 12, weight: 700 });
    });

    // Step 1
    sketchArrow(rc, svg, [[133, 98], [389, 98]], T.blue.stroke, { seed: 421 });
    text(svg, 261, 89, '1. entry = A (onEach)', { anchor: 'middle', fill: T.ink, font: MONO_FONT, size: 11, weight: 600 });
    sketchArrow(rc, svg, [[393, 98], [651, 98]], T.amber.stroke, { seed: 422 });
    text(svg, 522, 89, 'ensureMediaStream(A) 挂起', { anchor: 'middle', fill: T.amber.text, font: MONO_FONT, size: 11, weight: 600 });

    // Step 2: Concurrent Interruption Note
    const mid = sketchBox(rc, svg, 40, 122, 452, 38, T.amber, { seed: 423, hachureGap: 10 });
    text(mid, 266, 146, '2. 并发中断：用户切到条目 B（或调用 state.stop() 清空队列）', {
      anchor: 'middle', fill: T.amber.text, font: HAND_FONT, size: 14, weight: 700
    });

    // Step 3a: Race A (JF-09)
    const r1 = sketchBox(rc, svg, 40, 174, 960, 66, T.red, { seed: 424, fillStyle: 'cross-hatch', hachureGap: 13, fillWeight: 0.55 });
    sketchArrow(rc, r1, [[655, 204], [397, 204]], T.red.stroke, { strokeWidth: 2.1, seed: 425 });
    text(r1, 526, 195, '3a. 旧条目 A 解析失败 (null)', { anchor: 'middle', fill: T.red.text, font: MONO_FONT, size: 11, weight: 700 });
    sketchArrow(rc, r1, [[393, 218], [137, 218]], T.red.stroke, { strokeWidth: 2.1, seed: 426 });
    text(r1, 265, 210, '误调 queue.next()', { anchor: 'middle', fill: T.red.stroke, font: MONO_FONT, size: 11, weight: 700 });
    text(r1, 694, 204, 'JF-09 · 4 步反例（NoSkipValidItem）', { fill: T.ink, font: HAND_FONT, size: 14, weight: 700 });
    text(r1, 694, 226, '用户刚切到的有效条目 B 被直接跳过到 C', { fill: T.sub, font: BODY_FONT, size: 12, weight: 500 });

    // Step 3b: Race B (JF-10)
    const r2 = sketchBox(rc, svg, 40, 254, 960, 66, T.red, { seed: 427, fillStyle: 'cross-hatch', hachureGap: 13, fillWeight: 0.55 });
    sketchArrow(rc, r2, [[655, 282], [397, 282]], T.red.stroke, { strokeWidth: 2.1, seed: 428 });
    text(r2, 526, 273, '3b. 旧条目 A 晚到成功 / preload 返回', { anchor: 'middle', fill: T.red.text, font: MONO_FONT, size: 11, weight: 700 });
    sketchArrow(rc, r2, [[393, 298], [906, 298]], T.red.stroke, { strokeWidth: 2.1, seed: 429 });
    text(r2, 650, 314, '误调 backend.playItem(A) / prepareItem() — JF-10（4/6 步反例）', {
      anchor: 'middle', fill: T.red.stroke, font: MONO_FONT, size: 11, weight: 700
    });

    // Bottom Fix Box
    const fix = sketchBox(rc, svg, 40, 338, 960, 62, T.green, { seed: 430, strokeWidth: 2.0, hachureGap: 11 });
    text(fix, 60, 365, '✓ FIX (4859dc2)', { fill: T.green.stroke, font: MONO_FONT, size: 11.5, weight: 700 });
    text(fix, 192, 365, 'onEach → collectLatest 自动取消旧解析 + 切歌/停播取消 preloadJob', { fill: T.ink, font: HAND_FONT, size: 15, weight: 700 });
    text(fix, 192, 387, 'ensureMediaStream() 透传 CancellationException + 恢复后校验 manager.queue.entry.value === entry', { fill: T.green.text, font: MONO_FONT, size: 11, weight: 600 });
  }

  // =========================================================================
  // 4B. JELLYFIN QUEUELIFECYCLE BOARD (EXCALIDRAW STYLE)
  // =========================================================================
  function renderJellyfinQueue(svg, themeName) {
    svg.innerHTML = '';
    const T = THEMES[themeName];
    const rc = window.rough.svg(svg);

    const col1 = sketchBox(rc, svg, 24, 16, 484, 370, T.slate, { seed: 451, dash: [6, 4], hachureGap: 16 });
    text(col1, 44, 46, 'GROUP 1 · ORDERINDEXPROVIDER (PR #6073)', { fill: T.blue.stroke, font: MONO_FONT, size: 11.5, weight: 700 });

    const leftItems = [
      { tag: 'JF-01 · TLC 3 STEPS · NoShuffleOutOfBounds', desc: 'ShuffleOrderIndexProvider 闭区间 (0..size) 抽出越界下标 size', pal: T.red },
      { tag: 'JF-02 · CONTRACT AUDIT · Cache Skip', desc: 'i < nextIndices.lastIndex 跳过末项并静默丢弃已预取曲目', pal: T.amber },
      { tag: 'JF-03 · INVARIANT AUDIT · Duplicate Peek', desc: '未排除 currentIndex 且多条预取（15/100）产出重复下标', pal: T.amber },
      { tag: 'JF-04 · TLC 2 STEPS · NoCrash', desc: 'RandomOrderIndexProvider 缺 size <= 0 守卫直接抛 IAE 崩溃', pal: T.red }
    ];
    leftItems.forEach(function (it, i) {
      const y = 64 + i * 78;
      const card = sketchBox(rc, svg, 42, y, 448, 66, it.pal, { seed: 460 + i, hachureGap: 11 });
      text(card, 58, y + 23, it.tag, { fill: it.pal.stroke, font: MONO_FONT, size: 10.5, weight: 700 });
      text(card, 58, y + 48, it.desc, { fill: T.ink, font: HAND_FONT, size: 14, weight: 600 });
    });

    const col2 = sketchBox(rc, svg, 532, 16, 484, 370, T.slate, { seed: 452, dash: [6, 4], hachureGap: 16 });
    text(col2, 552, 46, 'GROUP 2 · QUEUESERVICE LIFECYCLE (PR #6074)', { fill: T.green.stroke, font: MONO_FONT, size: 11.5, weight: 700 });

    const rightItems = [
      { tag: 'JF-05 · TLC 4 STEPS · EstimatedSizeAccurate', desc: 'clear() 漏重置 removedEntries，新队列长度被扣减提前停播', pal: T.red },
      { tag: 'JF-06 · ZERO CALLSITE · Stale Shuffle Cache', desc: 'clear() 漏调 orderIndexProvider.reset()，切小队列大下标越界', pal: T.amber },
      { tag: 'JF-07 · TLC 2 STEPS · EntryIndexConsistent', desc: 'removeEntry() 删末项保留已删 _entry，且 _entryIndex 脱节', pal: T.red },
      { tag: 'JF-08 · TLC 4 STEPS · NoStaleStreamEnd', desc: '未校验过期 MediaStreamEnded 事件，延迟旧事件连跳新曲', pal: T.red }
    ];
    rightItems.forEach(function (it, i) {
      const y = 64 + i * 78;
      const card = sketchBox(rc, svg, 550, y, 448, 66, it.pal, { seed: 470 + i, hachureGap: 11 });
      text(card, 566, y + 23, it.tag, { fill: it.pal.stroke, font: MONO_FONT, size: 10.5, weight: 700 });
      text(card, 566, y + 48, it.desc, { fill: T.ink, font: HAND_FONT, size: 14, weight: 600 });
    });
  }

  // =========================================================================
  // 5. NEXT PLAYER 3-TIER ARCHITECTURE MAP (EXCALIDRAW STYLE!)
  // =========================================================================
  function renderNextPlayer(svg, themeName) {
    svg.innerHTML = '';
    const T = THEMES[themeName];
    const rc = window.rough.svg(svg);

    // Organic hand-drawn arrows: Root -> 3 Modules
    sketchArrow(rc, svg, [[216, 243], [244, 155], [274, 92]], T.arrow, { curved: true, seed: 501 });
    sketchArrow(rc, svg, [[216, 243], [274, 232]], T.arrow, { seed: 502 });
    sketchArrow(rc, svg, [[216, 243], [244, 325], [274, 378]], T.arrow, { curved: true, seed: 503 });

    // Organic hand-drawn arrows: Modules -> 6 Defects
    sketchArrow(rc, svg, [[506, 84], [538, 66], [566, 52]], T.blue.stroke, { curved: true, seed: 504 });
    sketchArrow(rc, svg, [[506, 102], [538, 120], [566, 128]], T.green.stroke, { curved: true, seed: 505 });
    sketchArrow(rc, svg, [[506, 232], [566, 232]], T.blue.stroke, { seed: 506 });
    sketchArrow(rc, svg, [[506, 362], [536, 326], [566, 312]], T.amber.stroke, { curved: true, seed: 507 });
    sketchArrow(rc, svg, [[506, 378], [566, 378]], T.red.stroke, { seed: 508 });
    sketchArrow(rc, svg, [[506, 394], [536, 430], [566, 444]], T.violet.stroke, { curved: true, seed: 509 });

    // Left Root Box
    const root = sketchBox(rc, svg, 20, 184, 196, 118, T.blue, { seed: 511, strokeWidth: 2.1, hachureGap: 10 });
    text(root, 38, 212, 'TARGET REPO', { fill: T.blue.stroke, font: MONO_FONT, size: 10.5, weight: 700 });
    text(root, 38, 241, 'nextplayer', { fill: T.ink, font: HAND_FONT, size: 20, weight: 700 });
    text(root, 38, 265, 'main @ 17354e9', { fill: T.sub, font: MONO_FONT, size: 11, weight: 600 });
    sketchPill(rc, root, 36, 274, 118, 20, 'AGENTS.md READY', T.green, 512);

    // Middle Module Boxes
    const mods = [
      { y: 46, h: 90, name: ':feature:player', title: 'Compose 播放状态与广播', sub: '✓ 2 独立分支 · ktlint PASS', pal: T.slate, seed: 521 },
      { y: 188, h: 88, name: ':core:data', title: 'M3U 歌单与 URI 解析', sub: '✓ 1 独立分支 · 23/23 PASS', pal: T.slate, seed: 522 },
      { y: 330, h: 96, name: ':core:media', title: '网络媒体客户端协议栈', sub: '✓ SMB · FTP · WebDAV · 3 分支', pal: T.slate, seed: 523 }
    ];
    mods.forEach(function (m) {
      const box = sketchBox(rc, svg, 276, m.y, 230, m.h, m.pal, { seed: m.seed, hachureGap: 11 });
      text(box, 294, m.y + 27, m.name, { fill: T.blue.stroke, font: MONO_FONT, size: 11.5, weight: 700 });
      text(box, 294, m.y + 53, m.title, { fill: T.ink, font: HAND_FONT, size: 15.5, weight: 700 });
      text(box, 294, m.y + 75, m.sub, { fill: T.green.stroke, font: MONO_FONT, size: 10.2, weight: 700 });
    });

    // Right 6 Clickable Defect Cards
    const defects = [
      { y: 20, h: 64, id: 'case-np-01', pill: 'NP-01 · ISSUE #2180', pw: 124, file: 'ControlsVisibilityState.kt', title: '后台播放切回前台后，控制栏永不自动隐藏', pal: T.blue, seed: 531 },
      { y: 96, h: 64, id: 'case-np-03', pill: 'NP-03 · 白盒新发现', pw: 124, file: 'VolumeState.kt', title: '音量键广播永久绑在已废弃的 player == null 实例', pal: T.green, seed: 532 },
      { y: 200, h: 64, id: 'case-np-02', pill: 'NP-02 · ISSUE #2157', pw: 124, file: 'M3UParser.kt', title: 'M3U 含空格与方括号的绝对 URL 被静默丢弃', pal: T.blue, seed: 533 },
      { y: 282, h: 58, id: 'case-np-04', pill: 'NP-04 · 字节码审计', pw: 124, file: 'SmbClient.kt (smbj)', title: '提前关闭共享缓存 DiskShare 中断正在播放的流', pal: T.amber, seed: 534 },
      { y: 348, h: 58, id: 'case-np-05', pill: 'NP-05 · 连接泄漏', pw: 124, file: 'FtpClient.kt', title: 'seek 关流 426 / 重连异常跳过 disconnect() 泄漏', pal: T.red, seed: 535 },
      { y: 414, h: 58, id: 'case-np-06', pill: 'NP-06 · RFC 3986', pw: 124, file: 'WebDavClient.kt', title: '路径特殊字符（# ? % [ ]）未编码致 400 / 404', pal: T.violet, seed: 536 }
    ];

    defects.forEach(function (d) {
      const card = sketchBox(rc, svg, 568, d.y, 452, d.h, d.pal, {
        seed: d.seed,
        hachureGap: 10,
        groupAttrs: { class: 'svg-clickable', 'data-jump-case': d.id }
      });
      sketchPill(rc, card, 584, d.y + 10, d.pw, 20, d.pill, d.pal, d.seed + 50);
      text(card, 720, d.y + 24, d.file, { fill: T.faint, font: MONO_FONT, size: 10.5, weight: 600 });
      text(card, 584, d.y + (d.h > 60 ? 50 : 47), d.title, { fill: T.ink, font: HAND_FONT, size: 14.5, weight: 700 });
    });
  }

  window.PSTACK_DIAGRAMS = {
    renderAll: function (themeName, activePipeStage) {
      const mode = themeName === 'dark' ? 'dark' : 'paper';
      const hero = document.getElementById('svg-hero-sketch');
      const pipe = document.getElementById('svg-pipeline-sketch');
      const apB = document.getElementById('svg-antennapod-buggy');
      const apF = document.getElementById('svg-antennapod-fixed');
      const jfR = document.getElementById('svg-jellyfin-race');
      const jfQ = document.getElementById('svg-jellyfin-queue');
      const np = document.getElementById('svg-nextplayer-sketch');

      if (hero) renderHero(hero, mode);
      if (pipe) renderPipeline(pipe, mode, activePipeStage || 'discover');
      if (apB) renderAntennaPodBuggy(apB, mode);
      if (apF) renderAntennaPodFixed(apF, mode);
      if (jfR) renderJellyfinRace(jfR, mode);
      if (jfQ) renderJellyfinQueue(jfQ, mode);
      if (np) renderNextPlayer(np, mode);
    }
  };
})();
