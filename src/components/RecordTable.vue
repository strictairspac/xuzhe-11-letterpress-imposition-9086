<script setup lang="ts">
import type { Field, Item } from '../core/types'
defineProps<{ items: Item[]; fields: Field[]; editable: boolean }>()
defineEmits<{ edit: [item: Item] }>()

function display(value: Item['values'][string]) {
  return value === null || value === undefined || value === '' ? '漏测' : value
}
</script>

<template>
  <div v-if="!items.length" class="empty">没有符合条件的测量。请调整搜索或分组。</div>
  <div v-else class="table-scroll"><table aria-label="纸样测量记录">
    <thead><tr><th scope="col">实测行名称</th><th scope="col">分组</th>
      <th v-for="field in fields" :key="field.key" scope="col">{{ field.label }} <small v-if="field.unit">{{ field.unit }}</small></th>
      <th scope="col">备注</th><th v-if="editable" scope="col">操作</th>
    </tr></thead>
    <tbody><tr v-for="item in items" :key="item.id"><th scope="row">{{ item.name }}</th><td>{{ item.group }}</td>
      <td v-for="field in fields" :key="field.key">
        <span v-if="field.optional && display(item.values[field.key]) === '漏测'" class="muted">漏测</span>
        <template v-else>{{ item.values[field.key] }}</template>
      </td><td>{{ item.note || '—' }}</td>
      <td v-if="editable"><AppButton class="small-button" :aria-label="'编辑 ' + item.name" @click="$emit('edit', item)">编辑</AppButton></td>
    </tr></tbody>
  </table></div>
</template>
