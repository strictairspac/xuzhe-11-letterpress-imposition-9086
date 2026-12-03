<script setup lang="ts">
import { computed } from 'vue'
import type { ReconcileResult } from '../domain/reconciliation'
import type { PlateLine } from '../domain/plates'
import { numberLabel } from '../core/workspace'

const props = defineProps<{ result: ReconcileResult; plates: PlateLine[] }>()

const span = computed(() => {
  const points = props.plates.flatMap(plate => [plate.position, plate.position + plate.width])
  const max = Math.max(...points)
  return { min: 0, max: Math.ceil(max / 20) * 20 || 1 }
})

const ticks = computed(() => {
  const step = span.value.max <= 120 ? 20 : 40
  const list: number[] = []
  for (let tick = span.value.min; tick <= span.value.max; tick += step) list.push(tick)
  return list
})

function styleAt(position: number, width: number) {
  const size = span.value.max - span.value.min
  return {
    left: ((position - span.value.min) / size) * 100 + '%',
    width: Math.max((width / size) * 100, 1.2) + '%',
  }
}

function tickStyle(tick: number) {
  const size = span.value.max - span.value.min
  return { left: ((tick - span.value.min) / size) * 100 + '%' }
}

const verdictLabel = { confirmed: '已认行', ambiguous: '待定', conflict: '冲突' } as const
</script>

<template>
  <section class="panel reconcile-board" :data-solvable="result.solvable">
    <div class="board-head">
      <h2>认行配对板</h2>
      <StatusPill :tone="result.solvable ? 'good' : 'warn'">
        {{ result.solvable ? `偏移 ${result.offset ?? '—'} 点 · ${result.matchCount} 种配法` : '无解 · 认行已撤回' }}
      </StatusPill>
    </div>
    <p class="board-hint">色带为锁版版线（登版顺序固定），细线为纸样实测行；只量得宽度的行不画位置，按等宽关系认行。</p>
    <div class="board-ruler" aria-hidden="true">
      <span v-for="tick in ticks" :key="tick" class="ruler-tick" :style="tickStyle(tick)">{{ numberLabel(tick) }}</span>
    </div>
    <ol class="board-lines">
      <li v-for="plate in plates" :key="plate.id" class="board-line">
        <span class="line-label"><strong>{{ plate.id }}</strong><small>{{ plate.label }}</small></span>
        <span class="line-track" aria-hidden="true">
          <span class="plate-band" :style="styleAt(plate.position, plate.width)" :data-taken="result.matchedPlateIds.includes(plate.id)" />
        </span>
        <span class="line-meta"><small>位 {{ numberLabel(plate.position) }} · 宽 {{ numberLabel(plate.width) }}</small></span>
      </li>
    </ol>
    <h3 class="board-sub">纸样实测行</h3>
    <ol class="board-lines proof-lines">
      <li v-for="entry in result.rows" :key="entry.row.id" class="board-line" :data-verdict="entry.verdict">
        <span class="line-label"><strong>{{ entry.row.id }}</strong><small>第 {{ entry.row.order }} 行 · {{ entry.row.name }}</small></span>
        <span class="line-track" aria-hidden="true">
          <span v-if="entry.row.position !== null" class="proof-mark" :style="styleAt(entry.row.position, entry.row.width)" />
          <span v-else class="proof-missing">位置漏测 · 仅宽 {{ entry.row.width }} 点</span>
        </span>
        <span class="line-meta">
          <StatusPill :tone="entry.verdict === 'confirmed' ? 'good' : 'warn'">
            {{ verdictLabel[entry.verdict] }}<template v-if="entry.plate"> → {{ entry.plate.id }}</template>
          </StatusPill>
        </span>
      </li>
    </ol>
    <ul v-if="!result.solvable" class="conflict-list">
      <li v-for="entry in result.rows" :key="entry.row.id">
        <strong>{{ entry.row.id }} {{ entry.row.name }}</strong><span>{{ entry.reason }}</span>
      </li>
    </ul>
    <p v-else-if="result.unusedPlates.length" class="unused-note">
      未被认领的版线：{{ result.unusedPlates.map(plate => plate.id + '（' + plate.label + '）').join('、') }}
    </p>
    <ul v-else-if="result.rows.some(item => item.verdict !== 'confirmed')" class="candidate-note">
      <li v-for="entry in result.rows.filter(item => item.verdict !== 'confirmed')" :key="entry.row.id">
        <strong>{{ entry.row.id }}</strong><span>{{ entry.reason }}</span>
      </li>
    </ul>
    <p v-else class="unused-note">所有实测行都在全部配法中唯一归位，本批认行完整。</p>
  </section>
</template>
