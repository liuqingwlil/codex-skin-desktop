# 两个项目的分析与 Windows 统一方案

## 结论

两个项目原本都只正式支持 macOS，但使用同一条安全边界：通过只监听本机回环地址的 CDP 注入 renderer，不修改 `app.asar`、官方二进制或应用签名。Windows Studio 保留这条边界，替换了 zsh、`.command`、`open` 和 macOS Bundle 查找部分。

| 维度 | HeiGe Codex Skin Studio | Codex Skin Builder |
| --- | --- | --- |
| 主要定位 | 一个 Studio 管理多份轻量主题 | 为每个高定皮肤生成独立完整包 |
| 清单 | `theme.json` | `skin.json` |
| 视觉载荷 | hero 图片 + 颜色 + 可选文案 | CSS + renderer JS + GIF/PNG |
| 切换粒度 | 页面内替换 CSS，可即时热切换 | 停止旧 watcher，再启动新包 watcher |
| 生命周期 | `apply` / `pause` | `install` / `activate` / `deactivate` / `verify` |
| 持久运行 | Codex reload 后需重新 apply | watcher 监听 reload 并重新注入 |
| 默认端口 | `9341` | `9335`，每包可配置 |
| 状态隔离 | Studio 级目录 | 每个皮肤包独立状态目录 |
| Codex 应用发现 | 当前脚本硬编码 `/Applications/ChatGPT.app` | 按 Bundle ID `com.openai.codex` 查找，兼容 `ChatGPT.app` / `Codex.app` |

## 不能直接合并的部分

HeiGe 的菜单条目本质是 CSS 载荷，适合同一注入器内热切换。Builder 包可能修改基础主题配置、注入自定义 DOM，并运行自己的 watcher，不能安全地压缩成一条 HeiGe 菜单 CSS。反方向把每个 HeiGe 主题包装成独立 Builder 包，也会丢掉 Studio 的即时切换优势。

Windows 统一层采用导入 adapter，而不是执行上游的 macOS 生命周期脚本：

```text
theme.json ── 转换图片/颜色 ── windows-css-v1 ─┐
                                               ├─ Windows CDP runtime
skin.json  ── 复制可信包 ───── builder-package-v1 ┘
```

HeiGe 转换结果不执行上游 JavaScript。Builder 保留 CSS、renderer JS、GIF 与 PNG，应用前要求用户确认信任。

## ID 与冲突处理

- HeiGe：`heige-<theme-id>`
- Builder：`builder-<skin-id>`

前缀避免两个项目使用相同 slug 时互相覆盖，也符合 Windows 目录名约束。重复导入同一 ID 时原子替换本地副本。

## 切换事务

1. 从本地皮肤库读取目标 manifest 并组装完整载荷。
2. 探测 `127.0.0.1` CDP 主窗口 target。
3. 在 renderer 内调用 Studio 或 Builder 的 cleanup。
4. 注入新 CSS/renderer 载荷并设置 Studio marker。
5. 新注入失败时重新注入旧载荷。
6. 成功后原子写入 `runtime-state.json` 并启动 watcher。
7. Codex reload 导致 marker 消失时自动重新注入。

Windows Studio 不执行 `.command`/zsh 生命周期脚本，也不修改 Builder 的 `config.toml` 基础主题配置。

## 运行风险对比

- Windows Studio 必须保持托盘进程运行，才能在 Codex reload 后重新注入。
- Builder renderer 依赖 Codex DOM 结构，官方更新后仍需视觉回归验证。
- Builder GIF 会扩大首次 CDP 载荷，首次应用可能比 CSS 皮肤慢。
- 如果 Codex++ 已开放 `9229`，Studio 复用端口；两边都可连接，但应避免同时运行多个皮肤脚本。

## 对上游的后续建议

HeiGe 可以在 manifest 中增加与平台无关的 appearance 字段，避免 Windows 导入器补默认值。Builder 可以在 `skin.json` 中显式声明 renderer、CSS 和 cleanup state key，不再依赖文件名与占位符约定。

长期可由两个项目共同采用一个最小的 `management` 扩展字段，但不应替换各自现有的视觉 manifest。
