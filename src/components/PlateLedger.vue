<script setup lang="ts">
import { computed } from 'vue'
import type { ReconcileResult, RowResult } from '../domain/reconciliation'
import type { PlateLine } from '../domain/plates'
import { numberLabel } from '../core/workspace'

const props = defineProps<{ result: ReconcileResult; plates: PlateLine[] }>()

const ownerByPlate = computed(() => {
  const map = new Map<string, RowResult>()
  for (const entry of props.result.rows) {
    if (entry.plate) map.set(entry.plate.id, entry)
  }
  return map
})

const verdictTag: Record<RowResult['verdict'], string> = {
  confirmed: '已认行',
  ambiguous: '待定',
  conflict: '冲突',
}
</script>

<template>
  <section class="panel plate-ledger">
    <h2>锁版台账</h2>
    <p>版线位置与印迹宽度在锁版时固定，认行结果按登版顺序登记；冲突批次整表标红，已认行全部撤回。</p>
    <div class="table-scroll">
      <table aria-label="锁版单版线台账">
        <thead>
          <tr><th scope="col">登版</th><th scope="col">版线</th><th scope="col">位置（点）</th><th scope="col">宽度（点）</th><th scope="col">认账实测行</th><th scope="col">状态</th></tr>
        </thead>
        <tbody>
          <tr v-for="plate in plates" :key="plate.id" :data-conflict="!result.solvable">
            <td>{{ plate.order }}</td>
            <th scope="row">{{ plate.id }} <small>{{ plate.label }}</small></th>
            <td>{{ numberLabel(plate.position) }}</td>
            <td>{{ numberLabel(plate.width) }}</td>
            <td>
              <template v-if="ownerByPlate.get(plate.id)">
                {{ ownerByPlate.get(plate.id)!.row.id }} · {{ ownerByPlate.get(plate.id)!.row.name }}
              </template>
              <template v-else><span class="muted">—</span></template>
            </td>
            <td>
              <StatusPill v-if="ownerByPlate.get(plate.id)" tone="good">{{ verdictTag.confirmed }}</StatusPill>
              <StatusPill v-else-if="!result.solvable" tone="warn">冲突 · 未认</StatusPill>
              <StatusPill tone="neutral">留版未用</StatusPill>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="!result.solvable" class="feedback" role="alert">本批对账无解：已撤掉全部认行，请按上方冲突说明补量后重算。</p>
  </section>
</template>
