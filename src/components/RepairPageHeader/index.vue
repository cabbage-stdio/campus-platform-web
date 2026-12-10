<template>
  <header class="repair-page-header">
    <div class="repair-header-title"><span class="repair-header-icon"><el-icon><component :is="icon" /></el-icon></span><h1>{{ title }}</h1></div>
    <div class="repair-header-actions"><slot /></div>
  </header>
</template>

<script setup>
defineProps({ title: { type: String, required: true }, icon: { type: [Object, Function], required: true } })
</script>

<style scoped>
.repair-page-header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px 16px;flex-shrink:0;min-height:36px;margin:0 0 10px;color:var(--repair-ink,var(--el-text-color-primary))}
.repair-header-title{display:flex;align-items:center;gap:10px;min-width:0}.repair-header-title h1{font-size:22px;line-height:1.25;font-weight:600;letter-spacing:-.7px;margin:0}.repair-header-icon{display:grid;place-items:center;flex-shrink:0;width:34px;height:34px;border:1px solid var(--repair-line);border-radius:9px;background:var(--repair-soft);color:var(--repair-muted);font-size:18px}
.repair-header-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-left:auto}.repair-header-actions :deep(.el-button){height:32px;padding:0 12px;border-radius:7px;margin-left:0}
@media(max-width:360px){.repair-header-actions{width:100%;justify-content:flex-end}}
</style>
