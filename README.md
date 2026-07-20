# Codex Skin Studio（Windows）

Windows Codex 桌面皮肤设计器、皮肤库、Petdex 宠物目录和一键切换工具。

![Codex Skin Studio 图标](desktop/assets/app-icon.png)

## 功能

- **增强舞台设计器**：分别选择动态主视觉与静态回退图，配置品牌标题、副标题、徽章文案、角色位置与缩放、舞台高度和装饰效果，生成受控 `windows-stage-v1` 皮肤。
- **提示词生成皮肤**：作为独立创作页面，参考 `Fei-Away/Codex-Dream-Skin` 的纯背景与参考图约束，输入主题需求并选择已授权图片，通过本机 `codex exec` 生成结构化皮肤配置，自动保存到本地皮肤库后进入皮肤设计器继续编辑。
- **直接图片设计皮肤**：作为独立创作页面，选择动态主视觉与静态回退图，再配置布局、舞台、颜色和界面质感，不与提示词生成任务共用表单。
- **本地皮肤库**：添加、编辑、删除、预览、应用皮肤，窗口关闭后驻留托盘并持续监控 Codex renderer reload。
- **一键切换**：连接 Windows Codex 的本机 CDP 主窗口，应用新皮肤前清理旧皮肤，失败时回滚。
- **恢复原生**：移除 Studio 管理的 CSS、DOM、observer 和 timer，不修改 `app.asar`、MSIX 安装目录或官方签名。
- **GitHub 皮肤目录**：只展示能够下载并实际使用的完整皮肤。每个皮肤都有独立详情、真实皮肤预览、精确源码目录和下载按钮，不再把 GitHub 仓库封面当成皮肤截图。
- **生态工具目录**：设计器、Builder、Skill、Manager、Market、Workshop、规范与画廊统一放在“生态工具”，不会混入皮肤目录。
- **集合展开规则**：社区市场和主题集合先解析到单个完整皮肤，再逐项展示；只有仓库或工具、没有可使用皮肤包的项目不会作为皮肤卡片出现。
- **Dream Skin 详情**：重点收录 `Fei-Away/Codex-Dream-Skin` 的 Windows 实现、真实截图、运行要求、源码目录和独立下载入口。
- **HeiGe 兼容**：用户下载后导入 `theme.json + hero`，转换为 Windows CSS 运行时。
- **Builder 兼容**：用户下载后导入 `skin.json + renderer-inject.js + CSS/GIF/PNG` 增强皮肤包。
- **Codex++ 共存**：优先复用 Codex++ 已开放的 `127.0.0.1:9229`，不启动第二个 watcher 端口。
- **Petdex 目录**：直接读取 `https://petdex.dev/api/manifest`，展示网站已审核发布的在线宠物资源。
- **宠物一键切换**：校验并下载 `pet.json + spritesheet` 到 `%USERPROFILE%\.codex\pets`，更新 Codex 桌面宠物配置后重启生效。
- **宠物详情**：每个资源提供作者、格式、协议版本、Petdex 详情页和 Petdex GitHub 源码入口。
- **宠物设计器**：导入并校验完整的 Codex Pet v2 `8 × 11` 图集，逐项预览 9 个标准动作和 16 个观察方向，通过 `1536 × 2288` 尺寸、透明通道、动作帧和保留空格检查后，原子写入本地宠物库并可立即应用。
- **Codex CLI 主题**：预览并安装 Windows Terminal 配色方案；导入 `.tmTheme` 到 `%USERPROFILE%\.codex\themes` 后可在 Codex CLI 中使用 `/theme` 选择。
- **CLI 主题目录**：独立展示 TextMate 主题库、Windows Terminal 主题、实验性主题框架和 Codex CLI 源码定制项目；支持安全导入 `.tmTheme` 与 Terminal JSON，不执行第三方 PowerShell、npm 或 Rust 构建脚本。

## Windows 安装包

`v0.5.1` 提供两个 NSIS 安装包，安装向导允许选择安装目录，并自动创建桌面和开始菜单快捷方式：

