# Imagin

<p align="center">
  <strong>Explore your images. Find your inspiration.</strong>
  <br />
  一个以视觉浏览为核心的本地与远程图片浏览器。
  <br />
  不必先整理素材，也不必知道图片在哪里；打开目录，开始探索。
</p>

<p align="center">
  <a href="https://github.com/BUGJI/image_browser/releases">下载 Imagin</a>
  ·
  <a href="#功能特性">功能介绍</a>
  ·
  <a href="docs/ARCHITECTURE.md">架构文档</a>
  ·
  <a href="#参与开发">参与开发</a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/v/release/BUGJI/image_browser?sort=semver&label=version" alt="version" />
  <img src="https://img.shields.io/badge/license-MIT-green" alt="license" />
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey" alt="platform" />
  <img src="https://img.shields.io/badge/Electron-43-47848F?logo=electron&logoColor=white" alt="Electron" />
  <a href="https://github.com/BUGJI/image_browser/actions/workflows/ci.yml"><img src="https://github.com/BUGJI/image_browser/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/1b64fb06-1304-4109-9ead-af36896bbba0" alt="Imagin 主界面" width="820" />
</p>

---

## 为什么是 Imagin？

很多图片工具围绕「整理」和「搜索」设计：先建立素材库、添加分类，再通过关键词找到目标。

但有时，我们并不知道自己要找什么，只是想浏览已有的图片，看看其中有什么值得保存、参考或继续探索的内容。

Imagin 希望让这件事变得简单：

- **打开即可探索**：添加一个目录，就能浏览其中及其子目录的图片，不需要预先导入或整理。
- **让浏览保持连续**：瀑布流与矩形网格可随时切换，虚拟滚动帮助应对大量图片。
- **本地与远程并存**：统一浏览多个本地目录和 WebDAV 根目录。
- **从浏览中发现**：通过文件名、可选 OCR 和实验性的语义搜索，逐步缩小范围。

Imagin 更关注图片的发现与浏览体验。收藏、标签和搜索是辅助探索的工具，而不是使用它的前置条件。

## 功能特性

### 探索与浏览

- **多根目录**：添加多个本地目录或 WebDAV 远程根目录，支持别名、排序、路径校验、去重与只读标记。
- **递归目录浏览**：目录树支持实时扫描、进度显示、中止操作、文件夹过滤搜索和展开状态记忆。
- **两种浏览布局**：瀑布流与矩形网格自由切换，支持虚拟滚动和密度调节，并记忆上次缩放值。
- **视频浏览**：支持 WebM，可作为动图预览，也可使用原生视频控件播放。
- **缩略图缓存**：每个根目录独立缓存，支持增量扫描、全量重建、复用已有缓存和清理过期缓存；扫描与缩略图生成在 Worker 线程执行。

### 搜索与发现

- **文件名搜索**：跨根目录搜索，支持 `*` 和 `?` 通配符。
- **图内文字搜索（可选 OCR）**：将 OCR 命中合并到搜索结果，文件名匹配优先，并为图内文字命中添加标记。
- **AI 语义搜索（实验性）**：支持 OpenAI 兼容接口，可用自然语言描述检索图片。该功能默认隐藏，需要先建立向量索引，并在开发者选项中开启。

### 收藏与整理

- **收藏**：按根目录独立管理，可从目录树快捷进入，也可关闭此功能。
- **标签**：为图片添加标签，支持新建、重命名、删除和合并；可在灯箱中直接编辑。
- **快速复制**：单击图片卡片即可复制原文件或图片内容，复制模式可选。

### 查看与个性化

- **灯箱**：支持图片切换、滚轮缩放、拖拽平移、双击复位和缩放上限设置。
- **快捷键**：复制原文件和复制图片的组合键均可自定义。
- **动图控制**：GIF / WebM 的播放方式可设置为悬停播放、全部播放或不播放；首帧海报来源可配置。
- **卡片外观**：文件名、格式角标、收藏按钮和 OCR 标记可分别设置为隐藏、悬停显示或始终显示。
- **主题与布局**：亮色、暗色和纯黑主题；支持调整顶栏样式、侧栏布局、动画、滚动预加载和缩略图尺寸。
- **系统集成**：系统托盘常驻、通知中心、多语言切换，以及 GitHub Releases 更新提醒。

