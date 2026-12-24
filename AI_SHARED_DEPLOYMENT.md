# 共享 AI 后台部署

[打开例 5-1](https://syzhaoln-stack.github.io/projection-master/?mode=compound&model=textbook51&stage=3&face=1&ai=1)。GitHub Pages 托管教材。Cloudflare Pages 提供主入口，通过 [Service binding](https://developers.cloudflare.com/pages/functions/bindings/#service-bindings) 把请求交给现有的 Cloudflare Worker。备用入口直接访问这个 Worker。两个入口共用一份配额和一个后台密钥。访客默认使用站点的额度，无需填写密钥。没有配置公开服务地址的本地构建继续使用个人模式。

## 课堂遇到连接故障时

| 页面反馈 | 可以做的操作 |
| --- | --- |
| 暂时无法连接 | 点“重新连接”只检查服务，不发送问题。点“查看本步提示”可直接阅读当前任务和已知条件。 |
| 这次没有收到回复 | 草稿和课堂步骤保留。点“重新发送”会发起一次新请求。服务不会自动重发对话。 |
| 附图过大或响应超时 | 点“仅发文字”取消当前截图和上传图片，保留本步资料、问题和对话。需要重新附图时请再勾选或上传。 |
| 达到次数上限 | 等发送按钮显示的时间过去，再主动发送。 |
| 站点账户不可用 | 由网站维护者在服务商后台核对授权及余额。学生无需提供自己的密钥。 |

打开助教时只发就绪检查。首次检查出现网络故障时，网页会同时检查主入口和备用入口，使用先就绪的地址。提问只向选定入口发送一次。就绪表示站点已配置密钥且能访问配额存储，实际问答仍取决于上游服务。请求失败时，浏览器只采纳约定的 `X-Tutor-Error` 类别及有效的 `Retry-After` 秒数，忽略上游错误正文。

## 更新正式服务

1. 使用获授权的 Cloudflare 账户运行 Wrangler。正式参数写在 `wrangler.ai.jsonc`。先检查正式来源和限额，再发布 API。

   ```powershell
   node --test tests/ai-pages-relay.test.mjs tests/ai-shared-backend.test.mjs tests/ai-shared-runtime.test.mjs tests/ai-edit-protocol.test.mjs tests/ai-model-assistant.test.mjs
   node node_modules/wrangler/bin/wrangler.js deploy --dry-run --config wrangler.ai.jsonc
   node node_modules/wrangler/bin/wrangler.js deploy --config wrangler.ai.jsonc --keep-vars
   ```

2. 已有密钥随 Worker 继续使用。首次配置或轮换时，由所有者在 Cloudflare 的 `projection-master-ai` 设置中把 `DEEPSEEK_API_KEY` 设为 Secret。不要把真实密钥写进项目、前端环境变量、聊天或命令行。参见 [Cloudflare 的 Secret 配置说明](https://developers.cloudflare.com/workers/configuration/secrets/)。

3. 只有修改了 `pages-ai` 时才需重新部署入口。Wrangler 需要 Pages 部署权限。以下命令在临时目录中仅准备配置和入口脚本，避免读到教材构建生成的 `.wrangler/deploy/config.json`。入口绑定 `projection-master-ai`，无需在 Pages 项目保存模型密钥。

   ```powershell
   $entry = Join-Path ([IO.Path]::GetTempPath()) ("tutor-pages-" + [guid]::NewGuid())
   $wrangler = (Resolve-Path node_modules/wrangler/bin/wrangler.js).Path
   New-Item -ItemType Directory -Path "$entry/public" -Force | Out-Null
   Copy-Item -LiteralPath pages-ai/wrangler.jsonc -Destination $entry
   Copy-Item -LiteralPath pages-ai/public/_worker.js -Destination "$entry/public"
   Push-Location $entry
   try {
     node $wrangler pages deploy public --project-name projection-master-classroom-ai --branch main
   } finally {
     Pop-Location
   }
   ```

4. 构建 GitHub Pages 时只传公开服务地址。

   ```powershell
   $env:VITE_AI_PROXY_URL = 'https://projection-master-classroom-ai.pages.dev'
   $env:VITE_AI_BACKUP_URL = 'https://projection-master-ai.syzhaoln-stack.workers.dev'
   npm.cmd run build
   ```

5. 在本地预览静态产物，运行以下浏览器测试。两个脚本都会拦截 AI 请求。将地址改成实际的预览地址。

   ```powershell
   python tools/verify-tutor.py --base http://127.0.0.1:5187/
   python tools/verify-tutor-recovery.py --dual --base http://127.0.0.1:5187/
   ```

6. 将 `dist/client` 发布到 `gh-pages`。保留原有课堂存档、先前版本正在使用的静态资源和 `.nojekyll`。公开页面需分别检查 `/api/ai/status` 和实际问答。真实问答会消耗共享额度和模型费用。

## 接口约定

| 接口 | 请求 | 响应 |
| --- | --- | --- |
| `GET /api/ai/status` | 无 Authorization、无密钥 | `{ready, model:"deepseek-flash", mode:"shared", limits:{perMinute:3,perDay:20}}` |
| `POST /api/ai/chat` | 现有 `model/messages/stream/thinking/response_format/max_tokens` 格式。不发 Authorization | 兼容 `choices[0].message.content` 的 JSON completion |

服务端固定访问 `https://api.deepseek.com/chat/completions`，固定 `deepseek-flash`，关闭流式和思考，要求 JSON 输出，最多 4096 输出 token。客户端不能传递其他地址、工具、自己的 key 或放大输出上限。跳转使用 `manual` 并拒绝任何非 2xx 响应，服务器密钥不会跟随重定向。错误仅返回本地的通用中文提示，不回传上游错误正文、请求或凭证。

每次请求最多 10 条消息（首条 system、末条 user）。单条文本最多 65,536 字符，合计 131,072 字符。仅最后一条 user 可附图，最多 6 张 PNG/JPEG/GIF/WebP 内嵌图片，验证 MIME 与文件头。单张 data URL 最多 12 MiB 字符、总计 24 MiB 字符。整个请求最多 26 MiB。远程图片地址、SVG 和工具调用不接收。上游等待上限 45 秒。

## 共享额度和隐私

正式部署每 IP 每分钟 3 次、每日 20 次，全站每日 100 次。分钟按固定分钟窗口计算，每日在 **UTC 00:00（北京时间 08:00）** 重置。可在独立 Wrangler 配置调整 `AI_IP_PER_MINUTE`、`AI_IP_PER_DAY`、`AI_GLOBAL_PER_DAY`。这些是请求次数上限，不是货币预算。每次调用还受输入大小和 4096 输出 token 上限约束。

所有调用先通过同一个 SQLite Durable Object 的事务持久预占额度，再请求 DeepSeek。失败或取消的上游请求仍计一次。多实例、并发或 Worker 重启不会清空当日计数。缺失 secret、缺失 DO、存储故障或配置错误时停止转发，不回退到无限制代理。超过额度返回 429 和 Retry-After。就绪检查不调用 DeepSeek、不消耗共享请求额度。

额度标识来自 Cloudflare 提供的 `CF-Connecting-IP`，存储中只保留地址的 SHA-256 摘要和计数，不保存原始 IP、问题、图片或密钥。摘要用于限流，不是不可逆匿名化保证。程序不记录提示词，Worker observability 默认关闭。旧日计数由 alarm 清理。

正式服务允许同源和 `https://syzhaoln-stack.github.io`。本地启动器另行加入端口 5186 的两个回环地址。**CORS 不是身份认证**，其他客户端可以伪造 Origin。匿名服务仍可能被他人消耗共享额度，同一公网 IP 下的访客也共享 IP 额度。持久的全站额度用于限制模型调用总量。它不构成 Cloudflare 全部网络/计算费用的硬预算。扩大开放范围前按实际使用量评估额度，必要时再增加登录或人机验证。

## 可选的本机临时共享

仅在开发机上做临时演示时使用本节工具。启动器从项目目录以外的文件读取专用密钥。电脑需要保持联网，重新启动后临时域名会改变。正式网页使用另行部署的 Worker。[Cloudflare Quick Tunnels 官方说明](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

在项目目录启动：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local-shared.ps1
```

也可用 `-KeyFile '其他项目外密钥文件路径'` 替换默认文件。启动器在后台运行，不弹出终端窗口。首次从 Cloudflare 官方 GitHub Release 下载固定的 Windows x64 `2026.10.1` 便携工具到 ignored `.cache/local-shared`，并按官方发布 API 已核验的 SHA-256 校验；不安装系统服务或设置自动启动。固定版本与校验值写在启动器中，重新启动不依赖 GitHub API 剩余额度。

启动器只在进程内读取密钥，再写入 ignored `.wrangler/local-shared/private/.dev.vars`，Windows 目录权限限定当前用户。该目录中的临时配置只引用原来的后台源文件，不包含静态资产。`.dev.vars` 是 Wrangler 官方支持的本地 secret 方式，不能提交到 Git。[本地 secret 配置](https://developers.cloudflare.com/workers/configuration/secrets/)

Worker、调试端口和网关均只绑定 `127.0.0.1`。临时隧道只连接网关；网关只放行两个精确路径 `/api/ai/status`、`/api/ai/chat`，其他路径、文件和 WebSocket 升级均拒绝。网关沿用配置中的精确网页 Origin 白名单，后台继续校验载荷、官方上游、Cloudflare IP 和持久配额；不建立绕过限额的第二套代理。网关在读取正文前限制最多 4 个在途请求；正文超过 30 秒会终止读取并释放名额。

查看 `.wrangler/local-shared/status.json`：`status: "running"`、`publicUrl`、`proxyUrl` 和进程号表示公网状态端点已确认 `ready:true`。状态文件不包含密钥。若 Node 的本机 DNS 无法解析新域名，启动器会用遵循本机 HTTP 代理设置的 PowerShell 做同一个公网只读探测。这个检查不请求 DeepSeek，**不能证明真实密钥余额或一次对话成功**。发布前把 `proxyUrl` 作为 `VITE_AI_PROXY_URL` 构建前端；每次临时域名变化后，需要重新构建并发布网页。

停止与重启：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local-shared.ps1 -Stop
# 等 status.json 变为 stopped 后，用上面的启动命令重新运行。
```

停止入口让启动器关闭隧道、网关和本次启动的 Worker 子进程，然后删除临时 `.dev.vars`。配额数据库保留在 ignored `.wrangler/local-shared/state`，重启不重置当天限额。不要通过删除该目录重置额度。若电脑断电或强制结束进程，正常清理无法执行；再次启动会在同一私有目录覆盖临时 secret，正常停止会删除它。原项目外密钥文件始终保留。
