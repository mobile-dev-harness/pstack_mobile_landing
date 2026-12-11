<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'

const props = defineProps<{
  code: string
}>()

const { isDark } = useData()
const svg = ref('')
const errorMessage = ref('')
const showSource = ref(false)
const renderSeq = ref(0)

const decoded = computed(() => {
  if (typeof window === 'undefined') {
    return ''
  }
  const binary = atob(props.code)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes).trim()
})

async function renderDiagram() {
  if (typeof window === 'undefined' || !decoded.value) return
  const currentSeq = ++renderSeq.value
  errorMessage.value = ''

  try {
    const mermaidModule = await import('mermaid')
    const mermaid = mermaidModule.default
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'loose',
      theme: isDark.value ? 'dark' : 'default',
      fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
        wrappingWidth: 340,
        padding: 16,
      },
      state: {
        useMaxWidth: true,
      },
    })
    const id = `mermaid-svg-${Math.random().toString(36).slice(2, 10)}-${currentSeq}`
    const result = await mermaid.render(id, decoded.value)
    if (currentSeq === renderSeq.value) {
      svg.value = result.svg
    }
  } catch (err) {
    if (currentSeq === renderSeq.value) {
      errorMessage.value = err instanceof Error ? err.message : String(err)
      svg.value = ''
    }
  }
}

onMounted(() => {
  void renderDiagram()
})

watch(
  () => [isDark.value, props.code],
  () => {
    void renderDiagram()
  },
)
</script>

<template>
  <figure class="fv-mermaid-card">
    <div class="fv-mermaid-toolbar">
      <span class="fv-mermaid-badge">Mermaid 状态图 / 流程图</span>
      <button
        type="button"
        class="fv-mermaid-toggle"
        @click="showSource = !showSource"
      >
        {{ showSource ? '隐藏源码' : '查看源码' }}
      </button>
    </div>

    <div v-if="errorMessage" class="fv-mermaid-error">
      <strong>图表渲染失败：</strong>{{ errorMessage }}
    </div>
    <div v-else-if="svg" class="fv-mermaid-canvas" v-html="svg" />
    <div v-else class="fv-mermaid-loading">正在渲染图表...</div>

    <pre v-if="showSource" class="fv-mermaid-source"><code>{{ decoded }}</code></pre>
  </figure>
</template>
