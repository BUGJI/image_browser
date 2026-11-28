<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useDebounce, useEventListener } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { useRootsStore } from '../stores/roots'
import { useTagsStore } from '../stores/tags'
import { rootDisplayName as displayName } from '../utils/roots'
import { useDirTree } from '../utils/use-dir-tree'
import { useSidebarTree } from '../utils/use-sidebar-tree'

const { t } = useI18n()
const rootsStore = useRootsStore()
const tagsStore = useTagsStore()
let offRootsChanged = null
let offTagsChanged = null
let offSettingsChanged = null

// 「我的收藏」入口：作为目录树内第一个伪节点，由 App 决定是否显示与高亮
// 「标签」：收藏下方第二个伪节点（可展开列出当前根的全部标签），点击标签浏览其图片
const props = defineProps({
  showFavorites: { type: Boolean, default: false },
  favActive: { type: Boolean, default: false },
  tagsEnabled: { type: Boolean, default: true },
  tagActive: { type: Boolean, default: false },
  activeTagId: { type: Number, default: null }
})
const emit = defineEmits(['show-favorites', 'select-tag'])

// 搜索：输入框即时回显，但过滤/展开用 200ms 防抖值，避免每敲一键全树克隆 + 展开
const searchText = ref('')
const debouncedSearch = useDebounce(searchText, 200)
const treeRef = ref(null)

// 目录树数据 / 扫描 / 展开持久化（实现见 utils/use-dir-tree.js）
const { allRoots, treeData, scanning, treeKey, persistedExpanded, saveExpanded, expandPath } =
  useDirTree(rootsStore, { getTree: () => treeRef.value })

// 展示层状态：过滤 / 伪节点 / 展开键 / 选中态 / 点击（实现见 utils/use-sidebar-tree.js）
const {
  displayedTree,
  expandedKeys,
  handleNodeExpand,
  handleNodeCollapse,
  currentNodeKey,
  handleNodeClick
} = useSidebarTree({
  rootsStore,
  tagsStore,
  props,
  emit,
  t,
  debouncedSearch,
  treeRef,
  allRoots,
  treeData,
  persistedExpanded,
  saveExpanded,
  expandPath
})

// 根目录下拉框当前值
const currentId = computed({
  get: () => rootsStore.currentRootId,
  set: (id) => rootsStore.setCurrent(id)
})

// 侧栏折叠 / 宽度：纯本地偏好，Ctrl/Cmd+B 切换；折叠后保留收藏与设置快捷入口
const COLLAPSED_KEY = 'sidebar-collapsed'
const WIDTH_KEY = 'sidebar-width'
const SIDEBAR_MIN_WIDTH = 180
const SIDEBAR_MAX_WIDTH = 420
const SIDEBAR_DEFAULT_WIDTH = 240
const collapsed = ref(false)
const sidebarWidth = ref(SIDEBAR_DEFAULT_WIDTH)
const resizing = ref(false)
try {
  collapsed.value = localStorage.getItem(COLLAPSED_KEY) === '1'
  const savedWidth = parseFloat(localStorage.getItem(WIDTH_KEY))
  if (Number.isFinite(savedWidth)) {
    sidebarWidth.value = Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, savedWidth))
  }
} catch {
  /* ignore */
}

function persistSidebarWidth() {
  try {
    localStorage.setItem(WIDTH_KEY, String(Math.round(sidebarWidth.value)))
  } catch {
    /* ignore */
  }
}

// 拖拽调整宽度；双击分隔条恢复默认宽度
function startResize(e) {
  if (collapsed.value) return
  resizing.value = true
  const startX = e.clientX
  const startWidth = sidebarWidth.value
  const prevCursor = document.body.style.cursor
  const prevUserSelect = document.body.style.userSelect
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'

  const onMove = (ev) => {
    sidebarWidth.value = Math.min(
      SIDEBAR_MAX_WIDTH,
      Math.max(SIDEBAR_MIN_WIDTH, startWidth + ev.clientX - startX)
    )
  }
  const onUp = () => {
    resizing.value = false
    document.body.style.cursor = prevCursor
    document.body.style.userSelect = prevUserSelect
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    persistSidebarWidth()
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}

function resetWidth() {
  sidebarWidth.value = SIDEBAR_DEFAULT_WIDTH
  persistSidebarWidth()
}

function toggleCollapsed() {
  collapsed.value = !collapsed.value
  try {
    localStorage.setItem(COLLAPSED_KEY, collapsed.value ? '1' : '0')
  } catch {
    /* ignore */
  }
}

useEventListener(window, 'keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
    e.preventDefault()
    toggleCollapsed()
  }
})

function openSettings() {
  window.api.openSettings()
}

onMounted(async () => {
  await rootsStore.refresh()
  allRoots.value = (await window.api.getSetting('sidebarShowAllRoots', 'false')) === 'true'
  offRootsChanged = window.api.onRootsChanged(() => {
    rootsStore.refresh()
  })
  offTagsChanged = window.api.onTagsChanged(({ rootId }) => {
    // 仅当前根目录的标签需要刷新（其它窗口/根不影响本视图）
    if (rootId === rootsStore.currentRoot?.id) tagsStore.refresh()
  })
  offSettingsChanged = window.api.onSettingsChanged(({ key, value }) => {
    if (key === 'sidebarShowAllRoots') {
      allRoots.value = value === 'true'
    }
  })
})

