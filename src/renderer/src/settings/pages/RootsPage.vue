<script setup>
import { ref, onMounted, onBeforeUnmount, reactive, computed } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { useI18n } from 'vue-i18n'

import {
  Plus,
  Edit,
  Delete,
  FolderOpened,
  ArrowUp,
  ArrowDown,
  Refresh
} from '@element-plus/icons-vue'
import { rootDisplayName as displayName } from '../../utils/roots'
import { formatBytes, formatCount, formatDateTime } from '../../utils/format'
import { useCacheMaintenance } from '../../utils/use-cache-maintenance'

/**
 * 根目录管理：注册 / 编辑 / 删除 / 排序，并展示各根目录的缓存概况。
 * 每行提供一键「更新缓存」（增量加速）；其余维护模式在「浏览与性能」。
 */
const { t } = useI18n()

const roots = ref([])
const loading = ref(false)
// 窄窗口（含设置窗口默认宽度）改用卡片列表，避免宽表格横向滚动
const compact = useMediaQuery('(max-width: 970px)')

const dialogVisible = ref(false)
const editingId = ref(null) // null = 新增
const saving = ref(false)

const form = reactive({
  type: 'local',
  path: '',
  alias: '',
  url: '',
  username: '',
  password: '',
  writable: true
})
const testing = ref(false)
const isRemoteForm = computed(() => form.type !== 'local')

// ---------- 缓存概况 ----------
const stats = ref([])
const statsLoading = ref(false)
const statMap = computed(() => new Map(stats.value.map((s) => [s.rootId, s])))

function statOf(rootId) {
  return (
    statMap.value.get(rootId) || {
      hasCache: false,
      total: 0,
      cached: 0,
      srcBytes: 0,
      thumbBytes: 0,
      folderCount: 0,
      lastTaskAt: null
    }
  )
}

function cachePct(s) {
  return s.total ? Math.round((s.cached / s.total) * 100) : 0
}

// 表格缓存列 tooltip：原图占用 + 最近维护时间（原独立两列，避免横向溢出已合并）
function cacheTooltip(rootId) {
  const s = statOf(rootId)
  return [
    t('roots.statSrcSize', { size: formatBytes(s.srcBytes) }),
    formatDateTime(s.lastTaskAt, t('roots.neverMaintained'))
  ].join(' · ')
}

const totalMedia = computed(() => stats.value.reduce((a, s) => a + s.total, 0))
const totalCached = computed(() => stats.value.reduce((a, s) => a + s.cached, 0))
const totalSrcBytes = computed(() => stats.value.reduce((a, s) => a + s.srcBytes, 0))
const totalThumbBytes = computed(() => stats.value.reduce((a, s) => a + s.thumbBytes, 0))
const coveragePct = computed(() =>
  totalMedia.value ? Math.round((totalCached.value / totalMedia.value) * 100) : 0
)

async function loadStats() {
  statsLoading.value = true
  try {
    stats.value = (await window.api.cacheStats()) || []
  } catch {
    stats.value = []
  } finally {
    statsLoading.value = false
  }
}

// ---------- 一键更新缓存（增量加速） ----------
const {
  busy: cacheBusy,
  runningRootId: cacheRunningRootId,
  start: startCache,
  attach: attachCacheProgress,
  detach: detachCacheProgress
} = useCacheMaintenance()

function updateCache(root) {
  // 完成后刷新概况（缓存占用/覆盖率会变化）
  startCache(root, 'update', { onDone: loadStats })
}

async function loadRoots() {
  loading.value = true
  try {
    roots.value = await window.api.rootsList()
  } finally {
    loading.value = false
  }
}

function openAdd() {
  editingId.value = null
  form.type = 'local'
  form.path = ''
  form.alias = ''
  form.url = ''
  form.username = ''
  form.password = ''
  form.writable = true
  dialogVisible.value = true
}

function openEdit(root) {
  editingId.value = root.id
  form.type = root.type || 'local'
  form.path = form.type === 'local' ? root.path : ''
  form.alias = root.alias || ''
  form.url = form.type === 'local' ? '' : root.path
  form.username = root.config?.username || ''
  form.password = ''
  form.writable = root.writable == null ? true : !!root.writable
  dialogVisible.value = true
}

async function browsePath() {
  const dir = await window.api.selectDirectory()
  if (dir) form.path = dir
}

async function testConnection() {
  const path = isRemoteForm.value ? form.url.trim() : form.path.trim()
  if (!path) {
    ElMessage.warning(t('roots.needPath'))
    return
  }
  testing.value = true
  try {
    const res = await window.api.rootsTest({
      type: form.type,
      path,
      config: isRemoteForm.value ? { username: form.username.trim() } : null,
      secret: form.password
    })
    if (res?.ok) ElMessage.success(t('roots.testOk'))
    else ElMessage.error(t('roots.testFail', { message: res?.message || '' }))
  } catch (err) {
    ElMessage.error(t('roots.testFail', { message: String(err?.message ?? err) }))
  } finally {
    testing.value = false
  }
}