## 下载与安装

前往 **[GitHub Releases](https://github.com/BUGJI/image_browser/releases)** 获取最新版本。

| 平台 | 发布状态 | 说明 |
| --- | --- | --- |
| Windows | 提供安装包 | `image-browser-<version>-setup.exe`，NSIS 安装包 |
| Linux | 暂未提供预构建包 | 可自行运行 `npm run build:linux` 构建 AppImage / deb |
| macOS | 暂未提供预构建包 | 可在 macOS 上运行 `npm run build:mac` 构建 dmg |

Windows 绿色版可使用 `npm run build:win:zip` 自行打包。

## 快速上手

1. **添加根目录**：进入「设置 → 根目录 → 添加」，选择本地目录，或添加 WebDAV 远程根目录。
2. **开始浏览**：切换根目录，在左侧目录树选择文件夹；右侧会展示该文件夹及其所有子文件夹中的图片。
3. **切换布局**：使用顶栏在瀑布流和矩形网格之间切换。
4. **搜索图片**：在右上角输入文件名，支持 `*` / `?` 通配符；按回车搜索，清空输入退出搜索。
5. **查看原图**：点击图片进入灯箱，使用方向键切换、滚轮缩放或翻页，按 `Esc` 关闭。
6. **复制与收藏**：在灯箱中使用 `Ctrl+C` 复制原文件、`Ctrl+Shift+C` 复制图片；也可以收藏图片或为其添加标签。

> 快捷键可在设置中自定义。开启「快速复制」后，也可以单击卡片直接复制。

## OCR 组件

OCR 图内文字搜索为可选功能。OCR 模型随应用包内置，体积较大的 ONNX Runtime 运行时组件可在「设置 → 图内文字搜索 → 运行时组件」中下载或本地导入，也可以随时删除。未安装运行时组件不影响基础浏览功能。

## 参与开发

### 环境要求

- Node.js 22.5+（使用内置 `node:sqlite`）
- npm 10+
- OCR 开发依赖为可选项；运行时组件可在应用内按需管理。

### 本地运行

```bash
npm install
npm run dev
```

### 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发模式 |
| `npm run start` | 预览已构建产物 |
| `npm run build` | 构建产物到 `out/` |
| `npm run build:win` | 构建 Windows NSIS 安装包 |
| `npm run build:win:zip` | 构建 Windows x64 绿色版 |
| `npm run build:mac` | 构建 macOS dmg（需在 macOS 上执行） |
| `npm run build:linux` | 构建 Linux AppImage / deb |
| `npm run build:ocr-addon` | 生成 Windows x64 OCR 运行时组件包 |
| `npm run lint` | 执行 ESLint 检查 |
| `npm run format:check` | 检查 Prettier 格式 |
| `npm run format` | 自动格式化代码 |

打包前请替换 `build/icon.png` 及各平台正式图标。

项目使用 Electron、Vue 3、Vite、Pinia、Element Plus、vue-i18n 和 `node:sqlite`。模块划分、IPC 与数据层设计见 **[架构文档](docs/ARCHITECTURE.md)**。

## 已知限制

- **图片格式**：JPG / JPEG / PNG / GIF / WebP / BMP / TIFF 可索引浏览；WebM 视频可播放。缩略图解码依赖 JS/WASM 解码器，个别格式（如 BMP / TIFF）可能回退为原图显示。
- **更新方式**：更新检测通过 GitHub Releases 比对版本，发现新版本后跳转下载页；目前未启用静默自动更新。
- **AI 语义搜索**：实验性功能，默认隐藏，检索前需要建立向量索引。

## 社区与反馈

欢迎通过 GitHub Issues 反馈问题、提出建议或参与讨论。

QQ 交流群：[1064353699](https://qm.qq.com/q/bI7nX30tFK)

## License

[MIT](LICENSE)

第三方组件（包括随包分发的 `image_compressor.exe` 等）的来源与许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