onBeforeUnmount(() => {
  offRootsChanged?.()
  offTagsChanged?.()
  offSettingsChanged?.()
})
</script>

<template>
  <aside
    class="sidebar"
    :class="{ 'is-collapsed': collapsed, 'is-resizing': resizing }"
    :style="{ width: collapsed ? '48px' : sidebarWidth + 'px' }"
  >
    <div class="sidebar-head">
      <span v-if="!collapsed" class="sidebar-head-title">{{ t('sidebar.folders') }}</span>
      <el-tooltip
        :content="collapsed ? t('sidebar.expand') : t('sidebar.collapse')"
        placement="right"
      >
        <button
          type="button"
          class="sidebar-icon-btn"
          :title="collapsed ? t('sidebar.expand') : t('sidebar.collapse')"
          :aria-label="collapsed ? t('sidebar.expand') : t('sidebar.collapse')"
          :aria-expanded="!collapsed"
          @click="toggleCollapsed"
        >
          <el-icon :size="17">
            <Expand v-if="collapsed" />
            <Fold v-else />
          </el-icon>
        </button>
      </el-tooltip>
    </div>

    <div v-show="!collapsed" class="sidebar-main">
      <div class="sidebar-content">
        <!-- 有可浏览内容：我的收藏 + 搜索框 + 目录树（普通=当前根；全部根=所有根置顶） -->
        <template v-if="allRoots ? rootsStore.roots.length > 0 : !!rootsStore.currentRoot">
          <div class="dir-search">
            <el-input
              v-model="searchText"
              :placeholder="t('sidebar.filterFolders')"
              size="small"
              clearable
            >
              <template #prefix>
                <el-icon><Search /></el-icon>
              </template>
            </el-input>
          </div>

          <div v-loading="scanning" class="dir-tree-wrap">
            <el-tree
              v-if="treeData.length"
              ref="treeRef"
              :key="treeKey"
              :data="displayedTree"
              node-key="path"
              :props="{ label: 'name', children: 'children' }"
              :default-expanded-keys="expandedKeys"
              :current-node-key="currentNodeKey"
              :expand-on-click-node="false"
              highlight-current
              class="dir-tree"
              :empty-text="t('sidebar.noMatch')"
              @node-click="handleNodeClick"
              @node-expand="handleNodeExpand"
              @node-collapse="handleNodeCollapse"
            >
              <template #default="{ data }">
                <span
                  class="tree-node"
                  :class="{
                    'tree-node-fav': data.isFavorites,
                    'tree-node-tags-group': data.isTagsGroup,
                    'tree-node-tag': data.isTag
                  }"
                >
                  <el-icon :size="14" class="tree-node-icon">
                    <StarFilled v-if="data.isFavorites" />
                    <CollectionTag v-else-if="data.isTagsGroup" />
                    <CollectionTag v-else-if="data.isTag" />
                    <Folder v-else />
                  </el-icon>
                  <span
                    class="tree-node-label"
                    :title="data.isFavorites || data.isTagsGroup || data.isTag ? '' : data.path"
                  >
                    {{ data.name }}
                  </span>
                  <span v-if="data.isTag" class="tree-node-count">{{ data.count }}</span>
                </span>
              </template>
            </el-tree>
            <el-empty
              v-else-if="!scanning"
              :image-size="48"
              :description="t('sidebar.noSubfolders')"
            />
          </div>
        </template>

        <!-- 无根目录：提示 -->
        <div v-else class="dir-empty">
          <el-empty :image-size="48" :description="t('sidebar.noRootSelected')">
            <p class="dir-empty-tip">{{ t('sidebar.pickOrAddRoot') }}</p>
          </el-empty>
        </div>
      </div>

      <div class="sidebar-footer">
        <el-tooltip
          v-if="!allRoots"
          :disabled="rootsStore.currentRootId != null"
          :content="t('sidebar.noRootsTooltip')"
          placement="top"
        >
          <el-select
            v-model="currentId"
            class="root-select"
            :placeholder="rootsStore.roots.length ? t('sidebar.selectRoot') : t('sidebar.noRoots')"
            size="default"
          >
            <el-option
              v-for="root in rootsStore.roots"
              :key="root.id"
              :value="root.id"
              :label="displayName(root)"
            >
              <el-tooltip :content="root.path" placement="left" :show-after="300">
                <span class="root-option">
                  <span class="root-option-name">{{ displayName(root) }}</span>
                  <span class="root-option-path">{{ root.path }}</span>
                </span>
              </el-tooltip>
            </el-option>
          </el-select>
        </el-tooltip>

        <el-tooltip :content="t('sidebar.settings')" placement="right">
          <button class="sidebar-setting-btn" :title="t('sidebar.settings')" @click="openSettings">
            <el-icon :size="18"><Setting /></el-icon>
          </button>
        </el-tooltip>
      </div>
    </div>

    <!-- 折叠态：保留收藏与设置快捷入口 -->
    <div v-show="collapsed" class="sidebar-rail">
      <el-tooltip v-if="showFavorites" :content="t('sidebar.favorites')" placement="right">
        <button
          type="button"
          class="sidebar-rail-btn"
          :class="{ 'is-active': favActive }"
          :title="t('sidebar.favorites')"
          :aria-label="t('sidebar.favorites')"
          @click="emit('show-favorites')"
        >
          <el-icon :size="17"><StarFilled /></el-icon>
        </button>
      </el-tooltip>
      <div class="sidebar-rail-spacer" />
      <el-tooltip :content="t('sidebar.settings')" placement="right">
        <button
          type="button"
          class="sidebar-rail-btn"
          :title="t('sidebar.settings')"
          :aria-label="t('sidebar.settings')"
          @click="openSettings"
        >
          <el-icon :size="18"><Setting /></el-icon>
        </button>
      </el-tooltip>
    </div>

    <div
      v-show="!collapsed"
      class="sidebar-resizer"
      :title="t('sidebar.resize')"
      @pointerdown.prevent="startResize"
      @dblclick="resetWidth"
    />
  </aside>
