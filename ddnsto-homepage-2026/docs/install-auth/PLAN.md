# 官网安装扫码：统一认证契约

官网保持纯静态；扫码统一使用现有 little-pony 和 ddns-mgr。原官网 Node 隔离服务、systemd 部署器、专用 16209 端口与部署文档已删除。工作区官网发布恢复静态构建和同步。

## 用户行为

每次打开安装命令或令牌弹窗均生成新二维码。未注册微信完成授权后自动注册并取得设备令牌；已有账号沿用原账号与令牌，无需先到控制台注册。控制台已登录 A、官网扫码 B 时，官网返回 B 的安装令牌，控制台和 SSO 浏览器登录不变。网页只保存当前操作的临时证明和最终令牌到内存，关闭、取消、换入口或离开时清理；不轮换设备令牌。

## 实现与协议

浏览器或 GUI → `/api/auth/install-scan/`（ddns-mgr）→ `/wechat/oauth/login/sso/`（little-pony，`from=ddnsto`）。管理端用 `install_` 前缀的状态标识区分安装授权，经受信任的 `/api/signal_login/` 回调关联账号，不走浏览器 Cookie 或 longpoll 令牌广播。与路由器绑定扫码共用 SSO 注册和 Player 同步逻辑，保持安装授权独立的 start/status/redeem/cancel 契约。

所有接口为 POST JSON、禁止缓存。浏览器请求 `credentials: omit` 并携带 `X-Install-Request: 1`；业务后端校验来源。操作的 `proof` 是浏览器生成的 32 字节随机值（64 位十六进制），仅通过请求体传输，管理端数据库只保存 SHA256 摘要。

| 动作      | 浏览器请求字段 | 返回                                                |
| --------- | -------------- | --------------------------------------------------- |
| `start/`  | `proof`        | `id`、微信二维码内容 `image`                        |
| `status/` | `id`、`proof`  | `status: pending/ready`，不含账号令牌               |
| `redeem/` | `id`、`proof`  | `[{id, token}]`，身份来自扫码操作而非当前控制台用户 |
| `cancel/` | `id`、`proof`  | `{}`，撤销操作并清除账号关联                        |

管理端使用 InstallScanGrant 数据表，包含独立回调 state、证明摘要、账号关联和有效期，支持现有服务多 worker 共享。每轮有效期 240 秒，前端等待上限 190 秒；兑换后同一 ID/证明可在 30 秒内重试，解决响应丢失；取消后立即不可兑换。状态查询每秒一次。每次创建时清理超过一天的过期记录，未到期且未取消的操作最多 1000 条。

管理端复用通用 SSO 的服务端认证回调，将验证过的微信身份同步为 Player。昵称缺失不影响注册；重复回调与重复兑换不会新建账号或轮换设备令牌。状态与兑换仅信任当前扫码操作及 proof，不能用控制台已登录账号替代本次扫码账号。失效/取消/证明错误返回 410；尚未扫码时兑换返回 409；容量达到上限返回 429；SSO 地址未配置时返回 503。

## 更新现有后端

1. 使用包含首次注册修复的 little-pony 与 ddns-mgr；SSO 微信凭据、注册策略和 ddnsto 服务端回调沿用既有部署配置，不在客户端增加注册请求。
2. ddns-mgr 设置 `INSTALL_SCAN_SSO_ORIGIN` 为对应环境的真实 SSO HTTPS origin。生产通常为 `https://sso.ddnsto.com`；测试必须使用独立测试环境，不能因官网构建或 GUI 隧道地址变化而自动切换扫码账号环境。
3. 管理端应已应用 `0079_install_scan_grant` 迁移。本次不新增迁移。旧 SSO InstallScan 服务仅作回滚兼容，当前 GUI/官网链路不依赖其 `INSTALL_SCAN_SERVER_SECRET`。
4. 验证既有官网 `/api/` 路由覆盖四个接口，再发布官网静态产物。没有新增官网进程、Node 运行时要求或专用反向代理。

兼容回滚保留旧控制台登录接口；只回滚官网到独立服务版本会重新依赖已取消的专用接口，因此应回滚到关闭安装扫码的静态版本或同时保持本协议兼容，不能只回滚半条认证链路。新表可保留，不需要破坏性反向迁移。

## 本地开发与验证

```sh
INSTALL_AUTH_CHECK=1 INSTALL_AUTH_API_ORIGIN=https://web.ddnsto.com npm run dev -- --host 0.0.0.0 --port 16206 --ignore-lock
```

本地开发代理只转发本协议的四个接口，丢弃浏览器 Cookie 与上游 Set-Cookie。仅在对应环境后端完成更新后才能真人联调。诊断页 `/__install-auth/` 只用于开发，不进入静态产物。普通静态 preview 不提供业务 API。

官网：`npm run validate`、`npm run test:e2e`、`npx playwright test --config playwright.auth.config.ts`。

后端回归：little-pony 的 `src/tests/test_wechat_login/test_install_scan.py` 及原扫码/换绑测试；ddns-mgr 的 `tests/test_install_scan.py` 、`tests/test_install_scan_registration.py` 及原 signal_login 测试。跨服务回归需设置 `LITTLE_PONY_SRC`，测试真实 SSO 首次注册到管理端兑换，仅模拟外部微信 OAuth。隔离 SSO 测试使用 `PYTHONPATH="$PWD:$PWD/tests" python -m pytest tests/test_wechat_login/test_install_scan.py --ds=install_scan_settings`；业务后端使用既有 `--ds=tests.test_transport_catalog.product_settings`。

上线验收仍需真人连续扫码、A/B 账号隔离、首次用户、取消/过期、网络重试及微信内长按识别。自动化 mock 微信 OAuth 不代表真人微信验证通过。
