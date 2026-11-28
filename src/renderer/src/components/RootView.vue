<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  ArrowRight,
  Close,
  CollectionTag,
  Folder,
  FolderOpened,
  Search,
  StarFilled
} from '@element-plus/icons-vue'
import WaterfallGrid from './WaterfallGrid.vue'

/**
 * 根目录浏览区：紧凑面包屑标题 + 瀑布流。
 * 业务状态（当前视图、图片列表）由 App 传入；瀑布流外观参数打包在 settings。
 * 收藏 / 标签 / 搜索的结果数量通过瀑布流 count-change 事件回填到标题行。
 */
const { t } = useI18n()

const props = defineProps({
  rootId: { type: Number, required: true },
  rootName: { type: String, default: '' },
  rootPath: { type: String, default: '' },
  selectedFolder: { type: Object, default: null },
  isSearching: { type: Boolean, default: false },
  searchQuery: { type: String, default: '' },
  aiResults: { type: Array, default: null },
  favActive: { type: Boolean, default: false },
  tagActive: { type: Boolean, default: false },
  favItems: { type: Array, default: null },
  tagItems: { type: Array, default: null },
  favoritesCount: { type: Number, default: 0 },
  activeTagName: { type: String, default: '' },
  emptyText: { type: String, default: '' },
  // WaterfallGrid 外观参数（zoom/refreshTick/quickCopy*/nameMode/.../mode）
  settings: { type: Object, required: true }
})

defineEmits(['clear-search'])

// 收藏 / 标签 / 文件夹三种视图共用同一条面包屑：仅图标、名称、数量不同
const crumb = computed(() => {
  if (props.isSearching) return null
  if (props.favActive) {
    return {
      icon: StarFilled,
      iconClass: 'is-fav',
      name: t('app.myFavorites'),
      count: props.favoritesCount
    }
  }
  if (props.tagActive) {
    return {
      icon: CollectionTag,
      iconClass: 'is-tag',
      name: props.activeTagName,
      count: props.tagItems?.length ?? 0
    }
  }
  // 选中的就是根目录本身时不再重复显示（避免「根 ▸ 根」）
  if (props.selectedFolder && props.selectedFolder.path !== props.rootPath) {
    return { icon: Folder, iconClass: '', name: props.selectedFolder.name, count: null }
  }
  return null
})

// 第二行辅助信息：文件夹显示完整路径，收藏/标签显示所属根，搜索说明范围
const headerPath = computed(() => {
  if (props.isSearching) return t('app.searchScope')
  if (props.favActive || props.tagActive) return props.rootPath
  if (props.selectedFolder) return props.selectedFolder.path
  return props.rootPath
})

const showGrid = computed(
  () => !!(props.selectedFolder || props.isSearching || props.favActive || props.tagActive)
)

// 搜索结果数：瀑布流加载完成后回填；换搜索词/换根目录时先清空，避免显示上一次的数字
const resultCount = ref(null)
watch(
  () => [props.searchQuery, props.rootId],
  () => {
    resultCount.value = null
  }
)
</script>

<template>
  <div class="root-view">
    <header class="root-header">
      <div class="root-crumb">
        <el-icon :size="16" class="root-crumb-icon"><FolderOpened /></el-icon>
        <span class="root-crumb-root" :title="rootName">{{ rootName }}</span>

        <template v-if="crumb">
          <el-icon :size="12" class="root-crumb-sep"><ArrowRight /></el-icon>
          <el-icon :size="15" class="root-crumb-current-icon" :class="crumb.iconClass">
            <component :is="crumb.icon" />
          </el-icon>
          <span class="root-crumb-current" :title="crumb.name">{{ crumb.name }}</span>
          <span v-if="crumb.count != null" class="root-crumb-count">
            {{ t('app.favCount', { n: crumb.count }) }}
          </span>
        </template>

        <template v-if="isSearching">
          <el-icon :size="12" class="root-crumb-sep"><ArrowRight /></el-icon>
          <span class="root-search-chip">
            <el-icon :size="13"><Search /></el-icon>
            <span class="root-search-text" :title="searchQuery">
              {{ t('app.searchSummary', { query: searchQuery }) }}
            </span>
            <span v-if="resultCount != null" class="root-crumb-count">
              {{ t('app.favCount', { n: resultCount }) }}
            </span>
            <button
              type="button"
              class="root-search-clear"
              :title="t('app.clearSearch')"
              :aria-label="t('app.clearSearch')"
              @click="$emit('clear-search')"
            >
              <el-icon :size="12"><Close /></el-icon>
            </button>
          </span>
        </template>
      </div>
      <p class="root-path" :title="headerPath">{{ headerPath }}</p>
    </header>

    <div class="root-body">
      <div v-if="showGrid" class="folder-body">
        <WaterfallGrid
          :root-id="rootId"
          :folder-path="selectedFolder?.path || ''"
          :search-query="searchQuery"
          :ai-results="aiResults"
          :fav-items="favItems"
          :tag-items="tagItems"
          :empty-text="emptyText"
          v-bind="settings"
          @count-change="resultCount = $event"
        />
      </div>
      <div v-else class="center-empty">
        <el-empty :description="t('app.selectFolderToBrowse')">
          <p class="center-empty-tip">{{ t('app.rootColon', { name: rootName }) }}</p>
        </el-empty>
      </div>
    </div>
  </div>
</template>

<style scoped>
.root-view {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.root-header {
  flex-shrink: 0;
  padding: 6px var(--content-gutter) 10px;
}

.root-crumb {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.root-crumb-icon {
  flex-shrink: 0;
  color: var(--app-folder-color);
}

.root-crumb-root {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
}

.root-crumb-sep {
  flex-shrink: 0;
  color: var(--app-text-secondary);
  opacity: 0.7;
}

.root-crumb-current-icon {
  flex-shrink: 0;
  color: var(--app-folder-color);
}

.root-crumb-current-icon.is-fav {
  color: #ffd04b;
}

.root-crumb-current-icon.is-tag {
  color: var(--el-color-primary);
}

.root-crumb-current {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  font-weight: 600;
}

.root-crumb-count {
  flex-shrink: 0;
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  background: var(--panel-hover);
  color: var(--app-text-secondary);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}

/* 搜索态：胶囊内展示关键词、结果数与清除按钮 */
.root-search-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 2px 4px 2px 9px;
  border: 1px solid var(--panel-border);
  border-radius: var(--radius-pill);
  background: var(--panel-bg);
  color: var(--app-text-secondary);
  font-size: 12px;
}

.root-search-text {
  min-width: 0;
  max-width: 38vw;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.root-search-clear {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--app-text-secondary);
  cursor: pointer;
}

.root-search-clear:hover {
  background: var(--panel-hover);
  color: var(--app-text);
}

.root-path {
  margin: 4px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--app-text-secondary);
  font-size: 12px;
}

.root-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 0 var(--content-gutter) 24px;
}

.folder-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
</style>
