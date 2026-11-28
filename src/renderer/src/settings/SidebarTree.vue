<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { Search } from '@element-plus/icons-vue'

const { t } = useI18n()

const props = defineProps({
  data: { type: Array, required: true },
  currentKey: { type: String, default: '' }
})

const emit = defineEmits(['node-click'])

const treeRef = ref(null)
const searchText = ref('')

// 非搜索态：默认隐藏的节点（hidden）不显示
function stripHidden(nodes) {
  return nodes
    .filter((n) => !n.hidden)
    .map((n) => (n.children ? { ...n, children: stripHidden(n.children) } : n))
}

// 搜索过滤：节点自身命中，或子节点命中（保留祖先链）
// 搜索态下隐藏节点也参与匹配，命中时临时显示并打「隐藏」标签
const filteredData = computed(() => {
  const q = searchText.value.trim().toLowerCase()
  if (!q) return stripHidden(props.data)

  const filterNodes = (nodes) =>
    nodes
      .map((node) => {
        const labelHit = node.label.toLowerCase().includes(q)
        const children = node.children ? filterNodes(node.children) : []
        if (labelHit || children.length > 0) {
          return { ...node, children: children.length > 0 ? children : node.children }
        }
        return null
      })
      .filter(Boolean)

  return filterNodes(props.data)
})

// 当前选中节点同步到树组件
watch(
  () => props.currentKey,
  async (key) => {
    await nextTick()
    treeRef.value?.setCurrentKey(key)
  },
  { immediate: true }
)

function handleNodeClick(data) {
  emit('node-click', data)
}
</script>

<template>
  <aside class="settings-sidebar">
    <div class="search-box">
      <el-input
        v-model="searchText"
        :placeholder="t('settingsSidebar.search')"
        clearable
        :prefix-icon="Search"
        size="default"
      />
    </div>

    <el-tree
      ref="treeRef"
      class="settings-tree"
      :data="filteredData"
      node-key="id"
      :props="{ label: 'label', children: 'children' }"
      default-expand-all
      :expand-on-click-node="false"
      highlight-current
      @node-click="handleNodeClick"
    >
      <template #default="{ data: node }">
        <span class="tree-node">
          <el-icon v-if="node.icon" :size="15"><component :is="node.icon" /></el-icon>
          <span>{{ node.label }}</span>
          <el-tag v-if="node.hidden" size="small" type="info" effect="plain" class="hidden-tag">
            {{ t('settings.hiddenTag') }}
          </el-tag>
        </span>
      </template>
    </el-tree>
  </aside>
</template>

<style scoped>
.settings-sidebar {
  width: 230px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--panel-bg);
  border-right: 1px solid var(--panel-border);
  padding: 14px 10px;
}

.search-box {
  margin-bottom: 12px;
}

.settings-tree {
  flex: 1;
  overflow-y: auto;
  background: transparent;
}

.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
}

:deep(.el-tree-node__content) {
  height: 34px;
  border-radius: var(--radius-sm);
}
</style>