async function save() {
  const path = (isRemoteForm.value ? form.url : form.path).trim()
  if (!path) {
    ElMessage.warning(t('roots.needPath'))
    return
  }
  const opts = { type: form.type, writable: form.writable }
  if (isRemoteForm.value) opts.config = { url: path, username: form.username.trim() }
  // 留空表示不修改（编辑时）；新增时空则无密钥
  if (form.password) opts.secret = form.password

  saving.value = true
  try {
    if (editingId.value == null) {
      await window.api.rootsAdd(path, form.alias.trim(), opts)
      ElMessage.success(t('roots.added'))
    } else {
      await window.api.rootsUpdate(editingId.value, path, form.alias.trim(), opts)
      ElMessage.success(t('roots.updated'))
    }
    dialogVisible.value = false
    await loadRoots()
    loadStats()
  } catch (err) {
    ElMessage.error(String(err?.message ?? err))
  } finally {
    saving.value = false
  }
}

function typeLabel(type) {
  if (type === 'webdav') return 'WebDAV'
  if (type === 'smb') return 'SMB'
  return t('roots.typeLocal')
}

async function remove(root) {
  try {
    await ElMessageBox.confirm(
      t('roots.deleteConfirm', { name: displayName(root) }),
      t('roots.deleteRootTitle'),
      {
        confirmButtonText: t('common.delete'),
        cancelButtonText: t('common.cancel'),
        type: 'warning'
      }
    )
    await window.api.rootsRemove(root.id)
    ElMessage.success(t('roots.deleted'))
    await loadRoots()
    loadStats()
  } catch {
    // 用户取消
  }
}

// 上下移动排序：先在本地交换，再持久化到主进程
async function moveRoot(index, delta) {
  const target = index + delta
  if (target < 0 || target >= roots.value.length) return
  const list = [...roots.value]
  const [item] = list.splice(index, 1)
  list.splice(target, 0, item)
  roots.value = list
  try {
    await window.api.rootsReorder(list.map((r) => r.id))
    ElMessage.success(t('roots.reordered'))
  } catch {
    await loadRoots() // 失败回滚为服务器顺序
    ElMessage.error(t('common.saveFailed'))
  }
}

onMounted(() => {
  loadRoots()
  loadStats()
  attachCacheProgress()
})

onBeforeUnmount(() => {
  detachCacheProgress()
})
</script>

