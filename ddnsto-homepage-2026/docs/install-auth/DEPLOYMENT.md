# 独立扫码服务发布

官网静态文件与独立扫码服务必须一起发布。2026-11-30 实测正确 POST create：web.ddnsto.com 返回 404、web.toany.net 返回 405。测试服务器缺少专用 Nginx location，16209 未监听。原认证实现通过本地匿名 create/status/qr/close 正式上游检查；尚未执行本次服务器部署或真人扫码。

## 运行条件

- Nginx、systemd、Python >=3.8、Node >=22.23.4。Node 使用系统可执行绝对路径，例如 `/usr/bin/node`；不要使用个人 home 中的 nvm 路径，服务以 DynamicUser 与 ProtectHome 运行。
- 服务和 Nginx 在同一主机网络空间，服务仅监听 127.0.0.1。当前部署入口面向宿主机 systemd，不用于跨容器网络。
- 一个公网 origin 对应一个扫码实例；多入口必须把请求固定转发至同一实例。不能在多个入口各部署独立实例后随机分流。当前部署器只修改指定主机，不能把公共 DNS 偶尔命中成功当作多入口已部署完成。
- 认证上游仍固定为正式 web.ddnsto.com / sso.ddnsto.com。origin 控制网页来源，不切换账号环境。测试站如需连接测试认证系统，另行修改和验证协议。
- HTTPS 站点已存在且证书有效；vhost 文件中必须有唯一匹配域名的 `listen ... ssl` server 块。使用 include 分散配置或非标准布局时应先整理入口，工具会拒绝无法唯一定位的配置。

## 独立服务部署

将本项目 `server/deploy.py`、`server/start.mjs`、`server/install-auth.mjs` 一起传到目标 Nginx 主机临时目录，以 root 或 sudo 执行：

```sh
python3 server/deploy.py \
  --origin https://web.ddnsto.com \
  --node /usr/bin/node \
  --vhost /etc/nginx/conf.d/web.ddnsto.com.conf
```

vhost 路径必须填写实际存在的配置路径，上例不是已确认的正式服务器路径。定制 Nginx 使用 `--nginx /usr/local/nginx/sbin/nginx`。可用 `--root` 和 `--port` 调整默认 `/opt/ddnsto-install-auth` 与 16209。

部署器会先检查版本和现有 Nginx 配置，再备份 vhost、旧 unit 和 release 指针；只在对应 HTTPS server 中加入带 managed 标记的 location，不改 `/api/`、控制台或静态站根目录。发布两个运行文件，生成 `ddnsto-install-auth.service`，启动后检查本机 HTTP 与本机 HTTPS（校验证书、域名和实际路由）的 create/close，再启用开机启动。失败恢复旧配置、旧 release、旧 unit 和原运行状态。已有非托管同名 location 时拒绝覆盖，需要先核对其内容。

正常发布会重启扫码进程，未完成的二维码需重新生成。部署器保留 `backup-*` 和 `release-*`，不自动清理历史版本。成功发布后的人工回滚：恢复备份中的 nginx.conf、旧 unit 与 previous-release 对应 current 指针，执行 `nginx -t`、`systemctl daemon-reload`、重启服务并 reload Nginx；首次部署没有旧 unit/release 时应停止并禁用服务、删除新增 unit 和 current，再恢复 vhost。回滚后重新执行下述检查。

后续发布 Nginx 模板时应保留 managed location；工作区 Nginx 发布脚本会拒绝用不含该块的模板覆盖已接入站点，避免扫码静默退回 404/405。

## 工作区官网发布集成

`servers/ddns-server/scripts/ops/deploy_homepage.sh` 现在先校验扫码配置，构建后部署并验证扫码服务，再同步静态官网。必须设置：

```sh
HOMEPAGE_AUTH_SSH_TARGET=root@实际官网入口主机
HOMEPAGE_AUTH_SSH_PORT=2233
HOMEPAGE_AUTH_VHOST=/实际路径/官网.conf
HOMEPAGE_AUTH_NODE=/usr/bin/node
HOMEPAGE_AUTH_ORIGIN=https://web.ddnsto.com
```

可选：`HOMEPAGE_AUTH_NGINX`、`HOMEPAGE_AUTH_ROOT`、`HOMEPAGE_AUTH_PORT`。origin 未设置时回退 HOMEPAGE_SITE_URL，再回退正式域名；测试站必须明确设置对应 origin。现有服务器参数没有擅自填写，防止把业务网关主机当成官网入口或将测试站自动接入正式账号。缺少配置会在构建及远端修改前报错。

服务部署主机可以不同于静态同步的 SSH_TARGET。公共域名检查失败会阻止静态同步，但不会自动撤销另一台主机已成功完成的服务发布；服务端自身配置或本机 HTTPS 检查失败会自动回滚。静态资源发布仍沿用既有机制，此入口不承诺多个服务器与静态文件的分布式事务回滚。

## 验证

仅检查接入和会话创建/清理，不获取账号信息：

```sh
python3 server/deploy.py --origin https://web.ddnsto.com --check
```

检查使用 POST、正确 Origin、自定义请求头和真实会话 ID；校验 HTTPS、JSON ID、禁止缓存与不设置 Cookie。不会输出会话 ID。直接浏览器 GET 此路径返回 403 是正常请求方法校验，不能代替上述检查。

本地自动化：

```sh
python3 -m unittest discover -s tests/deployment -v
npm run validate
```

部署测试需要 PATH 中有符合版本的 Node、Nginx 和用于临时测试证书的 OpenSSL；实际启动二者，检查路径转发、独立会话、错误来源拒绝、会话关闭及控制台路由保留。回滚测试模拟系统管理命令，不会修改本机 systemd。

服务器上线还须验收：真人连续两次扫码获取令牌、控制台已登录页仍然可用、取消/过期重试、服务重启后重试、微信内长按识别。匿名二维码检查和模拟测试不替代真人验收。