</template>

<style scoped>
.sidebar {
  position: relative;
  width: 240px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--panel-bg);
  border-right: 1px solid var(--panel-border);
  transition: width 0.18s ease;
}

.sidebar.is-resizing {
  transition: none;
}

.sidebar.is-collapsed {
  width: 48px;
}

/* 拖拽分隔条：扩大命中区域，双击恢复默认宽度 */
.sidebar-resizer {
  position: absolute;
  top: 0;
  right: -3px;
  bottom: 0;
  z-index: 5;
  width: 6px;
  cursor: col-resize;
}

.sidebar-resizer:hover {
  background: var(--el-color-primary);
  opacity: 0.35;
}

.sidebar-head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 6px 2px;
}

.sidebar.is-collapsed .sidebar-head {
  justify-content: center;
  padding: 8px 0;
}

.sidebar-head-title {
  padding-left: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--app-text-secondary);
}

.sidebar-icon-btn {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--app-text-secondary);
  cursor: pointer;
}

.sidebar-icon-btn:hover {
  background: var(--panel-hover);
  color: var(--app-text);
}

.sidebar-main {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.sidebar-content {
  flex: 1;
  /* 滚动交给内部 .dir-tree-wrap，避免外层再出现一条滚动条 */
  overflow: hidden;
  padding: 8px;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* 折叠态快捷栏 */
.sidebar-rail {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 4px 0 10px;
}

.sidebar-rail-spacer {
  flex: 1;
}

.sidebar-rail-btn {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--app-text-secondary);
  cursor: pointer;
}

.sidebar-rail-btn:hover {
  background: var(--panel-hover);
  color: var(--app-text);
}

.sidebar-rail-btn.is-active {
  color: #e6a23c;
  background: var(--panel-hover);
}

.dir-search {
  padding-bottom: 8px;
}

.dir-tree-wrap {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.dir-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
}

.dir-empty-tip {
  margin-top: 4px;
  color: var(--app-text-secondary);
  font-size: 12px;
}

/* 目录树节点 */
.dir-tree :deep(.el-tree-node__content) {
  height: 30px;
  border-radius: var(--radius-sm);
}

.dir-tree :deep(.el-tree-node__content:hover) {
  background: var(--panel-hover);
}

.dir-tree :deep(.el-tree--highlight-current .el-tree-node.is-current > .el-tree-node__content) {
  background: var(--el-color-primary-light-9);
}

html.dark
  .dir-tree
  :deep(.el-tree--highlight-current .el-tree-node.is-current > .el-tree-node__content) {
  background: var(--el-color-primary-light-3);
}

.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding-right: 6px;
}

.tree-node-icon {
  color: var(--app-folder-color);
  flex-shrink: 0;
}

.tree-node-tags-group .tree-node-icon {
  color: var(--el-color-primary);
}

.tree-node-tag .tree-node-icon {
  color: var(--app-text-secondary);
}

.tree-node-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}

.tree-node-count {
  flex-shrink: 0;
  margin-left: auto;
  padding: 0 5px;
  font-size: 11px;
  line-height: 16px;
  border-radius: 8px;
  color: var(--app-text-secondary);
  background: var(--panel-hover);
}

.sidebar-footer {
  padding: 10px;
  border-top: 1px solid var(--panel-border);
  display: flex;
  align-items: center;
  gap: 8px;
}

.root-select {
  flex: 1;
  min-width: 0;
}

.sidebar-setting-btn {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  /* 全部根模式隐藏下拉框后，按钮仍靠右对齐 */
  margin-left: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--app-text-secondary);
  cursor: pointer;
}

.sidebar-setting-btn:hover {
  background: var(--panel-hover);
  color: var(--app-text);
}

.root-option {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.root-option-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.root-option-path {
  font-size: 11px;
  color: var(--app-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