<template>
  <div class="page page--wide">
    <div class="page-head">
      <div>
        <h2>{{ t('settings.roots') }}</h2>
        <p class="page-desc">{{ t('roots.pageDesc') }}</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="openAdd">{{ t('roots.addRoot') }}</el-button>
    </div>

    <!-- 缓存概况 -->
    <div class="stats-head">
      <span class="stats-title">{{ t('roots.statsTitle') }}</span>
      <el-button link :icon="Refresh" :loading="statsLoading" @click="loadStats">
        {{ t('roots.statRefresh') }}
      </el-button>
    </div>
    <div class="stats-row">
      <div class="stat-card">
        <div class="stat-label">{{ t('roots.statRoots') }}</div>
        <div class="stat-value">{{ formatCount(roots.length) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">{{ t('roots.statMedia') }}</div>
        <div class="stat-value">{{ formatCount(totalMedia) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">{{ t('roots.statCoverage') }}</div>
        <div class="stat-value">{{ coveragePct }}%</div>
        <el-progress
          :percentage="coveragePct"
          :show-text="false"
          :stroke-width="6"
          class="stat-progress"
        />
      </div>
      <div class="stat-card">
        <div class="stat-label">{{ t('roots.statCacheSize') }}</div>
        <div class="stat-value">{{ formatBytes(totalThumbBytes) }}</div>
        <div class="stat-sub">
          {{ t('roots.statSrcSize', { size: formatBytes(totalSrcBytes) }) }}
        </div>
      </div>
    </div>

    <!-- 窄窗口：卡片列表（信息完整且不会横向滚动） -->
    <div v-if="compact" v-loading="loading" class="root-cards">
      <el-empty v-if="!roots.length" :description="t('roots.emptyTable')" />
      <div v-for="(row, index) in roots" :key="row.id" class="root-card">
        <div class="root-card-head">
          <el-icon :size="16" class="name-icon"><FolderOpened /></el-icon>
          <span class="root-card-name" :title="displayName(row)">{{ displayName(row) }}</span>
          <el-tag v-if="row.type && row.type !== 'local'" size="small" type="info" effect="plain">
            {{ typeLabel(row.type) }}
          </el-tag>
          <el-tag v-if="row.writable === 0" size="small" type="warning" effect="plain">
            {{ t('roots.readOnlyTag') }}
          </el-tag>
          <div class="order-cell root-card-order">
            <el-button
              link
              :icon="ArrowUp"
              :disabled="index === 0 || loading"
              :title="t('roots.moveUp')"
              :aria-label="t('roots.moveUp')"
              @click="moveRoot(index, -1)"
            />
            <el-button
              link
              :icon="ArrowDown"
              :disabled="index === roots.length - 1 || loading"
              :title="t('roots.moveDown')"
              :aria-label="t('roots.moveDown')"
              @click="moveRoot(index, 1)"
            />
          </div>
        </div>

        <p class="root-card-path" :title="row.path">{{ row.path }}</p>

        <div v-if="statOf(row.id).hasCache" class="cache-state root-card-cache">
          <div class="cache-state-row">
            <span class="cache-state-text">
              {{ formatCount(statOf(row.id).cached) }} /
              {{ formatCount(statOf(row.id).total) }}
            </span>
            <span class="cache-state-sub">{{ formatBytes(statOf(row.id).thumbBytes) }}</span>
          </div>
          <el-progress
            :percentage="cachePct(statOf(row.id))"
            :show-text="false"
            :stroke-width="5"
          />
          <div class="cache-state-sub">
            {{ t('roots.colMedia') }} {{ formatCount(statOf(row.id).total) }} ·
            {{ t('roots.statSrcSize', { size: formatBytes(statOf(row.id).srcBytes) }) }} ·
            {{ formatDateTime(statOf(row.id).lastTaskAt, t('roots.neverMaintained')) }}
          </div>
        </div>
        <el-tag v-else size="small" type="info" effect="plain">
          {{ t('roots.statNoCache') }}
        </el-tag>

        <div class="root-card-actions">
          <el-button
            size="small"
            type="primary"
            plain
            :icon="Refresh"
            :loading="cacheRunningRootId === row.id"
            :disabled="cacheBusy"
            @click="updateCache(row)"
          >
            {{ t('roots.updateCacheNow') }}
          </el-button>
          <el-button size="small" :icon="Edit" @click="openEdit(row)">
            {{ t('common.edit') }}
          </el-button>
          <el-button size="small" type="danger" plain :icon="Delete" @click="remove(row)">
            {{ t('common.delete') }}
          </el-button>
        </div>
      </div>
    </div>

    <!-- 宽窗口：表格。合并缓存/占用/维护时间列，操作改为图标按钮，避免横向溢出 -->
    <el-table v-else v-loading="loading" :data="roots" :empty-text="t('roots.emptyTable')">
      <el-table-column :label="t('roots.name')" min-width="140">
        <template #default="{ row }">
          <span class="name-cell">
            <el-icon :size="15" class="name-icon"><FolderOpened /></el-icon>
            {{ displayName(row) }}
            <el-tag v-if="row.type && row.type !== 'local'" size="small" type="info" effect="plain">
              {{ typeLabel(row.type) }}
            </el-tag>
            <el-tag v-if="row.writable === 0" size="small" type="warning" effect="plain">
              {{ t('roots.readOnlyTag') }}
            </el-tag>
          </span>
        </template>
      </el-table-column>
      <el-table-column :label="t('roots.path')" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">{{ row.path }}</template>
      </el-table-column>
      <el-table-column :label="t('roots.colCacheState')" width="170">
        <template #default="{ row }">
          <div v-if="statOf(row.id).hasCache" class="cache-state">
            <span class="cache-state-text">
              {{ formatCount(statOf(row.id).cached) }} / {{ formatCount(statOf(row.id).total) }}
            </span>
            <el-progress
              :percentage="cachePct(statOf(row.id))"
              :show-text="false"
              :stroke-width="5"
            />
            <el-tooltip :content="cacheTooltip(row.id)" placement="top">
              <span class="cache-state-sub">
                {{ formatCount(statOf(row.id).total) }} ·
                {{ formatBytes(statOf(row.id).thumbBytes) }}
              </span>
            </el-tooltip>
          </div>
          <el-tag v-else size="small" type="info" effect="plain">
            {{ t('roots.statNoCache') }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column :label="t('roots.order')" width="68" align="center">
        <template #default="{ $index }">
          <div class="order-cell">
            <el-button
              link
              :icon="ArrowUp"
              :disabled="$index === 0 || loading"
              :title="t('roots.moveUp')"
              :aria-label="t('roots.moveUp')"
              @click="moveRoot($index, -1)"
            />
            <el-button
              link
              :icon="ArrowDown"
              :disabled="$index === roots.length - 1 || loading"
              :title="t('roots.moveDown')"
              :aria-label="t('roots.moveDown')"
              @click="moveRoot($index, 1)"
            />
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="t('roots.actions')" width="132" align="center">
        <template #default="{ row }">
          <div class="row-actions">
            <el-tooltip :content="t('roots.updateCacheNow')" placement="top">
              <el-button
                link
                type="primary"
                :icon="Refresh"
                :loading="cacheRunningRootId === row.id"
                :disabled="cacheBusy"
                :aria-label="t('roots.updateCacheNow')"
                @click="updateCache(row)"
              />
            </el-tooltip>
            <el-tooltip :content="t('common.edit')" placement="top">
              <el-button
                link
                type="primary"
                :icon="Edit"
                :aria-label="t('common.edit')"
                @click="openEdit(row)"
              />
            </el-tooltip>
            <el-tooltip :content="t('common.delete')" placement="top">
              <el-button
                link
                type="danger"
                :icon="Delete"
                :aria-label="t('common.delete')"
                @click="remove(row)"
              />
            </el-tooltip>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <!-- 添加 / 编辑 弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      width="min(600px, 90vw)"
      :title="editingId == null ? t('roots.addDialogTitle') : t('roots.editDialogTitle')"
    >
      <el-form label-width="auto">
        <template v-if="!isRemoteForm">
          <el-form-item :label="t('roots.pathLabel')" required>
            <div class="path-input">
              <el-input v-model="form.path" :placeholder="t('roots.pathPlaceholder')" />
              <el-button @click="browsePath">{{ t('roots.browse') }}</el-button>
            </div>
            <p class="form-tip">{{ t('roots.pathTip') }}</p>
          </el-form-item>
        </template>

        <template v-else>
          <el-form-item :label="t('roots.pathLabelRemote')" required>
            <el-input v-model="form.url" :placeholder="t('roots.webdavPlaceholder')" />
          </el-form-item>
          <el-form-item :label="t('roots.username')">
            <el-input v-model="form.username" :placeholder="t('roots.usernamePlaceholder')" />
          </el-form-item>
          <el-form-item :label="t('roots.password')">
            <el-input
              v-model="form.password"
              type="password"
              show-password
              :placeholder="
                editingId != null ? t('roots.passwordKeep') : t('roots.passwordPlaceholder')
              "
            />
          </el-form-item>
        </template>

        <el-form-item :label="t('roots.writable')">
          <el-switch v-model="form.writable" />
          <span class="form-tip inline">{{ t('roots.writableTip') }}</span>
        </el-form-item>

        <el-form-item :label="t('roots.alias')">
          <el-input v-model="form.alias" :placeholder="t('roots.aliasPlaceholder')" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button v-if="isRemoteForm" :loading="testing" @click="testConnection">
          {{ t('roots.testConnection') }}
        </el-button>
        <el-button @click="dialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="saving" @click="save">{{ t('common.save') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
/* 缓存概况 */
.stats-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.stats-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--app-text);
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}

.stat-card {
  padding: 14px 16px;
  border: 1px solid var(--panel-border);
  border-radius: var(--radius-lg);
  background: var(--panel-bg);
}

.stat-label {
  font-size: 12px;
  color: var(--app-text-secondary);
}

.stat-value {
  margin-top: 4px;
  font-size: 22px;
  font-weight: 600;
  color: var(--app-text);
  line-height: 1.2;
}

.stat-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--app-text-secondary);
}

.stat-progress {
  margin-top: 8px;
}

.name-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.name-icon {
  color: var(--app-folder-color);
}

.cache-state {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cache-state-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.cache-state-text {
  font-size: 12px;
  color: var(--app-text-secondary);
}

.cache-state-sub {
  font-size: 11px;
  color: var(--app-text-secondary);
  line-height: 1.5;
}

/* 窄窗口卡片列表 */
.root-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 120px;
}

.root-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border: 1px solid var(--panel-border);
  border-radius: var(--radius-lg);
  background: var(--panel-bg);
}

.root-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.root-card-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  font-weight: 600;
}

.root-card-order {
  margin-left: auto;
}

.root-card-path {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--app-text-secondary);
  font-size: 12px;
}

.root-card-cache {
  gap: 6px;
}

.root-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* 表格操作列：图标按钮水平排列 */
.row-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.muted {
  color: var(--app-text-secondary);
}

.order-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
}

.path-input {
  display: flex;
  gap: 8px;
  width: 100%;
}

.form-tip {
  margin: 6px 0 0;
  color: var(--app-text-secondary);
  font-size: 12px;
}

.form-tip.inline {
  margin: 0 0 0 10px;
}
</style>
