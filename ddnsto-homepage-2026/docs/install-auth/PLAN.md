# 官网安装扫码：统一认证契约

官网保持纯静态；扫码统一使用现有 little-pony 和 ddns-mgr。原官网 Node 隔离服务、systemd 部署器、专用 16209 端口与部署文档已删除。工作区官网发布恢复静态构建和同步。

## 用户行为

每次打开安装命令或令牌弹窗均生成新二维码。控制台已登录 A、官网扫码 B 时，官网返回 B 的安装令牌，控制台和 SSO 浏览器登录不变。网页只保存当前操作的临时证明和最终令牌到内存，关闭、取消、换入口或离开时清理；不轮换设备令牌。

## 实现与协议

浏览器 → 同域 `/api/auth/install-scan/`（ddns-mgr）→ `/wechat/oauth/install-scan/`（little-pony）。现有微信回调识别专用扫码操作并完成身份绑定，不走旧登录 Cookie 或 longpoll 令牌广播。

所有接口为 POST JSON、禁止缓存。浏览器请求 `credentials: omit` 并携带 `X-Install-Request: 1`；业务后端校验来源。操作的 `proof` 是浏览器生成的 32 字节随机值（64 位十六进制），仅通过请求体传输，SSO 数据库只保存 SHA256 摘要。

| 动作      | 浏览器请求字段 | 返回                                                |
| --------- | -------------- | --------------------------------------------------- |
| `start/`  | `proof`        | `id`、微信二维码内容 `image`                        |
| `status/` | `id`、`proof`  | `status: pending/ready`，不含账号令牌               |
| `redeem/` | `id`、`proof`  | `[{id, token}]`，身份来自扫码操作而非当前控制台用户 |
| `cancel/` | `id`、`proof`  | `{}`，撤销操作并清除账号关联                        |

SSO 使用 InstallScan 数据表，包含独立 OAuth state、证明摘要、账号关联和有效期，支持现有服务多 worker 共享。每轮有效期 240 秒，前端等待上限 190 秒；兑换后同一 ID/证明可在 30 秒内重试，解决响应丢失；取消后立即不可兑换。状态查询每秒一次。每次创建时清理超过一天的过期记录，未到期且未取消的操作最多 1000 条。

业务后端与 SSO 通过仅服务端可见的 `X-Install-Server` 认证。该值不得复用前端可见的旧 KSERVERAUTH 值。SSO 将已绑定账号通过认证的兑换响应交给业务后端，业务后端复用 Player 同步后返回设备令牌；无需增加另一套业务回调地址。失效/取消/证明错误返回 410；尚未扫码时兑换返回 409；容量达到上限返回 429；密钥未配置时业务入口返回 503。

## 更新现有后端

1. little-pony 和 ddns-mgr 设置相同的 `INSTALL_SCAN_SERVER_SECRET`，至少 32 个随机字符；空值默认关闭此功能。通过环境或现有私有配置注入，不写入源码。compose-v2 已加入环境变量转发。
2. ddns-mgr 设置 `INSTALL_SCAN_SSO_ORIGIN` 为对应环境的真实 SSO HTTPS origin。生产通常为 `https://sso.ddnsto.com`，测试使用独立测试 origin 和独立密钥，不能因官网测试构建而自动假定账号环境已切换。
3. 在 little-pony 执行 `python manage.py migrate wechat_login`，应用 `0011_installscan`；更新并重启现有 SSO 与业务后端。业务后端没有新增表。
4. 验证既有官网 `/api/` 路由覆盖新接口，再发布官网静态产物。没有新增官网进程、Node 运行时要求或专用反向代理。

兼容回滚保留旧控制台登录接口；只回滚官网到独立服务版本会重新依赖已取消的专用接口，因此应回滚到关闭安装扫码的静态版本或同时保持本协议兼容，不能只回滚半条认证链路。新表可保留，不需要破坏性反向迁移。

## 本地开发与验证

```sh
INSTALL_AUTH_CHECK=1 INSTALL_AUTH_API_ORIGIN=https://web.ddnsto.com npm run dev -- --host 0.0.0.0 --port 16206 --ignore-lock
```

本地开发代理只转发本协议的四个接口，丢弃浏览器 Cookie 与上游 Set-Cookie。仅在对应环境后端完成更新后才能真人联调。诊断页 `/__install-auth/` 只用于开发，不进入静态产物。普通静态 preview 不提供业务 API。

官网：`npm run validate`、`npm run test:e2e`、`npx playwright test --config playwright.auth.config.ts`。

后端回归：little-pony 的 `src/tests/test_wechat_login/test_install_scan.py` 及原扫码/换绑测试；ddns-mgr 的 `tests/test_install_scan.py` 及原 signal_login 测试。隔离 SSO 测试使用 `PYTHONPATH="$PWD:$PWD/tests" python -m pytest tests/test_wechat_login/test_install_scan.py --ds=install_scan_settings`；业务后端使用既有 `--ds=tests.test_transport_catalog.product_settings`。

上线验收仍需真人连续扫码、A/B 账号隔离、首次用户、取消/过期、网络重试及微信内长按识别。自动化 mock 微信 OAuth 不代表真人微信验证通过。
