<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { scenarios } from '../domain/controls'
import { useWorkspace, workspace } from '../store'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const scenarioIndex = ref(0)
const excluded = ref<string[]>([])
const error = ref('')
const notice = ref('')
const run = computed(() => app.state.runs[0])
const scenario = computed(() => scenarios[scenarioIndex.value])

function choose(index: number) {
  scenarioIndex.value = index
  error.value = ''
  notice.value = ''
}

// 补量批次会把补测/复量写回已存测量，随后可直接重算；纯对账批次不动数据。
function applyPatch() {
  error.value = workspace.applyScenario(scenario.value)
  if (!error.value) notice.value = scenario.value.patches ? '补量已写回纸样测量，请运行对账重算。' : '该批次无需补量，可直接运行对账。'
}

function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}

function submit() {
  notice.value = ''
  const selected = app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
  error.value = workspace.run({}, scenario.value.name, selected)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="恢复已存测量，按纸样行序与登版顺序配对认行，补量后可随时重算。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>对账批次</h2>
        <ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="actions">
          <AppButton type="button" :disabled="app.state.role === 'reader'" @click="applyPatch">恢复/补量该批次</AppButton>
        </div>
        <p v-if="notice" class="notice-line" role="status">{{ notice }}</p>
        <fieldset class="checklist"><legend>参与对账的纸样实测行</legend>
          <label v-for="item in app.state.items" :key="item.id">
            <input type="checkbox" :checked="!excluded.includes(item.id)" @change="toggle(item.id)" />
            {{ item.name }}
            <small v-if="item.values.position === null || item.values.position === ''">（位置漏测）</small>
          </label>
        </fieldset>
        <div class="actions">
          <AppButton primary type="submit" :disabled="app.state.role === 'reader'">{{ meta.action }}</AppButton>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
      </form>
      <ResultPanel v-if="run" :result="run.result" />
      <section v-else class="panel"><h2>等待对账</h2><p>{{ meta.method }}</p></section>
    </div>
  </main>
</template>
