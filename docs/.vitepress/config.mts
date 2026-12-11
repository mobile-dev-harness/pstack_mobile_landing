import { defineConfig } from 'vitepress'

export default defineConfig({
  base: '/pstack_mobile_landing/',
  lang: 'zh-CN',
  title: 'pstack 移动端缺陷挖掘与修复实录',
  description: '记录 pstack 工作流在 AntennaPod、Jellyfin Android TV、Next Player 三个开源移动端仓库的发现、复现、修复与验证全链路证据',
  cleanUrls: true,
  lastUpdated: true,

  head: [
    ['meta', { name: 'theme-color', content: '#1d4ed8' }],
  ],

  markdown: {
    lineNumbers: true,
    config: (md) => {
      const defaultFence = md.renderer.rules.fence
      md.renderer.rules.fence = (tokens, idx, options, env, self) => {
        const token = tokens[idx]
        if (token.info.trim().toLowerCase() === 'mermaid') {
          const encoded = Buffer.from(token.content, 'utf8').toString('base64')
          return `<MermaidChart code="${encoded}" />\n`
        }
        return defaultFence
          ? defaultFence(tokens, idx, options, env, self)
          : self.renderToken(tokens, idx, options)
      }
    },
  },

  themeConfig: {
    siteTitle: 'pstack Mobile Landing',
    outline: {
      level: [2, 3],
      label: '本页目录',
    },
    docFooter: {
      prev: '上一页',
      next: '下一页',
    },
    lastUpdated: {
      text: '更新于',
    },
    darkModeSwitchLabel: '外观',
    sidebarMenuLabel: '导航',
    returnToTopLabel: '回到顶部',
    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: '搜索案例与缺陷',
            buttonAriaLabel: '搜索案例与缺陷',
          },
          modal: {
            noResultsText: '未找到相关内容',
            resetButtonTitle: '清空查询',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭',
            },
          },
        },
      },
    },
    nav: [
      { text: '总览', link: '/' },
      { text: '方法论闭环', link: '/methodology' },
      { text: '全量修复台账', link: '/ledger' },
      {
        text: '仓库深度实录',
        items: [
          { text: 'AntennaPod（3 缺陷 · 2 PR）', link: '/cases/antennapod' },
          { text: 'Jellyfin Android TV（10+1 缺陷 · 3 分支）', link: '/cases/jellyfin-androidtv' },
          { text: 'Next Player（6+1 缺陷 · 6 分支）', link: '/cases/nextplayer' },
        ],
      },
    ],
    sidebar: [
      {
        text: '全局概览与方法论',
        items: [
          { text: '项目总览', link: '/' },
          { text: 'pstack 发现 → 复现 → 修复 → 验证闭环', link: '/methodology' },
          { text: '全量问题与修复台账', link: '/ledger' },
        ],
      },
      {
        text: '三大仓库深度实录',
        items: [
          { text: 'AntennaPod：睡眠定时器状态机', link: '/cases/antennapod' },
          { text: 'Jellyfin Android TV：播放队列与异步流竞态', link: '/cases/jellyfin-androidtv' },
          { text: 'Next Player：Compose 状态与网络媒体协议栈', link: '/cases/nextplayer' },
        ],
      },
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/mobile-dev-harness/pstack_mobile_landing' },
    ],
    footer: {
      message: '基于 pstack 实证工作流与 TLA+ / TLC、Robolectric、Kotest 构建 · mobile-dev-harness',
      copyright: 'pstack Mobile Landing — Evidence-First Bug Hunting & Verification',
    },
  },
})