```text
release/Codex-Skin-Studio-0.5.1-x64-Setup.exe
release/Codex-Skin-Studio-0.5.1-arm64-Setup.exe
```

Intel/AMD 电脑选择 `x64`，Windows on ARM 设备选择 `arm64`。安装后不需要 Node.js。首次启动时本地皮肤库为空；在“GitHub 目录”查看详情并前往源仓库下载，解压后再使用“导入”选择项目或单个皮肤包目录。

如果 Codex 没有开放 CDP，左下角会显示“等待皮肤模式”。点击“启用皮肤模式”并确认后，Studio 会关闭并以仅监听 `127.0.0.1:9229` 的调试参数重新启动 Codex。

> 安装包当前未使用商业代码签名证书。Windows SmartScreen 可能显示未知发布者，但安装器不会修改 `Program Files\WindowsApps` 或 Codex 的 `app.asar`。

## 使用流程

1. 运行与系统架构对应的 `Codex-Skin-Studio-0.5.1-*-Setup.exe` 并完成安装。
2. 从“GitHub 目录”进入皮肤详情并前往下载，或进入创作区的“皮肤设计器”直接添加图片新建皮肤。
3. 需要 Codex 辅助创作时，进入独立的“Codex 生成”页面填写主题需求、选择参考图并确认素材权利，生成后再进入皮肤设计器微调。
4. 自定义宠物从“宠物设计器”导入完整 v2 图集；单张角色图不能直接作为完整动画宠物保存。
5. 下载并解压后，通过“本地皮肤 → 导入”加入本地库。
6. 点击“应用”。Builder 皮肤包含 renderer 脚本，首次应用会显示信任确认。
7. 点击“恢复原生”移除当前皮肤。
8. 关闭主窗口后程序留在系统托盘；从托盘菜单可重新打开、恢复原生或退出。

## 是否需要云服务

皮肤目录不需要自建云服务，预览和下载直接指向 GitHub。Petdex 宠物使用 Petdex 现有公开目录与对象存储，应用本身无需额外部署后端，也不把第三方资源内置到 EXE。

只有准备实现统一上架审核、作者后台、版本更新通知、评分、收藏、下载统计或自建 CDN 时，才需要增加云端 catalog 服务。本地 manifest 与运行时已经与目录 UI 分离，后续可以替换目录数据源而不改 CDP 注入层。

## 窗口适配

- 主内容最大宽度为 `1500px`，全屏时不会把卡片和详情文字无限拉宽。
- 窗口宽度低于 `1080px` 时侧栏折叠为图标导航。
- 设计器可用宽度低于 `960px` 时改为单列，预览移动到表单上方。
- 低高度窗口取消 sticky 预览并压缩详情主图。
- 皮肤 CSS 使用相对布局和稳定面板透明度，避免把固定像素尺寸写进 Codex 主窗口。

## 本地数据

```text
%APPDATA%\Codex Skin Studio\skins\
%APPDATA%\Codex Skin Studio\runtime-state.json
%USERPROFILE%\.codex\pets\
%USERPROFILE%\.codex\config.toml
```

导入过程会复制皮肤到本地库，拒绝 manifest 路径越界和符号链接。设计器 renderer 开启 `contextIsolation` 与 sandbox，不拥有 Node.js 或任意文件访问权限；文件选择、保存和 CDP 操作均通过主进程白名单 IPC。

## 开发与构建

要求 Node.js 20 或更高版本：

```powershell
npm install
npm run icon:build
npm start
npm run build:win
```

主要模块：

- [Electron 主进程](electron/main.mjs)
- [Windows CDP 运行时](src/windows/runtime.mjs)
- [Windows 皮肤库](src/windows/library.mjs)
- [Petdex 服务与本地宠物库](src/windows/petdex.mjs)
- [皮肤载荷适配](src/windows/payload.mjs)
- [设计器界面](desktop/index.html)
- [Windows 架构说明](docs/windows-runtime.md)

开发过程中的测试文件、测试文档、测试代码与测试产物必须在验证完成后删除，具体规则见 [AGENTS.md](AGENTS.md)。
