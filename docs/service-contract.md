# Skin 服务设计

## 当前 0.4 目录模式

桌面 EXE 当前不依赖云服务，也不内置第三方皮肤包。目录只保存 GitHub 来源元数据和远程预览 URL，“查看源码”和“前往下载”直接打开对应 GitHub 地址；用户下载并解压后，再由本地导入器复制到 `%APPDATA%\Codex Skin Studio\skins`。

这一模式不需要账号、后端数据库、对象存储或 CDN。后续只有在需要统一上架、审核、版本通知、评分、收藏、下载统计或撤回机制时，才启用下述远程 catalog 设计。

Petdex 宠物目录复用 `petdex.dev` 已有服务，不需要为本应用再建一套云服务。应用只读取公开 manifest 和资源文件，不使用登录、点赞、上传或管理接口；资源详情按钮跳转 Petdex 网站，项目源码按钮跳转 `crafter-station/petdex`。

## 本机控制面

当前服务只绑定 `127.0.0.1`。API 版本固定在 `/api/v1`，本机 Web 控制台与 CLI 共享 registry、状态存储和切换事务。

### 读取目录

`GET /api/v1/skins`

```json
{
  "skins": [
    {
      "id": "heige:miku-488137",
      "sourceId": "miku-488137",
      "kind": "heige-theme",
      "name": "Miku 488137",
      "description": "...",
      "version": null,
      "author": null,
      "platforms": ["macos"],
      "previewUrl": "/api/v1/skins/heige%3Amiku-488137/preview"
    }
  ],
  "warnings": []
}
```

### 读取状态

`GET /api/v1/state`

状态包含单调递增的 `revision`、`activeSkinId`、`status` 和最后一次切换结果。它表示 Hub 的控制面状态，不冒充 renderer 的实时探测结果。

### 切换

`POST /api/v1/switch`

```json
{ "skinId": "package:codex-monthly-salary-cat-skin" }
```

`skinId: null` 表示恢复原生外观。写请求必须满足：

- `Origin` 与本机服务地址完全相同；
- `X-Codex-Skin-Token` 与当前页面会话令牌一致；
- JSON body 小于 16 KiB。

服务不会设置宽松 CORS 响应，也禁止 iframe 嵌入。

## 后续远程 catalog

远程 skin 服务应是数据面，不直接获得本机脚本执行权限。建议分成三个阶段：

```text
remote catalog -> download + SHA-256 verify -> local install approval -> local registry -> switch
```

远程 catalog 的条目至少应包含：

```json
{
  "schemaVersion": 1,
  "id": "publisher/skin-id",
  "name": "Skin Name",
  "version": "1.2.0",
  "platforms": ["macos"],
  "runtime": "codex-skin-package-v1",
  "preview": { "url": "https://cdn.example/preview.webp", "sha256": "..." },
  "package": { "url": "https://cdn.example/skin.zip", "sha256": "...", "size": 123456 }
}
```

安全边界：

- 远程 ID 不能直接成为本机执行路径。
- 下载后必须校验固定 SHA-256 和解包大小/文件数上限。
- 拒绝绝对路径、`..`、符号链接逃逸和清单外可执行入口。
- 安装与升级必须由用户在本机明确确认；浏览 catalog 不授权执行脚本。
- 发布服务负责签名、撤回和版本元数据，本机 Hub 负责执行与回滚。
- 预览资源与可执行包分别校验，不把远程 HTML 注入控制台。

当前 registry 与切换事务已经独立于 UI，可在增加 catalog/install 模块后保持 API ID 和本地适配器不变。
