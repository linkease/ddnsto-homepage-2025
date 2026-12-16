# 开发进度

## 2026-12-08 文档改为官网构建时同步

按用户选定方案，官网构建从原文档站提取 VuePress 已发布的分类、正文和标题索引，并将配图按内容去重。发布包包含 6 组、46 篇文档和 197 个独立图片文件，文档内容约 33 MiB。现有站内地址、目录、搜索、阅读位置和章节锚点继续可用。原站更新后，重新构建并发布官网即可同步。原站已有 6 个正文链接返回 404，本次同步覆盖原站目录中的所有已发布章节。

用 Node 22.23.4 运行 `npm run validate`，类型及格式检查、构建和 26 项基础测试通过。Playwright 全量复跑 151 项通过、1 项跳过；首次并行运行中两个移动端首页动画用例超时。独立静态服务器上的桌面 1440×900、手机 390×844 测试阻断全部外站请求，实际打开总览、按标题搜索、刷新 SSH 深链接、解码群晖配图均通过，未出现控制台错误。验证中修正移动端收起目录时仍显示分类的问题。正式域名发布包已通过清单与归档校验，待按既有流程上线；未在运营商真机网络验收。

## 2026-12-08 文档中心外部来源可用性分析

用 `node --experimental-transform-types --input-type=module` 调用当前阅读器的 `readSource` 并模拟网络失败。GitHub Raw 与 jsDelivr 同时不可达时，目录和正文的组合读取失败；只恢复备用源时，两项均通过备用源取得。用 Python urllib 实际请求原站快速入门页和其中的获取 Token 截图，两者均返回 HTTP 200。此检查来自开发环境，用户所在运营商的网络仍需实测。

建议先为现有文章提供可直达原站对应章节的入口。后续由原文档发布流程提供 DDNSTO 目录、正文与配图，供官网阅读器读取，以保留原站统一更新和官网独立发布。此项为方案分析，接入与上线验收待实施。

## 2026-11-30 修正 AI 指南与固定测试入口

官网 `src/content/installMethods.ts` 的 AI 提示词改用 `https://run.ddnsto.com/install.md`，预览、复制和手动复制回退共用该内容。账号 Token 占位、正式业务提示、目标设备确认和文档读取失败停止的要求不变。`src/config/install-command.ts` 的显式 test 构建改用 `https://web.toany.net/ddnsto-test/install.sh`，保留原有 `--env test`；默认及正式构建仍使用 run.ddnsto.com。控制台当前源码已正确，不作重复修改。

用户明确本轮不考虑扫码服务。工作区已有其他扫码迁移改动，因此发布物从已提交基线 `7907f79838ff764bcb5c1ab293961036ccf2fc07` 的隔离归档构建，只叠加本轮两个源码文件及测试；未纳入扫码迁移，未修改或部署扫码服务。隔离目录 `/tmp/ddnsto-homepage-entry.eJSEtj/ddnsto-homepage-2026`，使用 Node 24.14.0、独立 `npm ci`。

回归先红后绿：AI 地址与 test 命令两处断言在修改前失败，修复后命令测试 11/11。隔离目录默认预览 `npm run validate` 通过（类型 0 errors/0 warnings、11 hints，格式、构建、26/26 单元测试）；桌面/手机 Chromium 的 `ai-guide-entry.spec.ts` 共 2/2，验证展示、实际复制文字、剪贴板拒绝时手动回退。最初把完整 validate 用于 production 构建，因已有测试固定要求 noindex 失败，随后按预览 validate 与独立正式构建分开验证；不修改这些已有断言。

test/production 分别构建，检查 HTML 和客户端 JS：指南均为标准地址，test JS 使用固定测试入口且无 r6；production 无测试入口。正式构建参数 `SITE_ENV=production SITE_URL=https://web.ddnsto.com`；`check-seo-production.mjs` 的 23 路由校验通过。最初仅在 HTML 查找测试命令失败，原因是未扫码命令为空，实际模板在 JS，已补充两者检查。

正式产物从上述隔离 `dist/` 更新至工作区 `servers/ddnsto-static/runtime/py-static/`，仅首页 HTML 与 Installation 哈希脚本发生内容变化；旧 Installation 哈希脚本由新文件替代，可从静态仓库原 HEAD 恢复。控制台 app/app/mobile、绑定页、旧站和其他独立入口保持不变。运行影响仅 AI 指南链接更新，发布影响为待同步静态产物；没有远端发布、执行安装或提交。回滚时成套恢复原首页和旧哈希脚本，避免引用不一致。

日志位于 `/tmp/ddnsto-homepage-entry.eJSEtj/validate.log`、`build-test.log`、`build-production.log`。下一步按用户授权提交源码与静态产物并沿既有流程发布；本轮不承担扫码服务后续移除或迁移。

## 2026-11-25 官网短命令与显式测试构建

将官网安装命令简化为 curl -fsSL 管道形式。src/config/install-command.ts 统一生成命令，由 Astro 配置在构建时注入静态 HTML 与客户端复制代码；展示、剪贴板与手动复制框仍复用 installCommand。默认、缺省、preview、production 使用 run.ddnsto.com/install.sh，不带测试参数；仅 SITE_ENV=test 使用已核验的 20261125-0.3.3-entry-r6 候选并追加 --env test。测试模式不启用生产索引/统计，不改变官网其他控制台链接。

依 test-driven-development 技能先新增产物精确命令断言，确认旧长参数命令失败后实现。默认 npm run validate 通过，类型无错误、格式和构建通过、Node 19/19；测试构建安装专项 8/8，正式构建安装产物检查通过且全 dist 不含 entry-r6 或 --env test。安装浏览器专项在默认和显式 test 模式各 12/12，通过桌面/手机展示、复制成功、手动回退与 HTTP 复制。保留两项既有 execCommand 弃用提示。本轮没有执行安装脚本或真机验收。

README 与 .env.example 已补充构建约定。保留原有未提交的静态发布记录；本轮不更新 static、不部署、不提交，也不切换旧官网域名路由。正式发布前仍需先确认正式安装入口已升级为小型引导。

## 2026-11-25 测试环境部署记录

按用户要求更新测试服务器后提交本轮入口改动。使用既有 it-runner 目标 test-toany，控制台 staging 构建、统计检查及 /app/、/app/mobile/ 回读通过；公网 JS 已包含管道命令、--env test 与新版阶段提示。备份位于远端 .backups/console-2026/20261125-092030。

官网以 SITE_ENV=preview、SITE_URL=https://web.toany.net 构建，定向同步至远端 runtime/py-static 与 /home/wwwroot/ddnsto.com，保留 app、bind 等独立目录，没有全量同步 static 或修改本地静态仓库。被替换文件备份在 /home/ddnsto/shared/ddnsto-static/.backups/homepage-entry-20261125-092029，可用于恢复。

部署回读发现：web.toany.net 根地址现由 Nginx 和网关的旧官网域名路由指向 runtime/homepages/legacy/toany.net，仍显示 VuePress，而非新官网；备案号与资源 HTTP 200 不能证明新版首页生效。尝试独立 HTML 路径同样被旧路由接管，已将该临时文件移到备份目录，未留下可用预览入口。新版官网文件已上传，但公开首页尚未切换；需用户确认是否切换测试域名首页路由，不覆盖旧官网目录或擅自修改网关配置。

另外 run.ddnsto.com/install.sh 回读仍为旧 zsetup 引导，未出现本轮 pipeline-ready 包装。当前测试控制台复制的域名保持正式入口，不能声称新版安装链路已通过公网真机验收；新版安装器仍须通过此前候选地址测试，正式入口更新另行发布。本次没有执行设备安装，也没有发布正式环境。

## 2026-11-25 小型引导入口与安装反馈

官网与控制台统一使用 https://run.ddnsto.com/install.sh 的管道式入口（curl 下载后通过 sh -s -- 传参），不再把入口正文放入命令参数。保留 HTTPS、禁止降级重定向、超时和小型入口大小限制；官网展示、剪贴板与手动复制框继续共用 installCommand。官网保留用户令牌占位，控制台注入账号令牌并保留测试构建的 --env test；Windows 入口不变。

补充自动下载并校验安装器、平台识别、阶段进度与等待提示说明，完成依据改为终端明确报告“启动成功”，不代表设备在线。POSIX 管道不会可靠传递 curl 退出码，页面明确下载报错或返回命令提示符不等于安装成功；控制台保留完整下载后执行的文件方式作为备用。

按 test-driven-development 技能先验证旧命令及旧提示不满足新增断言，再实现。Node 24.14.0 下 npm run validate 通过，Node 12/12；既有 execCommand 弃用提示 2 项。安装专项浏览器测试初次因缺少 Chromium 1255 未启动，补装匹配浏览器后重跑 installation.spec.ts 与 installation-http-copy.spec.ts，桌面/手机共 12/12 通过，涵盖展示、复制成功、失败手动复制和 HTTP 复制回退。控制台相关测试 49 通过、2 跳过，生产构建通过（既有大分块提示）。

本次未执行设备安装、未更新共享预览或 ddnsto-static、未部署服务器、未提交。上线顺序：先发布支持管道执行的小型引导入口及其校验匹配的完整安装器，再发布前端产物；不能直接将旧完整安装器当作可流式执行的小型入口。本次没有验证正式域名已完成该更新。

## 当前阶段

2026-11-26 新原型改造：用户确认进入 M3；本轮 M3 已通过自检，优化 2/3，等待确认进入 M4。[本轮计划](refresh-2026/PLAN.md)、[M3 报告](refresh-2026/M3.md)。已完成导航、首屏、功能、人群场景及首页顺序；原操作演示通过折叠入口保留。安装、套餐、FAQ、客服按后续阶段迁移。下方原 M1–M7 状态为历史记录。

2026-11-18：M7 开发与自动化自检完成，三内核五项目共 135/135、Node 9/9、正式域名 23 路由 SEO 检查通过。初次产品自检通过，优化轮次 0/3。待用户验收视觉差异、实机范围与依赖风险；真实宿主迁移仍待验证，未部署。

- 执行计划：[M1–M7](MILESTONES.md)。
- 当前报告：[M7 验收记录](milestones/M7.md)；上一阶段：[M6](milestones/M6.md)、[M5](milestones/M5.md)；历史：[M3](milestones/M3.md)、[M2](milestones/M2.md)、[M1](milestones/M1.md)。
- M1 初次自检通过；优化轮次 0/3。
- M2 初次自检发现视觉差异，经 2/3 轮优化通过；用户随后确认进入 M3。
- M3：原 3/3 轮后停止；用户授权追加 2 轮专项修复。最终全量 26/26，用户随后明确确认进入 M4。
- M4：3/3 轮优化通过；全量浏览器 36/36、静态检查 7/7，用户随后确认进入 M5。

## 已建立

- 独立 Astro + React + TypeScript 工程、锁文件和本地命令。
- 页面布局、部分实现的首页、404、环境控制的 robots/canonical/sitemap。
- 按功能划分的目录与基础样式入口。
- 完整 v2 与父级 assets 参考副本及 SHA-256 清单。
- 开发规范、AI 入口、架构和功能范围说明。
- 静态产物与桌面/移动浏览器检查入口。

## 资源记录

- public/images/brand/ddnsto-logo.png ← reference/design/v2/assets/ddnsto-logo.png，用于工程入口品牌图。
- public/favicon.svg ← reference/design/assets/favicon.svg，用作站点图标。
- reference 快照仅供开发，不进入发布目录。
- M2 沿用本地品牌图；按参考重写原生 HTML/CSS/SVG 场景图形，不加载参考脚本、旧项目组件或远端设计资源。
- M4 从 simple-install.js 提取纯 HTML/CSS 图示，按平台事实修正；installation.css 提取有效 minimal 样式并限制作用域。有效参考安装区没有位图截图，不复制未生效的旧图；无新增远端资源依赖。
- M3 的 views.ts 与 scenarios.css 从 reference/design/v2/assets/scenario-tabs.js、scenario-tabs.css、ui-themes.css 提取模板、图标和 minimal 样式，改为纯渲染函数与模块内样式；控制器独立重写。品牌图沿用已复制资源，无新增图片依赖。

## 尚未实现

真实宿主上线迁移与实机验收。统计接入已完成，见 2026-11-19 埋点迁移记录。正式域名生产构建 SEO 已通过；线上行为尚未验证。首页功能说明与正式内容页已在 M6 接入；M7 为功能图示补充短动效，仍有参考细节与节奏差异，需在视觉验收中明确评估。四类场景与设备安装模块已实现，M4 全量回归已通过。

## 待核实

- 正式主域名已确认为 https://web.ddnsto.com/；旧地址清单与宿主迁移仍需核对。
- 商业展示冲突已由用户确认：使用设计 index.html，4Mbps ￥2.00/月起，8Mbps ￥6.50/月起，TCP 限时免费 20G/月/台，不编造截止日期。
- M6 已按官方说明区分 TCP 与浏览器远程桌面；活动沿用设计文案，不解释为长期有效。
- 设计预览中的主题选择器是否正式保留（当前计划仅 minimal）。

## 验证记录

- Node 22.23.4 隔离工具链；npm run validate 通过，类型 0 错误/警告，静态产物测试 2/2 通过。
- 将项目复制到 /tmp 独立目录（不含 node_modules/dist），npm ci、build 和 test 均通过，验证父项目外可运行。
- npm run test:e2e：桌面 Chromium 与 Pixel 7 模拟视口共 2/2 通过（首页 → 404 → 返回首页）；无页面运行时异常和横向溢出。Browser plugin not available，使用项目自有 Playwright。
- 另检查 1440×900 / 390×844 工程入口截图，页面身份正确、非空白、无框架错误覆盖；截图保存在 /tmp/ddnsto-2026-scaffold-desktop.png 与 /tmp/ddnsto-2026-scaffold-mobile.png。这不是正式设计稿视觉验收。
- 本地开发使用 16206；浏览器测试独立使用 16208，--ignore-lock 保持前台运行，避免 Astro 在 AI 环境自动后台启动干扰测试。
- 尚未验证 Safari/Firefox/微信、正式业务交互、生产域名配置与线上性能。
- npm audit：最新框架组合仍有 16 项依赖树告警（15 high、1 low）；主要根因为 picomatch <=4.0.7 ReDoS（本次注册表最新仍为 4.0.7），另有 esbuild 开发服务器 Windows 文件读取告警。原 Astro 6 的直接 critical 告警已通过升级移除。未盲目降级或跨主版本覆盖传递依赖；静态产物不包含构建服务器，正式发布前仍需复查并验证修复。

## M1 新增验证

- npm run reference:capture：5 种宽度、13 项参考交互记录；5 个视口均无横向溢出、页面/控制台异常和资源失败。
- reference 快照 75 个文件哈希一致；13 张截图、5 组实际样式（每组 152 个 --le-* 变量）与报告保存在 docs/milestones/m1/reference。
- npm run validate：类型/格式/构建通过，静态及独立性检查 6/6。
- npm run test:e2e：现有框架桌面/手机流程 2/2。
- 人工发现参考稿手机 TCP 活动浮层与控制台按钮区域重叠，记为 REF-001；M5 实现时修正。参考稿测试通过不等于新站业务完成。

## M2 新增验证

- 提取 minimal 变量，实现桌面导航、手机菜单、首屏文案与四组动画、关键词入口、需求导航及滚动高亮。
- npm run validate：类型 0 错误/警告、格式及构建通过，静态及独立性检查 6/6。
- npm run test:e2e：桌面 Chromium 与 Pixel 7 模拟共 10/10；包括无 JavaScript、菜单焦点、锚点、四组动画、减少动效、离屏及暂停恢复。
- node scripts/check-m2-visual.mjs：360/390/768/1024/1440px 均无横向溢出、运行时错误和资源失败；关键容器/标题/按钮坐标和尺寸均在 4px 阈值内。此项不是整页逐像素相等证明。
- 后台暂停以注入 document.hidden 和 visibilitychange 验证处理逻辑，未作为真实操作系统后台标签测试。
- 14 张截图和两个 JSON 报告保存在 docs/milestones/m2/evidence；人工检查四组首屏画面。未实现的下游区块明确标注阶段占位。
- 原设计预览条、主题选择器不进入正式页面；M5 浮层尚未实现，视觉比对仅在浏览器内移除参考这些元素以统一比较条件，未修改快照源文件。

## M3 原三轮验证（历史记录）

- 已实现四条模拟流程：服务发现/域名、远程桌面、NAS 文件预览/示例下载、设备链接/模拟控制台；包括键盘标签、深链接、取消、重置和状态保留。
- 独立 Astro 组件静态输出说明和初始内容；原生自定义元素管理局部状态，异步任务切换/重置时取消；样式限定于 #scenarios。
- npm run validate 全部通过：类型 0 错误/警告，格式/构建通过，静态及独立性测试 6/6。
- 原三轮末次 npm run test:e2e：22/24。新增 M3 用例 14/14；原 M2 动画用例在桌面和手机均未通过“切换减少动效后回到 computer 首帧”。当时已暂停，画面仍为 device。另在新 Chromium 页面不安装模拟时钟复核，启用减少动效后同样停在 software，未回到首帧。根因尚未确定，不能认定为测试假失败。
- M2 几何回归：五宽度无溢出、错误、超 4px 差异。M3：72 个参考/新站画面，五宽度四场景初始状态、390/1440px 完整关键状态均无溢出、运行时错误或资源失败。
- M3 人工对照包括文案、容器、字号/行高、色彩、图标、手机触摸尺寸和中间/完成状态。TCP 手机说明为区分浏览器桌面与本地 TCP 而多一行约 25.2px，属于已记录的文案差异；其余本轮采样几何差异不超过 4px。
- 优化第 1 轮修正继承样式和测试选择器，23/24；第 2 轮修正空提示间距、手机测试目标与样式作用域，23/24；第 3 轮调整媒体偏好变更后的模拟时钟等待，最终 22/24，问题未解决。
- 证据和详细结果见 docs/milestones/M3.md 与 m3/evidence。正式发布仍未授权，6002 服务未操作。

## M3 授权追加修复结果

- 用户明确回复“继续”，授权专项处理 M3-001；追加 2 轮后通过，原 3 轮记录不变。
- 定位到当前 Chromium 环境逐帧查询媒体偏好与变更回调派发的交互；改为事件更新本地偏好、sync 统一重置及暂停，浏览器缓存恢复重新同步。
- 原真实时钟最小复现通过；新增桌面/手机真实时钟用例覆盖关键词、链接、首帧和恢复播放。
- npm run validate 通过：类型 0 错误/警告、格式/构建通过、Node 6/6；npm run test:e2e 全量 26/26。
- 390/1440px 真实切换截图和错误检查通过。最终截图另发现并修正场景外层容器选择器，恢复桌面 88px/手机 56px 上下间距；场景标题也加入五宽度位置回归，原 72 张面板内部对照保留。
- 详情见 M3 报告。原 6002 服务未操作，预览仍禁止搜索索引。

## M4 新增验证

- 18 个设备入口、57 个步骤和 5 类设备的 11 个版本选项，数据保存官方来源和 2026-11-18 核实日期；27 个最终外链 HEAD 返回 200。
- 安装事实修正：通用扫码流程改为已核实令牌配置；ASUSGO、LEDE、OpenWrt、DSM、Linux 明确分支；无法核实的版本不承诺兼容。
- 参考 web.toany.net 命令不发布，改为官方 Linux 脚本 HTTPS 地址并明确适用平台；复制成功/权限拒绝/API 不存在均测试，命令从未在设备或服务器执行。
- npm run validate：类型 0 错误/警告、格式/构建通过，Node 7/7；npm run test:e2e：桌面 Chromium / Pixel 7 模拟共 36/36，包含 M1–M3 回归及 M4 全流程。
- 设备和步骤全部直接输出 HTML；无 JS 展开阅读测试通过。界面示意图本地 HTML/CSS/SVG 构成，无第三方图片请求。
- 首次发现格式与视觉差异；第 1 轮修正后仍有窄屏步骤名称换行，第 2 轮修正并移除本环境 403 的 Docker Hub 入口；第 3 轮修正参考模板中的爱快镜像/终端图示类型并增加断言。
- 五宽度 22 张参考/新站截图及 340 个设备/版本/步骤状态巡检；默认设备面板关键几何偏差 <=4px，安装命令与版本说明等有意差异单列在 M4 报告。
- 保留原服务和参考快照，未安装新依赖或修改发布索引策略。未做真实设备安装、登录、支付和跨浏览器实机验证。

## M5 新增验证

- 套餐统一数据源、39 条静态 FAQ、8 类筛选/全文搜索/查看更多、客服二维码/帮助/TCP 弹层、页脚已实现。
- 用户确认商业信息按设计代码，未采用线上首页不同价格；二维码与官方 wxqr.png 字节一致；图片全部本地化，清单见 milestones/m5/assets.json。
- npm run validate 通过：类型 0 错误/警告、格式/构建通过、Node 8/8；浏览器全量 48/48（桌面 Chromium、Pixel 7 模拟）。
- 五宽度 34 张截图无横向溢出和本地资源失败；FAQ 标题、输入、分类与参考基本对齐。套餐权益卡约 6px 高度差、手机绑定说明多一行、页脚手机列宽不同仍如实保留，不宣称逐像素一致。
- 手机客服/活动入口放在页尾，宽屏固定，修正 REF-001 遮挡。无 JS 可读全部 FAQ/套餐及二维码。
- 外链 52 个含片段 URL：48 个 HTTP 200；FAQ validate.html 404、app.linkease.com DNS 失败、两备案入口 521/405。购买入口 HTTP 200，但浏览器等待超时，改为 DOM 加载后观察仍空白，不能认定已到达登录页。
- 轮次：初检格式/FAQ 样式失败；第 1 轮修正视觉与格式，Node 计数误含脚本字符串失败；第 2 轮修正计数，格式检查失败；第 3 轮格式修正后本地通过，最终外链巡检遗留问题，按上限暂停。

## M5 授权追加结果

- 用户回复“允许”，授权追加 1 轮。修正 FAQ 验证文档到 Authentication.html，修正页脚产品入口到 www.linkease.com；两者浏览器 HTTP 200、页面身份正确。
- 实际从新首页点击购买，390/1440px 均到达官方微信扫码登录；首次专项复查无页面/控制台错误及失败请求。此前短时空白根因未确认，未修改外部控制台。
- npm run validate 通过，Node 8/8；npm run test:e2e 48/48。两备案站点访问限制保留，未声称已完成真实登录、支付或跨浏览器实机验证。
- M5 已通过官网展示及入口范围的自检，详细证据与原失败历史见 M5 报告。

## M6 新增验证

- 新增四个场景页和十八个设备指南，设备事实复用 installation.ts。首页功能说明及阅读链接替换占位，所有正文直接输出 HTML。
- 统一 OG/Twitter、1200×630 本地分享图、按路由的 canonical/WebPage/WebSite/BreadcrumbList、正式 sitemap；预览继续 noindex，无占位域名泄漏。
- 首页功能说明修正自有域名/浏览器远程桌面/公测文件能力文案；图示为原生 HTML/CSS 静态重写，不加载设计脚本。资源 public/images/brand/share.png 为本地品牌排版截图生成。
- npm run validate：类型 0 错误/警告、格式/构建通过、Node 9/9；npm run test:e2e：52/52，含全部 M1–M5 回归和无 JS 全路由链接检查。
- node scripts/check-seo-production.mjs：23 个路由 canonical/JSON-LD/sitemap、分享图、robots、404 排除、非法生产域名拒绝通过。仅使用保留示例域名模拟，不能代替正式域名验收。
- 360/390/768/1024/1440px 首页功能/场景页/设备页共 15 个画面无溢出、无页面错误。原设计功能区静态简化和新增阅读链接的差异见 M6 报告。
- 构建预览 16209：设备页 HTTP 200，未知路由 HTTP 404。真实宿主/旧 URL 清单仍待核对，方案见 SEO-PUBLISHING.md。
- 初检格式失败，内容页活动锚点失败，测试期间改动导致部分场景重载；第 1 轮修正子页导航后浏览器 52/52，测试配置重复属性导致类型失败；第 2 轮修正后全量通过，视觉发现功能图示段落间距；第 3 轮修正间距并补齐设备步骤标题，全部检查通过。3/3 已用完。

## M6 正式域名确认

用户明确确认 https://web.ddnsto.com/。已更新 .env.example，保留 SITE_ENV=preview。执行 SEO_TEST_ORIGIN=https://web.ddnsto.com node scripts/check-seo-production.mjs，23 个页面的 canonical、JSON-LD、sitemap、分享图、robots、404 排除及非法域名拒绝全部通过。npm run validate 再次通过，Node 9/9；本次没有页面或交互变更，沿用此前浏览器 52/52 结果。

M6 内容与构建 SEO 自检通过，线上抓取/收录及发布宿主未验收。未部署，未修改现有官网及控制台 /app/。

## M7 新增验证

- 功能卡片补充 SVG 与用户触发短动效，离屏/后台/减少动态效果测试通过。标题及桌面 SVG 来源为本地 reference/design/v2 渲染内容；未引用父项目。
- 新增 Chromium/Firefox/WebKit 五项目测试配置和实验室性能、独立打包脚本。
- npm run validate 通过，Node 9/9；Chromium 54/54、Firefox 27/27、WebKit 54/54，合计 135/135。
- M2–M5 五宽度视觉回归通过；M7 功能区五宽度无溢出/页面错误。既有视觉差异不因此视为已接受。
- 最终实验室九轮：每页三轮中位数首页 LCP 728ms、TCP 416ms、iStoreOS 412ms，CLS 均为 0；真实 INP/p75 尚未测量。
- 正式域名 23 路由 SEO 自检通过；61 文件发布归档与逐文件哈希已验证，未部署。手册见 RELEASE-RUNBOOK.md。
- esbuild 更新为 0.28.2；剩余 15 high picomatch 构建依赖链告警，无已核实补丁；风险见 DEPENDENCY-RISK.md。
- 初次产品自检通过，优化轮次 0/3。真实设备、宿主迁移、视觉差异接受和构建依赖风险仍为发布前事项。

## 下一步

M7 自动化自检已完成，等待用户验收。不得直接上线；用户仍需验收视觉差异及实机测试范围。旧 URL 清单、真实宿主缓存/重定向、/app/ 路由保护待发布环境核对。原 6002 服务未操作，默认预览保持禁止索引。

## IPv4 测试预览（2026-11-19）

按用户要求启动独立静态预览，监听 0.0.0.0:16206，地址 http://192.168.99.2:16206/。通过该 IPv4 请求首页返回 HTTP 200，页面标题正确，沿用 noindex 预览产物。使用 astro preview --host 0.0.0.0 --port 16206 --ignore-lock，未修改业务代码、生产配置或原 6002 服务。当前环境已验证可访问，用户终端连通性待实际测试。

## IPv4 预览修正（2026-11-19）

用户反馈 ERR_EMPTY_RESPONSE。复查发现原 16206 进程已退出，192.168.99.2 为 codex 容器内部 IP，原端口也未发布到宿主。此前容器内 HTTP 200 不能证明用户可访问。

已创建独立 ddnsto-homepage-2026-preview 静态 Nginx 容器，将当前 dist 副本发布到宿主 192.168.9.3:16206，restart=unless-stopped，不依赖会话进程。默认 noindex/nofollow，no-store；未改动原 6002 服务或生产官网。使用宿主网络的临时 curl 容器验证新局域网 URL 首页与设备指南 HTTP 200、未知页 HTTP 404。原执行容器访问宿主 LAN 地址超时，故未将它作为外部连通性证据；用户电脑最终连通性待重新测试。新测试地址：http://192.168.9.3:16206/。

该容器提供的是当前构建快照，后续源码改动需重新构建并更新预览副本。停止预览可执行 docker stop ddnsto-homepage-2026-preview，仅影响这个独立预览。

## 原参考服务恢复（2026-11-19）

用户报告原 6002 参考链接不可达并明确要求恢复。检查确认 codex 的宿主 6002 映射存在，但容器内无 6002 监听；参考 dist/v2 文件保留。按参考目录 README.txt 已记载的 Python 静态服务方式，通过 docker exec -d 启动 python3 -m http.server 6002 --bind 0.0.0.0 --directory /projects/workspace-codex/linkease/ddnsto-meta/.site-design/ddnsto-homepage/dist，日志 /tmp/ddnsto-reference-6002.log。未重启 codex 容器、未改参考文件、未运行 build-v2.cjs。

从宿主网络请求原始带参数 /v2/ 地址返回 HTTP 200，返回 HTML SHA-256 与启动前原文件一致：48f87d3867d4405b0be2b3e24028ce22f17577331b8ffc14c1b709dc7c5d83fa。原进程退出原因尚未确定。新站预览仍为独立 16206 容器。

## 首屏动画修正（2026-11-19）

用户反馈首屏文件场景鼠标偏移，并要求检查其他首屏动画。根因：computer/files 共用从 (83,83) 平移 (-63,-62) 的固定轨迹，文件鼠标落在标题栏；灯光文字 1700ms 切换而开关按 2000ms 阶段切换；下载条固定 65%。

仅修改新项目 src/features/hero/motion.ts、HeroVisual.astro，新增 tests/e2e/hero-cursor.spec.ts。鼠标按实际目标和 offsetParent 计算局部坐标，缓存测量并在场景/尺寸变化时更新；校准 SVG 尖端，增加点击反馈。文件场景补充菜单→下载进度→完成；灯光开关/状态统一时钟；路由器负载条改为连续变化。参考 hero-animation.js 和 original-modules/page.js 仅阅读，未加载参考脚本作为运行依赖。本次是纠正重写动画的空间和时序，不宣称参考稿逐像素相同。

npm run validate 通过（Node 9/9）；浏览器全量 Chromium 桌面/手机 56/56。新增测试验证图标/文件行/菜单的实际鼠标命中、灯光同步、下载完成、暂停后缩窄尺寸的重新定位。首次测试因虚拟时钟仍自动前进导致阶段漂移，改为固定暂停时钟后按确定时间推进通过。360/390/768/1024/1440 五宽度四场景共 20 状态无溢出、无页面/控制台错误、无错误覆盖层；截图在 /tmp/hero-files-1440.png、/tmp/hero-files-390.png 等。Browser 插件不可用，使用 Playwright；本次未重跑 Firefox/WebKit 和真实手机。

新构建已更新到独立 16206 预览容器，宿主请求首页 HTTP 200 且包含新菜单；6002 原参考 URL HTTP 200，参考代码与服务未修改。旧 M7 正式归档仍为历史版本，未来发布前需重新打包和验收。

## 首页刷新回顶（2026-11-19）

用户要求刷新首页展示顶部。原有行为允许浏览器恢复滚动位置，并在 load 后按 URL hash 对齐，因此刷新可能留在设备区。新增首页专用早期 reload 检测：刷新时保留查询参数、移除旧 hash，临时关闭滚动恢复，在 pageshow 后下一绘制帧回顶，再恢复正常历史策略。首次深链接、页内导航及非 reload 导航不执行此逻辑。无 JS 时沿用浏览器原生行为。

修改仅限 SiteLayout.astro 和新增 home-reload.spec.ts。初次实现直接在 pageshow 回顶仍被浏览器后续恢复覆盖，改到下一帧后，桌面/手机刷新及既有首屏导航共 10/10 通过。覆盖带 hash 刷新、无 hash 刷新、保留设备查询参数、首次深链接和刷新后页内导航。参考目录与 6002 服务未改动。

## 安装模块按原设计重新对齐（2026-11-19）

用户明确要求所有设备状态与设计稿完全对齐，覆盖此前 M4 自行调整首页流程的决定。只读访问原 6002/v2/?v=install-options-1&ui=minimal，提取 18 个设备、59 个步骤的实际标题、正文、链接、备注与静态图示到 src/content/installationDesign.json。homeInstallation.ts 将本地设计数据用于首页，保留设备 ID；恢复五个平台的扫码配置/生成域名流程，移除首页新增的版本选择栏。独立设备内容页继续使用 installation.ts 中带资料来源的详细说明，未声称参考演示流程已经逐设备实测。

所有复制图示均为纯本地 HTML/CSS，没有加载参考脚本、iframe、父项目资源或原服务运行依赖。参考代码与服务未修改。首页说明以此次用户指定的设计为准；今后发现资料冲突应明确报告，不能再自行改变已批准界面。

新增 scripts/check-install-design.mjs：默认只读原参考 URL 与本地新站，逐设备逐步骤比较文案、字体、颜色、背景、关键区块几何；支持 REFERENCE_URL/INSTALL_URL/INSTALL_OUTPUT。360/390/768/1024/1440px 共 295 状态零差异告警（几何容差 4px），截图与比较 JSON 在 /tmp/ddnsto-install-design/。OpenWrt 390/1440px 四步截图逐项保留；字体栅格与截图裁剪仍可能产生像素差，不能将此写成所有浏览器逐像素相同。

全站 Chromium 桌面/手机模拟 58/58，通过设备选择、步骤切换/复位、查询回退、无 JS 阅读、复制成功/失败、内容页与首屏回归。原测试对旧版选项/终端步骤的断言按新批准需求更新；版本信息仍留在独立指南。首次 Node 检查因旧版文字断言失败，已替换为设计流程断言；Playwright JSON 导入首次失败，添加标准 JSON import attribute 后通过。本次未做真实设备安装或 Safari/微信实机验证。

本次范围为截图中的设备选择与步骤面板；下方独立的离线包/脚本安装区域仍保留之前核实的命令与复制回退，未执行任何安装命令。旧正式发布归档不包含此次更新，后续发布需重新打包。

最终 npm run validate 通过，类型 0 错误/警告、格式/构建通过、Node 9/9。已更新独立 16206 预览，宿主 HTTP 200 并包含扫码配置内容；6002 参考页仍 HTTP 200，原 index.html SHA-256 保持 48f87d3867d4405b0be2b3e24028ce22f17577331b8ffc14c1b709dc7c5d83fa。

## 2026-11-19 安装选项区对齐设计

用户明确要求离线安装包与一键脚本区域按截图及设计代码对齐。恢复参考 simple-install.js 中的完整命令、替换“用户令牌”的说明与复制成功提示；命令只展示/复制，从未执行或请求安装脚本。此前仅保留旧官方 Linux 命令的决定由本次明确要求覆盖。恢复 pre-wrap、任意长词换行及完整等宽字体列表，使桌面两行命令与手机自适应高度和设计一致。保留复制不可用时的手动复制回退。

Browser plugin not available，使用 Playwright Chromium。新增 scripts/check-install-options.mjs，只读比较原 6002 与新站；360/390/768/1024/1440px 下可见文本、字体、颜色、背景和关键元素几何（1px 容差）均无差异告警，截图及报告在 /tmp/ddnsto-install-options。首次比对发现字体回退导致高度差 2–3px，已修复后复查通过。桌面与手机截图已人工查看。全站桌面/手机 Chromium 58/58 通过（包含复制成功、失败、无 API 与无 JS）；随后仅补齐字体列表并重建、重新视觉验证。npm run validate 通过，Node 9/9；没有真实执行安装命令或进行 Safari/微信实机验证。本次只修改 2026 项目，并更新其独立预览；原参考代码和服务未改动。正式发布归档需发布时重新生成。

## 2026-11-19 HTTP 预览复制兼容修复

用户截图显示自动复制失败并展开手动框。通过新的 installation-http-copy.spec.ts 在普通 HTTP 源复现：isSecureContext=false、navigator.clipboard 不存在，桌面和手机两个用例均收到“未能自动复制”而非成功提示。原测试只覆盖现代 API 成功及手动回退，遗漏 HTTP 一键复制。

按钮现在优先使用现代 Clipboard API；不可用或拒绝时使用用户点击内的 textarea 选择与 execCommand('copy') 兼容复制，返回成功后才显示成功提示，两种方式都失败才展开手动框。临时文本框在 finally 删除，成功恢复按钮焦点，失败保留手动选择；命令不执行。该传统 API 是针对普通 HTTP 预览的兼容方式，未来浏览器不支持时仍有手动回退。

新增普通 HTTP 桌面/手机回归，检查真实非安全上下文、copy 事件中的完整选区、成功提示、手动框隐藏与焦点恢复；现有失败用例显式模拟两种方式均失败。Browser plugin not available，采用 Playwright；尚未做 Safari/微信真机剪贴板验证。改动仅限新项目，参考代码及 6002 服务保持不变。

最终验证：npm run validate 通过（类型无错误/警告，传统 execCommand 与相关类型存在弃用提示；Node 9/9），全站 Chromium 桌面/手机 60/60 通过，包含先失败后修复通过的两条 HTTP 回归。独立 16206 预览已更新，宿主访问 HTTP 200。

## 2026-11-19 功能卡片动画及教程悬停对齐

按用户要求先定位文件、分析影响并说明方案。修改仅涉及 features/Features.astro、该模块新建的 FeatureVisual.astro、motion.ts 的说明注释及 feature-motion.spec.ts。原简化示意图缺少地址栏、路由侧栏、状态面板、锁图标，且只在 hover/focus 时短暂播放；参考是持续循环示意与整卡教程覆盖层。现按只读设计 page.js 和实际页面重建四张卡片的局部结构、文案和尺寸，未引入 original-modules 或父工程依赖。

路由负载按参考六个关键值循环（CPU 4 秒、内存 5 秒）；桌面鼠标往返 112/40px（3 秒运动加 0.5 秒停顿）；文件鼠标 120→80→120px、菜单在 4 秒周期的 45%–85% 显示；日志复制两组实现 15 秒连续滚动。图标 SVG 与示意文案来自本地设计参考；不进行真实远程连接。动画仍离屏/后台暂停，减少动效时静止。桌面 hover 和 focus-within 显示整卡浅色覆盖层及居中“查看教程”；原站内四个教程 URL 和下方阅读指南保持可访问。触屏端为可发现性显示普通教程按钮，因此手机卡片比纯参考额外增加按钮高度，这是已在本轮说明的触屏适配。

Browser plugin not available，使用 Playwright Chromium。桌面 1440px 卡片宽 578px，首排高 376.5px、次排高 326px，与只读参考相同；截图检查了正常、悬停和 390px 触屏状态。360/390/768/1024/1440px 无页面横向溢出或 pageerror，报告及截图 /tmp/features-qa/。没有宣称所有动画时刻逐像素相同；参考 Framer 动画时钟与新 CSS 动画时钟独立。

npm run validate 最终通过，类型无错误/警告（原剪贴板兼容 API 弃用提示保留）、Node 9/9；全站 Chromium 桌面/手机 64/64，通过后补齐负载关键值和桌面图标细节，相关 6/6 再次通过。覆盖可见循环、后台暂停、减少动效、hover/focus 教程覆盖层和链接跳转、桌面/文件鼠标关键位置、文件菜单时机、终端滚动及横向溢出。Safari/微信及真实手机未验证。仅更新新站独立 16206 预览，未改动参考代码或 6002 服务；正式归档仍需发布时重建。

## 2026-11-19 四张功能卡片教程地址修正

用户指出上一轮保留站内教程地址不符合设计。本轮只修改 Features.astro 四个卡片链接和对应交互测试：按本地设计 page.js 恢复 start.html、remote_control.html、cloudapp.html 的远程 SSH 锚点、ddnstofile.html 的文件管理锚点；统一 target=_blank、rel=noopener noreferrer。卡片画面、动画及下方站内阅读指南不变。前一轮“原站内四个教程 URL 保持”的记录由本次明确要求覆盖。

Playwright 桌面/手机全站 64/64，通过逐个点击四个链接创建新标签、准确 URL（含锚点）、opener=null、首页 URL 不变，以及原悬停/聚焦效果。测试拦截外部教程响应，仅验证浏览器跳转行为，不将此结果视为外站内容可用性验证。首次格式检查发现测试文件需二次格式化，修正后重新运行完整 validate。改动限定 2026 项目，参考代码和 6002 服务不变。

最终 npm run validate 通过，Node 9/9；独立 16206 预览已更新，宿主访问 HTTP 200。

## 2026-11-19 教程返回后遮罩残留修复

用户反馈打开新标签教程后返回，鼠标不在卡片上仍显示遮罩。新增真实点击→新标签→关闭返回→移开鼠标的回归用例，修改前桌面测试在预期 opacity=0 处失败，确认链接仍持有焦点时 :focus-within 导致残留。

仅将 Features.astro 的两处显示/缩放选择器从卡片 :focus-within 改为教程链接 :focus-visible。保留鼠标 hover、键盘 Tab 焦点提示、真实链接焦点、教程地址/新标签行为、动画及触屏常显按钮，不用 blur 强行清除键盘焦点。回归逐个覆盖四个卡片，确认鼠标返回移开隐藏，同时 Tab/Shift+Tab 回到链接重新显示。触屏不使用悬停遮罩，该专项桌面用例在触屏项目显式跳过。

验证完成：npm run validate 通过，Node 9/9；Chromium 全站 65 passed、1 skipped（上述触屏非适用用例）。新增桌面回归由失败转为通过，四张卡片均验证返回后遮罩隐藏及键盘可访问。独立 16206 预览已更新并返回 HTTP 200。改动仅限新项目，参考代码和 6002 服务未改动；Safari/微信实机未验证。

## 2026-11-19 传统手动配置流程补齐

用户要求将原阅读指南区对齐设计中的折叠式流程演示。先说明文件、方案及影响；在 Features.astro 移出原阅读指南，新增独立 workflow/Workflow.astro、controller.ts，并在 index.astro 的 Features 后挂载。原四个场景与所有设备指南完整保留在流程末尾独立折叠入口内，更新对应 SEO 导航回归。没有改动功能卡片、安装模块、商业信息或教程跳转。

外观按只读参考 legacy-flow 与 original-modules/page.js：默认收起“传统手动配置流程参考”，展开显示说明、标题、三步图标、编号和中央 672×300px 演示区。步骤包括安装客户端、创建域名、随处访问；每 3 秒切换，可悬停/点击/键盘选择。实现令牌与域名显示、服务停止到运行、模拟按钮按下/鼠标移动、浏览器加载和连接成功的动画；演示全部本地模拟，不提交令牌或发起连接。关闭、离屏、后台暂停，悬停/键盘操作暂停轮播；减少动效下停止自动轮播和装饰动画，仍可手动选步骤。

Browser plugin not available，使用 Playwright Chromium。参考与新站桌面截图对照后校准标题 32px/44.8px、72px 上下留白、内容宽度及图标；360/390/768/1024/1440px 检查无页面横向溢出与 pageerror，桌面三步、手机三步和折叠截图 /tmp/workflow-qa/，最终桌面 /tmp/workflow-qa/final-desktop.png。与参考明确差异：展开末尾额外保留原站指南折叠入口；无真实安装或跨设备浏览器验证。

全站 Chromium 桌面/手机 69 passed、1 skipped（既有桌面 hover 专项在触屏不适用）；新增测试验证默认折叠、三步/键盘选择、每 3 秒轮播、关闭/后台/减少动效暂停及恢复、原指南入口。最终微调字体/间距后 npm run validate 再次通过，类型无错误/警告，Node 9/9。仅更新新项目独立 16206 预览，原参考代码与 6002 服务未改动；正式归档发布时需重建。

## 2026-11-19 手动流程过渡与轮播停留修复

用户要求步骤转换更平滑、移除模拟鼠标，反馈同一步重复播放。先新增点击步骤后保持焦点/鼠标再推进时间的回归，修复前桌面与手机均失败。原因是轮播计时器受整个组件 hover 和 contains(activeElement) 阻断，而内部动画仍循环。

最小修改限定 workflow/controller.ts、Workflow.astro 及 workflow.spec.ts：取消鼠标停留/焦点保留的无限暂停，选择后重新计时 3 秒继续；关闭、离屏、后台、减少动效仍暂停。移除两处模拟鼠标及其样式/关键帧。步骤切换采用旧画面 300ms 淡出上移，随后新画面 300ms 淡入上移；600ms 后清理旧场景。快速切换先清理上次过渡，暂停/卸载清理过渡定时器，避免残留叠层。

npm run validate 通过，Node 9/9；Chromium 桌面/手机全站 71 passed、1 skipped（既有桌面悬停专项）。新增鼠标/焦点保留回归由失败转通过。另用真实时间浏览器采样：150ms 旧场景 opacity≈0.73、新场景 0；450ms 旧场景 0、新场景≈0.94；700ms 仅新场景显示。持续保留鼠标/焦点后自动由第二步到第三步再回第一步，快速连续选择最终仅一幅画面，鼠标节点数为 0。结果 /tmp/workflow-smooth-qa.json。未测试 Safari/微信实机。仅更新新站独立预览，原参考代码和 6002 服务未改动。

## 2026-11-19 统一步骤选中态并消除过渡空白

用户反馈三步选中样式不一致、切换仍生硬。定位到图标只对缩放/边框/阴影过渡，而底色、图标颜色、编号和标题颜色直接跳变；600ms 串行退入场在中点两幅画面均透明。新增中途透明度采样回归，修改前桌面/手机均失败。

局部修正 Workflow.astro：图标/底色/边框/光晕/编号/标题统一 360ms 过渡，编号统一加粗，选中底色和光晕统一。步骤场景采用相同缓动的 450ms 同步交叉淡入淡出，去掉 300ms 入场等待，位移从 20px 缩小为 6px；controller.ts 过渡清理同步改为 450ms。保留无模拟鼠标、每三秒轮播、焦点不阻塞轮播、关闭/后台/离屏/减少动效暂停与快速切换清理。

验证：npm run validate 通过，Node 9/9；Chromium 全站 75 passed、1 skipped。新增过渡 100/225/300ms 采样均为两幅画面同步可见且透明度和 >=0.95；三步选中后图标、编号及标题共享视觉属性一致（标题文本宽度除外）。既有连续轮播、快速选择和暂停恢复回归仍通过。390px/1440px 三个选中态截图 /tmp/workflow-blend/，无页面横向溢出，桌面截图人工查看。动画顺滑程度仍需用户在实际设备确认，Safari/微信实机未测试。修改仅限新项目流程文件、测试和本记录；原参考代码及 6002 服务未改动。

## 2026-11-19 删除设计稿之外的流程底部指南区域

按用户截图明确要求，删除 Workflow.astro 中“按需求阅读指南”、四个场景链接及“查看所有设备安装指南”整个额外区域，同时清理其专用样式与未使用的内容导入。覆盖此前保留此入口的决定；三个步骤、轮播控制器和独立指南页面保持原样。流程测试改为确认额外区域不存在，设备指南测试直接访问内容页并验证返回交互指南。

验证：npm run validate 通过，Node 9/9；全站 Chromium 桌面/手机 75 passed、1 skipped（既有触屏不适用的悬停专项）。日志 /tmp/workflow-remove-guides-validate.log 与 /tmp/workflow-remove-guides-e2e.log。构建同步到新站独立 16206 预览；参考代码与 6002 服务未改动。

## 2026-11-19 文字跳转链接取消下划线

按用户 FAQ 截图要求，global.css 基础 a 样式改为 text-decoration: none，沿用原有悬停颜色和 160ms 颜色过渡；移除 faq.css 中覆盖全局悬停色的重复链接颜色规则。链接地址、打开方式、键盘焦点提示及按钮专用样式不变。

Browser plugin not available，使用 Playwright：打开首页、展开首个 FAQ、悬停官方常见问题及答案来源链接。360/390/768/1024/1440px 均无下划线，悬停颜色从 rgb(0,88,235) 变为 rgb(0,78,214)，无横向溢出、页面/控制台错误或框架错误遮罩，页面标题正常。截图 /tmp/faq-links-390.png、/tmp/faq-links-1440.png。npm run validate 通过，Node 9/9；全站 Chromium 桌面/手机 75 passed、1 skipped。未验证 Safari/微信实机。更新独立 16206 预览，原参考文件及 6002 服务未改动。

## 2026-11-19 增强 FAQ 文字链接悬停反馈

用户反馈蓝色变化不明显，仅在 faq.css 为 FAQ 标题区和答案内文字链接增加深蓝文字 #003a9e、淡蓝底色 #dceaff 及 3px 外扩背景；悬停和键盘焦点共用提示。无下划线，不修改尺寸、字重、链接地址或按钮样式。

Browser plugin not available，Playwright 检查 390/1440px 两种链接悬停后的文字/背景色、无下划线及尺寸保持不变，无 pageerror；截图 /tmp/faq-highlight-390.png、/tmp/faq-highlight-1440.png。npm run validate 通过，完整 Chromium 回归 75 passed、1 skipped。更新新站 16206 预览，参考代码和 6002 服务未改动。

## 2026-11-19 链接恢复纯文字高亮

按用户最新要求，移除 FAQ 文字链接悬停背景色、外扩阴影及不再需要的圆角，仅保留 #003a9e 文字颜色变化。无下划线，保留键盘焦点提示。仅修改 faq.css。

npm run validate 通过；完整 Chromium 回归 75 passed、1 skipped。Playwright 在 390/1440px 检查两种 FAQ 链接，悬停文字色正确、背景透明、box-shadow 为 none、无下划线。已同步新站 16206 预览；原参考代码和服务不变。

## 2026-11-19 移除页脚底部额外三个入口

按用户红框要求，删除 Footer.astro 法务信息下方“商务洽谈、微信客服、使用帮助”一行及其专用样式。contact 锚点移到 footer，保留已有锚点目标；上方栏目商务链接、浮动客服与 FAQ 帮助弹窗不变。帮助弹窗回归改从 FAQ 无搜索结果入口触发。

npm run validate 通过，Node 9/9；全站 Chromium 75 passed、1 skipped。Playwright 390/1440px 检查额外入口已移除、页脚保留 15 个原有链接、无横向溢出；截图 /tmp/footer-trim-390.png、/tmp/footer-trim-1440.png。同步独立 16206 预览，原参考文件及 6002 服务未改动。

## 2026-11-19 刷新保留当前浏览位置

用户最新要求覆盖此前“刷新回顶部”的行为。只读验证参考页滚动 1500px 后刷新仍为 1500px。移除 SiteLayout.astro 中首页 reload 清除 hash、manual scrollRestoration 及强制 scrollTo(0) 的整段脚本；IntentNav.astro 的 load 锚点对齐仅用于首次 navigate，避免 reload/back_forward 被再次拉到锚点。采用浏览器原生位置恢复，无额外存储或页面局部加载机制。

更新 home-reload.spec.ts：首次锚点导航、刷新保留 URL、无 hash 时恢复 1500px、导航点击、保留 hash 但手动滚到 800px 后刷新仍恢复 800px。新要求回归在原实现桌面/手机均失败；最终全站 Chromium 75 passed、1 skipped，npm run validate 通过，Node 9/9。测试禁用平滑滚动并等待锚点定位结束，避免测试滚动动作互相覆盖；另以默认动效在 390/1440px 构建预览实测刷新前后均为 800px。未验证 Safari/微信实机。同步独立 16206 预览，原参考代码和 6002 服务未改动。

## 2026-11-19 礼盒悬停动画与无罩浮层对齐

对照用户截图及只读 reference/design/v2/assets/hero-refresh.js、css，定位礼盒缺少 pointerenter/leave、动画 transition 被重复规则清零，优惠卡与客服错误使用 showModal，以及优惠卡越界伪元素产生横向滚动条。

仅修改 support 模块和相关测试：礼盒桌面悬停打开、160ms 移出延迟关闭，移入卡片取消关闭；恢复 400ms 盒盖及光点过渡；悬停不抢焦点，点击仍可打开并通过关闭按钮/Esc 关闭。优惠卡和客服改用非模态 dialog.show，页面可交互、点外部关闭，不锁定 Tab；使用帮助保留模态与焦点约束。移除优惠卡越界伪元素，按设计显示两行标题及“高级套餐专享 · 点击了解”，保留既有套餐跳转目标。768px 以上恢复右下固定入口，手机保留此前不遮挡主操作的页尾入口。减少动效规则仍生效。

验证：npm run validate 通过，Node 9/9；新增悬停开盒/移出关闭、非模态状态、页面点击与无横向滚动条回归，全站 Chromium 77 passed、1 skipped。390/1024/1440px 构建预览无 pageerror、无横向溢出，卡片 scrollWidth 等于 clientWidth；截图 /tmp/support-offer-{390,1024,1440}.png 与 /tmp/support-customer-1440.png。未测试 Safari/微信实机。同步独立 16206 预览，原参考代码和 6002 服务未修改。

## 2026-11-19 移动端客服与 TCP 入口改为底部工具栏

用户反馈页脚末尾两个大图标位置不合适。仅调整 support.css 的 <768px 样式：两列固定底部工具栏，缩小机器人/礼盒并横排文字，44px 最小点击高度，常规高度 61px；添加安全区及页面底部留白。客服与优惠卡显示在工具栏上方，无遮罩；768px 以上保留原桌面入口和悬停动画。控制器与链接行为不变。

npm run validate 通过，Node 9/9；全站 Chromium 77 passed、1 skipped。更新移动端回归验证固定工具栏、高度及触摸目标；另在 360/390/767/768/1440px 检查无横向溢出、移动卡片与工具栏不重叠，二维码成功加载。截图 /tmp/mobile-support-footer.png、/tmp/mobile-support-customer.png、/tmp/mobile-support-gift.png。未验证 iOS 实机安全区，使用 CSS env 适配。同步独立 16206 预览；原参考代码和 6002 服务未变。

## 2026-11-19 移动端工具栏随页尾滚动

用户确认双入口样式，但要求取消固定。仅将移动端 support-launchers 改为正常文档流，移除固定定位及专门预留的底部空间；保持双列图标文字、点击区域、安全区内边距和无遮罩卡片。桌面布局不变。

npm run validate 通过，Node 9/9；全站 Chromium 77 passed、1 skipped。回归验证移动端首页顶部看不到入口、滚动页尾后可见；360/390px 实测页尾栏高 61px，完整显示，截图 /tmp/mobile-inline-360.png、/tmp/mobile-inline-390.png。同步独立 16206 预览，原参考代码和服务不变。

## 2026-11-19 TCP 上线标题新标签页打开控制台

按用户箭头所指，将优惠卡“新功能 TCP 上线”从文本改为链接，复用 site.consoleUrl（https://web.ddnsto.com/app/），target=_blank、rel=noopener noreferrer；保持原字号和间距。下方套餐链接与礼盒开关不变。

npm run validate 通过，Node 9/9；全站 Chromium 77 passed、1 skipped。390/1440px 实际点击均产生新标签页、目标 URL 正确、原页面 URL 不变且 opener 为 null；测试拦截控制台响应，不涉及真实登录操作。同步独立 16206 预览，参考代码及服务未改动。

## 2026-11-19 控制台链接点击后收起礼盒浮层

用户反馈打开控制台后返回官网，优惠浮层仍显示。新增桌面/手机真实 popup 回归，在原实现均复现失败。为 TCP 上线链接添加 data-offer-console，在现有点击处理器中调用 close(false)，同步关闭卡片、清理定时器、复位礼盒与 aria-expanded，不阻止原生新标签页导航、不主动抢回焦点。

npm run validate 通过，Node 9/9；全站 Chromium 79 passed、1 skipped。回归验证新标签页目标正确、返回原页后浮层隐藏且礼盒复位、再次点击仍可打开；控制台响应由测试拦截。同步独立 16206 预览，原参考文件和服务不变。

## 2026-11-19 首页滚动入场动效

用户要求参考设计稿下滑入场效果。只读原 original-modules/page.js 确认功能卡片 opacity 0→1、y 20→0、500ms、once 模式及延迟。新增 src/lib/scrollReveal.ts，由首页单独初始化，使用 IntersectionObserver + Web Animations API；区块标题、场景/安装主体、套餐/功能卡片、FAQ 与页脚分组首次进入视口时淡入上移，卡片按序延迟 80ms。无新增依赖，不修改业务控制器或原设计文件。

采用渐进增强：正文默认可见，脚本禁用/不支持 API 时正常阅读；初始视口、刷新恢复位置处的内容不额外隐藏；减少动效时直接显示，偏好变化/页面后台/键盘进入时取消正在播放的效果。动画结束清理，不重复播放；pagehide 清理观察及动画，pageshow 恢复未播放元素观察。

npm run validate 通过，Node 9/9；全站 Chromium 83 passed、1 skipped。新增桌面/手机回归验证 500ms/20px 入场、首次播放、最终可见及减少动效；既有刷新保留位置、锚点导航、无 JS 正文和业务流程通过。390/1440px 实际采样进入中透明度约 0.28–0.40、后续卡片错峰等待，结束后完整显示，无 pageerror/横向溢出；截图 /tmp/reveal-{390,1440}-{enter,done}.png。Safari/微信实机未测试。同步独立 16206 预览，参考代码和 6002 服务不变。

## 2026-11-19 免费使用新标签页打开

按用户要求，Hero.astro 的“免费使用”链接增加 target=_blank 与 rel=noopener noreferrer，控制台地址和其他首屏链接保持不变。npm run validate 通过，Node 9/9；全站 Chromium 83 passed、1 skipped。390/1440px 实际点击验证产生新标签页、目标 https://web.ddnsto.com/app/、原页面保留、opener 为 null；测试拦截外部响应。同步独立 16206 预览，参考代码和服务未改动。

## 2026-11-19 首次纳入 Git

检查当前未跟踪的独立 2026 官网工程，保留源码、资源、锁文件、测试、开发文档和已登记设计/验收快照。依赖、构建产物、测试结果与发布归档沿用已有忽略规则；补充日志、系统元数据和 TypeScript 增量缓存忽略规则，不删除本地文件。扫描未发现私钥或常见访问令牌格式；README 更新为实际 M7 后维护状态。提交范围仅新项目目录，不包含旧官网改动。最近业务校验 npm run validate 通过、Node 9/9、Chromium 83 passed/1 skipped；本次仅补充文档与忽略规则。

## 2026-11-19 迁移旧官网统计与全站控制台来源参数

按用户确认沿用百度 ID 5f1bc900ab954d0d1e03eb7f29aba601、GA4 G-1QGR1XG068，仅 SITE_ENV=production 加载。公共布局覆盖首页、指南页与 404；普通脚本定义全局 gtag，使用原生 arguments 入队，先初始化队列再异步加载 Google SDK。客户端从服务端输出的 data-analytics-enabled 读取开关，避免直接读取不可见的 SITE_ENV 导致跳过事件。

Header 顶部/手机菜单保留 click_login_console 和 navbar_desktop/navbar_mobile；Hero 免费使用保留 click_free_use、hero；language 固定 zh。三个入口均额外上报 ddnsto_outbound_click，send_to/source/type 沿用旧值；单个统计失败不会阻断跳转或菜单关闭。其他入口的自定义事件仍待用户确认。

全站公开控制台入口补齐 utm_source=website&utm_medium=website，普通入口进入 #/devices，套餐购买保留 #/plans?entry=purchase。覆盖共享控制台 URL、首页安装设计数据、设备指南和场景指南的控制台链接；商业事实来源元数据保留原 URL。没有修改参考文件、旧官网、依赖版本或共享预览服务，未部署。

验证：npm run validate 通过，Node 12/12，类型 0 错误/警告（已有 execCommand 弃用提示 2 项）。生产构建通过，SITE_ENV=production node --test tests/analytics.test.mjs 3/3，检查全站每页脚本恰好加载一次及链接参数；生产模式 analytics.spec.ts 桌面/手机 2/2，覆盖原生 Arguments、每次两个事件、无 SDK 响应及 SDK 抛错时导航与菜单关闭。

Browser plugin not available，使用 Playwright。本地生产静态产物 http://127.0.0.1:16211/ 加载真实 Google SDK，拦截 collect 请求避免污染正式数据；三个按钮各生成一次对应事件和一次 ddnsto_outbound_click，Measurement ID 正确，page_view 恰好一次。1440×900、390×844 页面正常，无控制台错误；截图 /tmp/ddnsto-analytics-desktop.png、/tmp/ddnsto-analytics-mobile.png。实际后台到账、Safari/微信实机未验证；测试服务已停止。

初次全量出现教程弹窗返回焦点失败，后续通过；并行构建/修改文件期间另一次运行出现动画与安装流程超时，安装用例日志含导航和 DOM 替换。停止构建和修改文件后独立执行 npm run test:e2e -- --workers=2，85 passed、1 skipped（移动端不适用的悬停测试）。没有修改无关动画或焦点实现。

下一步：用户确认新增入口自定义事件范围；正式部署后验收统计后台接收。当前 dist 已恢复默认预览构建，未更新 16206 共享预览。

## 2026-11-19 启动最新本地预览

按用户要求将当前预览 dist 同步到既有 ddnsto-homepage-2026-preview Nginx 容器并启动，IPv4 地址 http://192.168.9.3:16206/。宿主网络请求 HTTP 200，首页正文与 UTM 参数存在；默认预览不启用真实统计，data-analytics-enabled 未开启。保留 noindex/no-store，不修改原 6002 服务或正式站点。用户终端访问待实测。

## 2026-11-19 需求导航控制台入口补齐事件

按用户要求为 IntentNav “进入控制台”接入 click_login_console、ddnsto_outbound_click，复用 analytics.ts，section 使用 intent_nav；Google ID 与其他参数保持一致。仍仅生产环境启用。事件调用逐个 try/catch，不阻止默认跳转、不等待网络响应；原生链接、新标签页与菜单行为保持。

npm run validate 通过，Node 12/12；生产模式 analytics.spec.ts 桌面/手机 2/2，检查新入口每次两个事件及全部已埋点按钮在 gtag 缺失或抛错时仍打开正确 URL，手机菜单正常关闭，无 pageerror。初次测试尝试把全局函数重定义为 getter 被浏览器禁止，调整为对可写函数值模拟缺失/抛错，未修改业务实现规避测试。最终全站 npm run test:e2e -- --workers=2：85 passed、1 skipped。沿用 Playwright（Browser plugin not available）。

同步最新默认预览产物到 http://192.168.9.3:16206/，宿主网络 HTTP 200 且新入口标记存在；预览不发真实统计，未部署生产。未改旧官网或无关业务。其余新增入口自定义事件仍待用户确认。

## 2026-11-26 新版 original-preview 可行性分析（未实施）

用户要求先分析新版官网优化方案，并明确保护原 6002 预览、清理多余文件与静态资源。本轮只读检查原型与现有实现，未修改业务源码、参考源目录或发布服务。

本次用户提供的新视觉参考为 /projects/workspace-codex/linkease/ddnsto-meta/.site-design/ddnsto-original-prototype，预览 /original-preview/?v=tcp-plan。DEVELOPMENT 现有 minimal/v2 基准与本次参考不同；实施前须同步基准说明及来源清单，以用户最新参考为准。

已确认差异：白底蓝色改为深色青紫；首页改为 Hero → Features → Scenarios → Installation → Pricing → FAQ；首屏变为 Windows/macOS 安装入口与三步演示；场景改为 NAS/IT/智能家居/AI 用户；安装区增加软件/脚本/AI 三种方式和终端入口；FAQ 变为分组折叠；移动端客服和礼盒在新原型固定显示，与现站页尾布局不同。原型 390px 首屏浮动入口覆盖演示边缘，实施需专门校正避让。

业务边界：原型扫码明确使用占位二维码和 DEMO_TOKEN_NOT_VALID，不能作为真实账号服务；AI 安装是复制提示词。原型标准套餐 2.20 元/月起，与已确认内容源 2.00 元/月起冲突，需核实后再改；语言切换也超出现有中文单版本范围。建议保留 Astro 静态输出、独立指南路由、SEO、生产统计和统一业务内容源，按模块迁移新视觉及必要交互。

清理计划：实施时在新项目内检查源码、CSS、动态资源路径、测试与文档引用；移除替换后确实无用的模块、资源、旧基准及其失效采集脚本，不复制原型整个 public/out/node_modules。旧 reference 约 11MB，M1 截图约 1.6MB，需在新基准与引用替换后清理；FAQ 图片当前仍被内容使用，不能直接按首页显示情况删除。本轮尚未执行删除。

验证：局域网地址请求超时，本机 http://127.0.0.1:6002/original-preview/ 返回 200；未启动、停止或构建原型服务。当前项目 npm ci --ignore-scripts 完成，系统 Node 22.23.1 不满足要求，使用 npx 临时 Node 22.23.4 启动独立 16216 分析服务。Browser plugin not available，使用临时目录已有 Playwright，在 zh-CN、减少动效、1440×900 / 390×900 下截图并逐段滚动检查；两站均无 pageerror、无整页横向溢出，原型 AI 标签切换后提示词可见。截图与临时脚本在 /tmp/fea0-*；这不是实施验收，未执行 validate/完整 E2E 或实机测试。分析结束停止本次 16216 服务，保留原 6002。

下一步：按基准冻结 → 全局与首屏 → 功能/场景 → 安装 → 套餐/FAQ/客服 → 清理与全量回归顺序实施。验收包含 360/390/768/1024/1440px、固定语言与动画状态的截图差异、关键交互、静态 SEO 和资源引用检查。

## 2026-11-26 新原型改造 M1：基准与回归

按用户新指令制定独立 M1–M6 计划，每阶段任务树、可测试验收、最多 3 轮优化和确认节点见 refresh-2026/PLAN.md。完整阅读开发规范/架构/进度；本轮定位与影响、功能保留表见 refresh-2026/M1.md。DEVELOPMENT 更新本轮基准指向，ARCHITECTURE/MILESTONES 区分新旧轮次；历史验收记录保留。

只新增只读采集脚本 scripts/capture-refresh-baseline.mjs、计划、报告及精简哈希/测量清单；未修改 src/public/tests、依赖或参考代码，未删除任何原功能。新增问题 D1–D3 已向用户提出，未答复不视为默认确认；M1 不依赖这些决策，后续受影响实现须等待。手机客服位置另记 D4，M5 前确认。

使用项目自己的 Playwright（Browser plugin not available），中文/减少动效/Chromium 159.0.8154.6；两站五宽度共 10 组，28 张截图，8 个原型交互检查。现站无溢出、页面/控制台异常、失败资源或断图；参考存在手机悬浮遮挡、favicon 404、unload 策略提示，已编号登记。53 个原型源码/公开资源前后 SHA-256 一致，现站 src/public/tests 聚合哈希一致，6002 HTTP 200。源码/HTML 哈希与精简测量见 docs/refresh-2026/baseline.json，截图和原始 JSON/日志留在本项目忽略目录 artifacts/refresh-m1，不复制原型 out 或整包资源。

初检 npm run validate 通过，静态 12/12；完整 npm run test:e2e -- --workers=2：85 passed、1 skipped（原有触屏不适用的悬停专项）。第 1 轮优化修正采集脚本把隐藏懒加载图片误报为断图的问题，显式 eager+decode 后重新采集通过；业务代码未改。使用 npx 的 Node 22.23.4，不替换系统 Node。未运行真实安装、登录支付、生产后台到账或真机回归，未部署/更新共享预览。

本轮 M1 已通过自检，优化 1/3；等待用户确认进入 M2，并答复受影响范围。未开始 M2 UI 修改。

最终文档与采集脚本格式化后再次执行 npm run validate 通过，静态 12/12；node --check 与 git diff --check 通过。src/public/tests/package.json/package-lock.json 无差异。仅停止本次独立 16216 测试进程，6002 服务保留。

## 2026-11-26 新原型改造 M2：导航与首屏

用户答复确认新稿/源码及新价格，授权决定语言与扫码范围；采用中文、明确扫码演示和 AI 提示词复制，真实账号服务不在本轮范围。按已输出任务树实施局部深色导航、三步演示和安装入口，保留控制台来源参数、统计、菜单焦点与无 JS 链接。首屏安装跳转补齐 macOS 首页内容并限制场景选中查询，避免新 tab 干扰；23 个原路由保留。删除替换后的 HeroVisual、motion、旧鼠标演示测试和旧采集脚本，保留仍使用的品牌 PNG。详细文件定位、影响与优化三轮记录见 [M2](refresh-2026/M2.md)。

最终 npm run validate 通过，静态 12/12；完整 Chromium 87 passed、1 skipped（原移动端 hover 不适用）；生产统计专项桌面/手机 2/2。五宽度三状态两站 30 张截图，主要几何偏差不超过 4px，无页面错误或整页横向溢出。53 个参考源文件哈希与 M1 一致，6002 返回 200。临时 Node 22.23.4、项目 Playwright；没有修改参考代码、依赖版本或共享预览服务，没有部署。

本阶段不是整页视觉验收；功能/场景/安装/套餐/FAQ/客服依 M3–M5 继续，2.20 元价格在 M5 落地。导航暂为实色，演示选中态文字仍有色彩细节差异；真实安装、账号、支付与实机未测。M2 自检完成，优化 3/3，按用户要求等待确认进入 M3。

## 2026-11-26 M2 用户授权追加精简

用户明确同意在原 3 轮之外精简 M2；没有进入 M3。仅合并 diagram.css 的等价 CSS 简写，1516 → 928 行；精简 baseline.json 重复逐元素记录，2611 → 867 行。两文件合计减少 2332 行，保留全部参考哈希、检查结果及导航/标题测量，原始详细报告仍在本地忽略目录。没有改组件、控制器、业务入口或测试断言；M1/M2 报告同步说明记录范围。

项目 Playwright（Browser plugin not available）检查五宽度三状态：15 对截图字节一致，首屏所有元素及伪元素计算样式无差异，无页面异常/横向溢出；原型对照也通过。npm run validate 通过，静态 12/12；完整 Chromium 87 passed、1 skipped（原触屏 hover 不适用）。参考 53 个源码文件哈希未变、6002 HTTP 200。证据在 artifacts/refresh-m2-slim，重复截图与临时大型数据已清理；仅停止本次独立测试服务，不修改共享预览，未部署。跨浏览器、真机及真实安装未验证。追加精简完成，等待用户确认 M3。

## 2026-11-26 新原型改造 M3：功能、场景与首页结构

用户明确确认进入 M3。首页重排为首屏→功能→场景→安装→套餐→FAQ，手动配置参考跟随安装；功能卡片原位复用图示/动效并更新新配色、尺寸、图标和更多功能链接。新增原生 NAS/IT/智能家居/AI 人群标签页，中文内容统一在 audiences.ts；没有新依赖、图片资源或路由。原四条操作演示和需求导航放入场景区可展开入口，深链接自动展开，收起取消异步模拟；安装意图查询限定到原演示。

第 1 轮修复新增顺序测试错误及旧场景 CSS 对新面板的影响；第 2 轮修正图标/渐变/内存条/文件类型等细节。最终 validate 通过、静态 12/12、完整 Chromium 93 passed/1 skipped（原触屏 hover 不适用），生产统计专项 2/2。五宽度功能与四个人群状态共 50 张对照截图，关键几何偏差 <=4px；无页面错误或横向溢出，M2 首屏五宽度复核通过。Browser plugin not available，使用项目 Playwright 和临时 Node 22.23.4。

参考 53 个源码/公开资源哈希未变，6002 HTTP 200。未修改参考或共享预览、未部署；只停止本次独立 16216。清理提取脚本、重复截图与中间数据，最终证据在 artifacts/refresh-m3；无额外生产资源可删。折叠原功能入口和触屏常显教程按钮是明确保留差异；真实账号/安装/后台到账、跨浏览器与真机未测。详细定位/影响/验收见 refresh-2026/M3.md。本阶段完成，优化 2/3，等待确认 M4。

## 2026-11-26 新原型改造 M4：设备与安装方式

用户确认进入 M4。原位复用 19 个首页设备和全部步骤，新增软件/脚本/AI 标签及 Windows、macOS/Linux 终端入口；LEDE、ReadyNAS 保留于其他设备兼容入口。扫码明确为本地演示，命令使用无效 Token；AI 只复制提示词。保留查询参数、旧链接、各平台离线包、18 个指南和无 JS 阅读，复制失败可手动选择，过期异步结果不改变新面板焦点。没有新增依赖、图片或路由，旧安装 CSS 原位替换。

三轮优化校正 CSS 变量、继承行高、命令折叠结构及间距；最终 validate 通过，静态 12/12，完整 Chromium 97 passed / 1 skipped（原触屏 hover 不适用）。五宽度六状态两站 60 张截图，主要几何偏差 <=4px；窄屏兼容设备入口额外 42px 单独登记，无页面错误或横向溢出。四种安装命令模板与参考源码逐字一致，参考 53 文件哈希未变，6002 HTTP 200。Browser plugin not available，使用项目 Playwright 和临时 Node 22.23.4。

清理临时提取/采集脚本，证据在 artifacts/refresh-m4；未修改参考、共享预览，未部署。真实扫码/安装、真实剪贴板权限弹窗、跨浏览器和真机未测。详细范围、差异和限制见 [M4](refresh-2026/M4.md)。M4 自检完成，优化 3/3，等待用户确认进入 M5。

## 2026-11-26 新原型改造 M5：套餐、FAQ、客服与页脚

用户明确确认进入 M5。套餐按新稿统一为免费 ¥0.00/周、标准 ¥2.20/月起、进阶 ¥6.50/月起和批量套餐，保留官方购买 URL/UTM；TCP 优惠定位卡片并高亮 3.6 秒，支持重复触发、直接锚点与减少动效。FAQ 新增三组七条原生折叠问答，原 39 条内容及搜索/分类/计数/查看更多保留在可展开问题库，套餐与帮助入口会展开对应区域。页脚对齐新稿网格，保留联系、备案及独立指南 AI 入口。

三轮优化修正颜色/字号、卡片留白、TCP 焦点、客服样式和页脚跨列。validate 通过，静态 12/12；完整 Chromium 101 passed / 1 skipped（原触屏 hover 不适用）。首轮旧 workflow 手机真实时钟测试出现一次计时波动，未改流程或放宽断言，专项及后续全量通过。五宽度两站 60 张截图、50 组测量，主要几何偏差 <=4px，无页面/控制台异常、失败请求、横向溢出或浮层越界。Browser plugin not available，采用项目 Playwright、临时 Node 22.23.4。

原位替换 public/images/support/puppy.png、wechat-qr.png，来源为只读原型 public/support-puppy.png、wxqr.png，与新稿文件字节一致；不新增副本。旧 FAQ 图片仍使用并保留。移除旧套餐专用布局与隐藏 FAQ 侧栏标题；首页 AI 入口移至 FAQ，指南页保留。清理临时脚本，最终证据在 artifacts/refresh-m5。参考 53 文件哈希不变、6002 HTTP 200，未修改参考或共享预览，未部署。

明确差异：中文推荐标识、保留购买/绑定说明和完整 FAQ 库、手机固定紧凑底栏避让。真实支付/客服响应、权益到账、跨浏览器与真机未测；角色原图约 996 KiB，M6 继续整体资源体积审计。详见 [M5 验收记录](refresh-2026/M5.md)。本阶段自检完成，优化 3/3，等待用户确认 M6。

## 2026-11-26 新原型改造 M6：整体回归与资源清理（未达标）

用户明确确认进入 M6。按已输出任务树完成五宽度整页/关键状态对照、资源引用审计及跨浏览器验证。修正首页传统流程外侧和手机底部白底，保留展开态原流程；新增仅 reload 且 URL 一致时的浏览位置恢复，解决 WebKit 过时锚点问题。HTTP 复制测试修正代理 Host 与减少动效条件，未降低复制内容、非安全上下文或焦点断言。

清理五个被新稿工具替代的旧视觉/安装采集脚本及无引用 commandSource 导出；32 个 public 文件均有实际用途，保留 FAQ/指南/统计资源。两张客服 PNG 原位无损压缩，合计减少 157,468 B，解码 RGBA 一致；未新增依赖或资源副本。旧 reference/design 为规范要求保留的历史只读快照，删除确认未收到，暂保留且不进入产物。临时诊断脚本与压缩候选已清理。

第三轮针对性五配置 10/10；200 张关键状态对照与五宽度整页检查通过，主要几何偏差符合既定标准，无断图/溢出/pageerror。完整验证仍存在人群场景轮播在后台恢复与减少动效组合下的间歇失败：WebKit 手机 49 passed / 1 skipped / 1 failed（audiences.spec.ts:100），WebKit 桌面 51 passed。另一次全量进程中途退出 143，含一次 Firefox 相同用例失败，不能将该次运行算作通过。已达到三轮优化上限，停止继续修改，不掩盖失败或以重跑替代诊断。

最终分批五配置合计 251 passed / 2 skipped / 2 failed，失败均为 audiences.spec.ts:100（Firefox 桌面、WebKit 手机）。validate 通过，静态 12/12，23 路由生产 SEO 和生产统计专项 2/2 通过。实验室三页中位 LCP 为 684/400/404ms，CLS 为 0.0154/0/0，九次 HTTP 200 且无页面异常；不代表真实用户 p75/INP。参考 53 文件哈希未变、6002 HTTP 200。详细结果见 [M6 报告](refresh-2026/M6.md)。未部署、未修改参考代码或原 6002 服务。真机/微信、真实安装扫码、支付到账和统计后台未测。M6 当前未达标，等待用户确认是否继续处理剩余轮播问题；本轮不自动推进或上线。

## 2026-11-26 M6 补充处理：自检通过，待最终验收

用户明确回复“允许”继续处理剩余问题。诊断六次复现五次失败：测试在原生媒体 change 事件派发前已推进模拟时钟，形成时序竞争。仅修改 tests/e2e/audiences.spec.ts，等待媒体事件后再推进模拟时间；新增不使用 page.clock 的真实时钟用例，验证模拟后台恢复后减少动效保持选中 4.2 秒、关闭减少动效恢复轮播。未改变产品控制器、视觉、内容、依赖或资源，没有放宽原断言。

原失败配置 Firefox/WebKit 手机的模拟/真实时钟用例分别重复三次，12/12 通过。完整五配置合计 258 passed / 2 skipped / 0 failed：Chromium 桌面/手机与 Firefox 155 passed / 1 skipped，WebKit 桌面/手机 103 passed / 1 skipped；两处跳过是触屏不适用的悬停测试。新增真实时钟用例使总数增至 260。validate 通过，静态 12/12，最终格式与 git diff --check 通过。

人工查看桌面/手机实际 viewport 截图，IT 面板正常；标题/正文、框架错误层、console error/pageerror、溢出与恢复行为检查通过。Browser plugin not available，使用项目 Playwright、临时 Node 22.23.4 及已有隔离 WebKit 运行库。证据在 artifacts/refresh-m6-followup，诊断插桩和临时源码备份已清理。53 个参考文件哈希不变，6002 HTTP 200，未修改参考或共享预览，未部署。

这是用户授权后的第 1 轮补充修复。M6 自动化自检通过，等待最终视觉与范围验收；真实设备/微信、操作系统切后台、真实扫码安装、支付及统计后台未测。原失败记录保留追溯，最新结论见 [M6 报告](refresh-2026/M6.md) 的补充验收部分。旧参考快照继续按原规则保留，本次“允许”仅对应剩余问题处理。

## 2026-11-26 人工验收修正：首屏第三步加载圆环

用户反馈第三步电脑/手机加载图标不旋转。定位两处原因：HeroDiagram 保留了原型 Tailwind 的 animate-spin 类名，但本地未实现相应样式；Hero 控制器把悬停/聚焦造成的自动换步暂停同时用于图示全部动画，点选第三步即冻结。参考 Workflow.jsx 的 hover/focus 只停止换步，原型 CSS 的 spin 为 1s linear infinite。

最小修改限 src/features/hero/controller.ts、hero.css、diagram.css：增加局部 hero-access-spin 关键帧；data-running 保留自动换步语义，新增 data-animating 控制图示播放。悬停/聚焦保留当前步骤并继续图示，手动暂停、后台、离屏及减少动效仍停止。无新增依赖/图片，不修改参考。影响仅首屏三步演示，不改导航、安装、业务内容或其他模块。

新增 hero-onboarding.spec.ts 回归，先在旧实现复现 animationName 为 none 的失败，再验证两个圆环旋转矩阵随真实时间变化、点选后的焦点不冻结图示、显式暂停/后台/减少动效仍有效。三内核五配置首屏专项 30/30；完整 Chromium 桌面/手机 105 passed / 1 skipped（触屏 hover 不适用）；validate 通过，静态 12/12。此次未重复其他浏览器的全站测试。

最新构建已由既有 0.0.0.0:16206 静态预览提供；用实际预览 URL 在 390/1440px 检查，等待加载层 opacity=1 后采样，两枚圆环均为 1 秒循环，250ms 间隔的旋转矩阵不同，hover/focus 下 data-running=false、data-animating=true，无页面/控制台错误。截图和日志在 artifacts/hero-spinner；临时采样脚本已清理。原 6002 服务保留，不涉及生产部署。此前静态截图/几何测试未覆盖圆环实际旋转，此次增加行为断言补齐该缺口。

## 2026-11-26 人工验收修正：删除新稿没有的三个旧区域

用户明确要求删除截图圈出的“交互体验”“传统手动配置流程参考”“查看全部问题与搜索”，包括点击展开后的内容和不用的代码。本次授权替代此前保留这些旧功能的要求。任务树为：定位三个区域及依赖 → 删除入口、展开内容和专用实现/资源 → 保留共享导航与新稿功能 → 回归并更新记录。验收标准：三块内容不进入首页 HTML；不存在孤立入口与失效资源；新稿人群切换、安装、套餐、七条 FAQ、客服和独立指南仍可用；参考源码及 6002 服务不变。

删除旧场景 state/views/controller/styles、手动流程组件/控制器、需求导航、FAQ 搜索控制器与旧 39 条问答数据，共 9 个实现文件；删除对应 2 个失效 E2E 文件、24 张旧 FAQ 图片及无引用旧 Logo PNG。清理安装意图提示、旧 FAQ 帮助弹窗、指南旧演示链接、统计类型及滚动显现中的专用分支。需求导航原来同时负责头部高亮和高度同步，该共享行为移回 Header，避免删除模块影响主导航。保留新稿四类人群、全部安装平台与兼容入口、七条原生 FAQ、客服/TCP 浮层和 23 条内容路由。没有新增依赖，未改参考代码。

同步调整测试以覆盖当前明确范围，未删减保留功能的断言。完整 Chromium 桌面/手机 79 passed / 1 skipped；Firefox/WebKit 桌面/手机首轮 118 passed / 1 skipped / 1 failed，唯一失败为 WebKit 桌面连续遍历 19 个平台的用例达到 30 秒总时限，已完成各平台循环后在后续点击等待时超时。该首轮失败保留记录，单独复核结果见下文。两处跳过均为触屏 hover 不适用。生产统计专项 2/2 通过。首次检查还修正了删除后残留的安装意图代码，以及新测试中套餐链接选择器的笔误。

实际 16206 预览在 360/390/768/1024/1440px 五宽度验证：三块及帮助弹窗不存在，新稿 FAQ 与套餐数量正确，AI 安装和套餐 FAQ 链接有效，无页面异常/横向溢出；M3/M4/M5 对照脚本合计 170 张截图全部通过。Browser plugin not available，使用项目 Playwright、临时 Node 22.23.4 和已有隔离 WebKit 运行库。证据在 artifacts/remove-legacy 与 artifacts/refresh-m3、m4、m5。历史里程碑的保留说明仅记录当时范围，以本条最新用户授权为准；未授权删除的历史参考快照仍不进入构建产物。未部署，真实扫码安装/支付/微信与真机未测。

最终复核：超时用例未改变断言或 30 秒时限，单 worker 连续三次均通过（15.1/16.3/16.6 秒），说明存在并发执行时的总时长波动；首轮全量不是全绿，不以复跑覆盖原记录。最终 validate 通过（类型 0 errors / 0 warnings / 4 个既有提示、格式通过、构建通过、静态测试 12/12）；生产 SEO 23 路由通过。资源复审 public 剩余 7 个文件均有源码引用，旧 FAQ 目录与 Logo 不进入产物，旧 Logo 请求返回 404；53 个参考文件哈希不变，6002 与 16206 均 HTTP 200。既有 16206 预览已提供最终构建，可刷新验收三个删除区域。

## 2026-11-26 人工验收修正：批量套餐不显示购买按钮

按用户要求，Pricing.astro 仅对非 bulk 套餐输出购买链接，批量套餐保留“联系客服”。其他三个套餐的购买链接、价格和权益不变，无新增资源或依赖。同步修改现有套餐回归断言，确保批量购买入口不进入 DOM。

npm run validate 通过（静态 12/12）；commerce-support 与 refresh-commerce 桌面/手机 Chromium 专项 18/18 通过。Browser plugin not available，使用项目 Playwright；实际 16206 预览在 360/390/768/1024/1440px 检查购买入口数量为 3、批量购买不存在、联系客服可打开，无页面异常或横向溢出，并保存卡片截图到 artifacts/bulk-cta。本次未重复跨浏览器全站回归。既有本地预览已更新，未修改参考或 6002 服务，未部署。

## 2026-11-26 人工验收修正：批量套餐按钮底边对齐

用户要求“联系客服”按钮下边线与同排“购买”入口一致。定位为购买链接使用 bottom:0 绝对定位，而联系按钮仍在卡片 32px 内边距内。仅修改 pricing.css，两个入口共用底部定位，删除已经没有 DOM 对应的 bulk 购买样式；不改内容、链接或客服逻辑。

npm run validate 通过，静态测试 12/12；套餐/客服/FAQ 相关 Chromium 桌面手机测试 18/18 通过。Browser plugin not available，使用项目 Playwright 在实际 16206 预览检查 360/390/768/1024/1440px：同排入口底边差不超过 1px、均距卡片外底边 1px，无内容重叠/横向溢出/页面异常，联系客服可正常打开。截图和尺寸证据在 artifacts/bulk-align；未重复其他浏览器全站回归。既有预览构建已更新，参考代码及 6002 服务未改动。

## 2026-11-26 批量套餐底部留白修正

用户指出上次按点击区域底边对齐导致灰色按钮贴住卡片边框；应按可见内容保留底部间距。仅给 package-contact 增加 bottom:12px，与购买链接原有 12px 底部内边距对应，其他购买入口不变。上条几何验收采用了错误的视觉标准，本次以灰色按钮可见底边和购买文字区域为准。

validate 通过，静态 12/12；相关桌面/手机 Chromium 交互 18/18 通过。实际预览五宽度 360/390/768/1024/1440px 的按钮距卡片外边缘均为 13px（含 1px 边框），没有内容重叠或横向溢出，桌面截图确认底部留白。证据 artifacts/bulk-spacing。预览已更新；未改参考，未部署，未重复跨浏览器全站检查。

## 2026-11-26 TCP 套餐入口与三次呼吸动画核验

用户要求 TCP 浮层“高级套餐专享 · 查看套餐”跳转套餐并让进阶套餐呼吸三次。对照只读原型 FloatingSupport.jsx、Pricing.jsx 和 globals.css，现有 data-offer-plan 跳转、青色边框/外发光及 1.2s ease-in-out × 3（总 3.6s）已实现；此次仅将入口“点击了解”统一为“查看套餐”，未重写正确的动画控制器。

新增真实时钟回归，验证锚点、滚动位置、动画持续时间/循环次数/颜色及后两轮亮暗变化、结束隐藏；已有回归继续验证重复点击重播、浮层关闭、焦点及减少动效。说明：与参考一致，动画随点击启动，初始平滑滚动会与第一轮重叠。validate 通过（静态 12/12），相关 Chromium 桌面/手机 20/20 通过。实际 16206 预览在 390/1440px 点击后定位约 100px，1.8s 时青色环可见、循环次数为 3；截图与日志 artifacts/tcp-plan。Browser plugin not available，使用项目 Playwright；未重复其他浏览器全站检查，未改参考或 6002 服务，未部署。

## 2026-11-26 TCP 跳转后套餐标题被裁切

用户截图显示“简单、透明的价格”顶部被截断。2560px Chromium 复现：点击 TCP 套餐锚点后 #pricing.scrollTop=103，标题相对区域顶部为 -15px。根因是 #pricing 的 overflow:hidden 创建滚动容器，浏览器定位后代锚点时同时滚动了该容器；此前只检查目标卡片与动画，未检查祖先内部滚动。

最小修正仅将 pricing.css 中该区域 overflow:hidden 改为 overflow:clip，继续裁切背景光晕但禁止内部滚动，不改跳转控制器和动画。现有真实时钟回归增加 scrollTop=0 与标题顶部留白断言。validate 通过（静态 12/12），套餐/客服/FAQ Chromium 桌面手机 20/20 通过。实际 16206 预览检查 360/390/768/1024/1440/2560px：跳转后内部滚动均为 0，标题距区域顶部保持手机 56px、其余 88px；回看标题截图完整。证据 artifacts/pricing-clip。Browser plugin not available，使用项目 Playwright；本次未重复其他内核全站测试。预览已更新，未修改参考及 6002 服务，未部署。

## 2026-11-26 删除套餐底部说明

按用户红框范围，删除 Pricing.astro 中“ 一台设备，一个套餐……”整段说明及“查看套餐常见问题”链接，同时删除 pricing-footnote 专用样式。套餐卡片、购买/客服入口和独立 FAQ 区域保留。同步移除现有测试中已删除链接的点击，改为检查该段不存在，其他断言保留。

validate 通过（静态 12/12），相关 Chromium 桌面/手机交互 20/20 通过；实际 16206 预览在 390/1440px 确认该段不存在、四张套餐卡与七条 FAQ 保留，截图 artifacts/pricing-footnote。预览已更新，未修改参考或 6002 服务，未部署；本次未重复跨浏览器全站回归。

## 2026-11-26 去除刷新后的进阶套餐蓝色焦点框

用户要求去掉刷新 /#advanced-plan 后出现的外侧蓝色边框。该轮廓来自全局 [tabindex]:focus-visible，卡片由 SupportHub 在锚点初始化时聚焦；与青色三次呼吸环不同。仅在 pricing.css 为 #advanced-plan:focus 设置 outline:none，保留焦点定位、青色动画及其内部购买链接的键盘焦点样式。

现有回归增加带锚点刷新、聚焦及无 outline 检查。validate 通过（静态 12/12），相关 Chromium 桌面/手机 20/20 通过；实际 16206 预览在 390/1440px 刷新确认蓝框消失，购买链接聚焦仍有 solid 轮廓。截图及日志 artifacts/plan-focus。预览已更新，未修改参考及 6002 服务，未部署；未重复跨浏览器全站检查。

## 2026-11-26 人群标签右侧面板淡入淡出

用户指出左侧人群切换时右侧缺少过渡。只读原型 Scenarios.jsx 使用 AnimatePresence mode=wait，退出 opacity 1→0、新面板 opacity 0→1，各 duration:0.4。原 AudienceTabs 仅同步切换 hidden，没有内容过渡。

仅修改 audiences.ts，以原生 Web Animations 实现旧面板 400ms 淡出后新面板 400ms 淡入；一次仅显示一个面板。重复选择当前项不重播，连续切换取消旧动画/回调并以当前透明度退出，最终展示最后选择。自动轮播复用同一过渡；减少动效、后台、离屏与组件移除会取消动画并恢复最终选中面板，保持原有键盘、自动轮播暂停和无 JS 阅读。未新增依赖、样式副本或资源。

validate 通过（静态 12/12）；人群区 Chromium 桌面/手机 10/10、Firefox 桌面与 WebKit 桌面/手机 15/15，共 25/25 通过。新增断言覆盖旧/新面板中间透明度、快速连点、单面板显示及减少动效。实际 16206 预览 390/1440px 每 100ms 采样确认旧面板透明度从 1 降至约 0.003，新面板从约 0.089 升至 1；另查 360/768/1024px 最终面板及无横向溢出。截图与测试日志 artifacts/audience-fade。Browser plugin not available，使用项目 Playwright 和已有隔离 WebKit 运行库。预览已更新，参考与 6002 服务未修改，未部署；未重复其他模块全站回归。

## 2026-11-26 官方支持列表与平台教程新地址

按用户指定，“官方支持列表”改为 https://doc.istoreos.com/zh/guide/ddnsto/quickstart/ 。从该页实际导航核对 18 个现有平台，将 installation.ts、installationDesign.json 内安装教程地址更新到 quickstart/install-guide/，同步安装内容来源链接和 Windows 安装方式入口 installMethods.ts，首页与独立设备页保持一致。下载包、控制台地址及安装步骤不变。macOS 专属新路径返回 404；用户明确同意改用快速入门页，已更新 homeInstallation.ts，未捏造专属教程。

2026-11-26 在线检查 18 个平台教程加快速入门共 19 个唯一 URL，全部 HTTP 200，核对页面标题，记录 artifacts/install-links/urls.json。validate 通过（静态 12/12），安装及独立内容页 Chromium 桌面/手机专项 14/14 通过；实际 16206 预览 390/1440px 核对官方支持列表、群晖、威联通及 macOS 链接均正确。日志 artifacts/install-links/check.log。首轮验证因继续完善首页覆盖数据而主动中止，以最终完整运行结果为准。预览已更新，未修改参考及 6002 服务，未部署，未改变其他文档导航入口。

## 2026-11-26 无对应教程时隐藏入口

用户最新要求替代上一条 macOS 跳转快速入门的决定：没有对应教程时隐藏“更多教程”。homeInstallation.ts 的 macOS 与 installMethods.ts 中原先仅指向页内锚点的 macOS / Linux 合并终端入口标记为空教程 URL；installation 控制器据此隐藏链接并移除 href，切换到有对应教程的平台恢复可见及正确地址。官方支持列表仍指向快速入门，安装步骤及下载入口不变。

validate 通过（静态 12/12），安装/安装方式 Chromium 桌面手机测试 14/14 通过；现有平台遍历断言增加无教程时不可见且无 href、有教程时可见。实际 16206 预览在 390/1440px 依次切换 macOS→群晖→macOS/Linux 终端→Windows 终端，隐藏与恢复均正确。日志 artifacts/missing-tutorial。预览已更新，未改参考或 6002 服务，未部署；未重复其他浏览器全站回归。

## 2026-11-26 补回威联通配置详情入口

根据用户两张对照截图，在威联通“下载安装包”步骤的下载链接旁补充“查看配置详情”，指向 https://doc.istoreos.com/zh/guide/ddnsto/quickstart/install-guide/qnap.html 。在线核对该官方页面包含 WEB 服务提示、安装及 DDNSTO 配置说明。仅更新 installation.ts 和 installationDesign.json 对应步骤链接数据，首页与独立指南同步，无组件/样式重构。

validate 通过（静态 12/12），安装 Chromium 桌面手机 10/10 通过。实际 16206 预览 390/1440px 确认配置详情与下载入口同时可见、配置地址正确且无横向溢出，截图与日志 artifacts/qnap-config。预览已更新，未修改参考或 6002 服务，未部署；未重复其他浏览器全站回归。

## 2026-11-26 安装步骤相邻链接空格

按用户要求，Installation.astro 的步骤链接输出在第二个及后续链接前插入一个文本空格，使“下载威联通安装包 查看配置详情”分隔显示。链接地址与逻辑不变。

validate 通过（静态 12/12）；实际 16206 预览 390/1440px 浏览器检查确认两链接之间存在一个空格，渲染间距约 4.45px。预览已更新，未重复全套 E2E；未改参考、未部署。

## 2026-11-26 删除其他设备兼容入口

按用户红框，删除首页左侧“其他设备（兼容入口）”折叠区及 Koolcenter Lede、ReadyNAS 按钮，同时清理 other-platforms 专用 CSS 和控制器自动展开逻辑。保留独立设备指南及已有 platform 查询参数/深链接对应的安装内容，避免破坏历史地址；其他平台和终端安装入口不变。

validate 通过（静态 12/12）；安装与独立内容页 Chromium 桌面手机 14/14 通过。现有平台遍历回归对这两个平台改从旧查询参数访问，并检查侧栏按钮不存在。实际 16206 预览在 390/1440px 确认红框区域不存在、Windows 终端安装正常，截图与日志 artifacts/remove-other-platforms。预览已更新，参考及 6002 服务未改动，未部署；本次未重复其他浏览器全站回归。

## 2026-11-26 真实扫码接入 M1：模块与联调入口完成，待用户真实扫码

用户确认：www.ddnsto.com 跳转至 web.ddnsto.com，使用正式后端联调。按已输出任务树执行 M1（认证链路），M2 安装命令接入与 M3 正式环境验收见 docs/install-auth/PLAN.md，未擅自进入下一阶段。

只读核对 console-2026 的 auth/api.ts、wechat-login-panel.tsx、helpers.ts 和 runtime-host.ts：login_status 返回 state；SSO JSONP 返回二维码内容与 event_id；longpoll 返回的凭据仅用于 signal_login；最终安装令牌读取 profile[0].token。新增独立 api/session 模块处理凭据分离、已登录复用、限时等待、失败恢复、令牌同步、取消及刷新过期结果隔离。令牌仅存于 Session 内存，不写入状态消息、URL、日志、localStorage/sessionStorage；只有有效账号及非空设备令牌才进入 authenticated。

新增明确 opt-in 的开发验收页 /__install-auth/ 和仅允许认证端点的代理（INSTALL_AUTH_CHECK=1）。新服务在 0.0.0.0:16216，现有 16206 静态预览和 6002 参考继续运行。开发代理验证上游 TLS，拒绝无关 API、非预期方法及跨来源请求，不提供任意目标代理。验收页使用 qrcode 生成 PNG，隐藏令牌原文，取消仅清除本页内存、不退出控制台。加入 qrcode/@types/qrcode 并更新 lockfile；安装审计 0 vulnerabilities。正式构建未包含验收页或认证模块代码，16206 的 /__install-auth/ 返回 404，16216 返回 200 且 noindex；未部署。

验证：validate 通过（0 errors / 0 warnings / 4 个既有提示、静态 12/12）；专用认证 Chromium 桌面/手机及 Firefox 21/21，通过登录成功、CSRF/扫码凭据传递、缺失设备令牌拒绝成功、signal 失败后的状态核实、过期、网络失败、取消/刷新、JSONP 清理、代理访问限制及令牌不落 DOM/存储；原安装及内容路由回归 14/14 通过。初次格式检查发现新测试格式不一致，格式化后完整 validate 通过；不以初次结果算通过。证据 artifacts/install-auth-validate.log、install-auth-e2e.log、install-auth-regression.log。

真实后端只做匿名链路验证：www→web 跳转正常；login_status 与 profile HTTP 200；本地浏览器取得正式 SSO 二维码，进入 scanning，图片可见，无 pageerror，取消有效。SSO longpoll OPTIONS 对 web 来源返回 200，Access-Control-Allow-Origin 为 *（轮询不携带凭据）；这不替代正式域名完整浏览器验证。真实二维码探测记录 artifacts/install-auth/real-probe.json（不含 state、二维码原文、Cookie 或令牌）。

已请用户打开 http://192.168.99.2:16216/__install-auth/ 完成微信扫码，只反馈成功/错误，不发送令牌。目前尚未收到真实扫码结果，因此 M1 未完成真实账号闭环验收，不宣称已取得真实设备令牌。首页现有演示界面与命令保持原状，待 M1 验收及用户确认后才进入 M2。微信内长按识别和正式域名会话仍待实测；参考项目只读，未执行安装命令或创建业务设备。

## 2026-11-26 M1 真实扫码反馈：本地 SSO Cookie 冲突修复（第 1 轮）

用户真实扫码后收到“扫码后登录状态未同步”。按 diagnosing-bugs 流程建立匿名复现：先获取业务 login_status，再获取 SSO 二维码，最后再次读取业务状态，仅比较值是否一致、不输出值。修复前同一浏览器的 sessionid 被替换、state 改变（csrftoken 未变），证明本地代理将 web 与 sso 两个正式域名的同名会话 Cookie 合并，导致二维码关联的业务会话丢失。

修正仅限开发代理：SSO 请求不携带本地业务 Cookie，SSO 响应不下发 Set-Cookie；二维码内容/event_id 与长轮询照常传递。业务 API Cookie、CSRF 与正常登录后的 Set-Cookie 完整保留。未修改正式后端或跳过登录状态校验，未靠延长重试掩盖问题。配置重新启动后真实匿名复现通过：获取二维码前后 sessionid、state 均保持一致。

新增 tests/install-auth-proxy.test.mjs 使用实际代理钩子，先在旧代码失败，再在修正后 2/2 通过，覆盖 SSO 隔离与业务会话保留。原模拟登录测试未覆盖两个上游服务响应 Cookie 的冲突，这是此前自动化未发现该问题的原因。已更新计划中的代理约束。匿名复现脚本仅临时使用，不保留真实 Cookie、二维码原文或令牌；最终清理脚本。

已重新请用户刷新 http://192.168.99.2:16216/__install-auth/ 生成新二维码复测，旧二维码不再使用。当前只确认本地会话覆盖问题修复，真实账号的登录/设备令牌闭环仍待用户反馈；未进入 M2。

补充验收：最终 validate 通过（静态测试 14/14，含新增代理回归），认证 Chromium 桌面/手机和 Firefox 21/21 通过，日志 artifacts/install-auth-debug/regression.log。临时诊断脚本已删除，无调试凭据日志。用户随后明确反馈新二维码扫码后显示“登录成功，已取得设备令牌（不显示原文）”，真实正式后端扫码→网页会话→profile 设备令牌闭环验收成功。M1 通过，等待用户确认进入 M2；当前首页依然保留演示，尚未把真实令牌用于安装命令，未执行安装、未部署。

## 2026-11-26 真实扫码 M2：接入首页安装命令（通过，待确认 M3）

用户回复“是”确认进入 M2。按任务树复用 M1 认证模块、替换模拟扫码、统一设备令牌命令生成、取消/切换清理，再验证现有安装流程；未进入 M3 或部署。首页 Methods.astro 使用真实二维码及加载/同步/错误/刷新状态，Installation.astro 仅在 opt-in 开发模式配置本地 SSO 代理。controller.ts 在 profile 验证成功后才展示和启用复制，删除模拟成功入口及 demoCommand，占位 SVG 专用样式同步删除。

commands.mjs 统一校验和转义 POSIX/PowerShell 令牌参数；curl、wget、下载后执行与 Windows 命令的展示、复制、手动复制使用同一生成结果。初始静态 HTML 不输出带令牌命令；取消、切换平台/安装方式、离开页面及组件卸载清除内存与命令 DOM，旧请求不能覆盖新状态。AI 提示词继续使用手填 token，不自动注入真实凭据。无 JavaScript 时软件教程保持可读，并提示扫码需要 JavaScript；不展示空的命令框。旧视觉检查脚本对当前项目改用固定测试账号数据，参考原型继续只读。

验证与自检：

- Node 22.23.4 执行 npm run validate 通过：0 errors / 0 warnings / 4 个既有提示，格式/构建通过，静态及命令/代理测试 17/17。命令转义测试只运行 printf 校验字面参数，没有执行安装脚本。
- 最终全站 Chromium 桌面/手机 89 通过、1 个既有手机鼠标专用用例跳过。日志 artifacts/install-auth-m2-e2e-final.log。
- 安装/命令专项 Chromium 桌面手机、Firefox、WebKit 桌面手机共 55 项最终通过；首轮 49 通过，6 项修正测试定位或降低并发复核后全部通过。日志 install-auth-m2-browser-final.log 与 install-auth-m2-browser-recheck.log。WebKit 沿用已有隔离运行库，非真实 iPhone 验收。
- M1 认证回归 21/21 通过（Chromium 桌面/手机、Firefox），日志 artifacts/install-auth-m2-auth-regression.log。
- Browser plugin not available，使用项目 Playwright。实际 16216 首页在 360/390/768/1024/1440px 核对页面标题、二维码、成功命令、无框架错误、无运行时/控制台错误及无横向溢出；390/1440px 截图已查看。证据 artifacts/install-auth-m2/visual.json、qr-_.png、ready-_.png；全部使用固定测试凭据，没有保存真实令牌或二维码。
- 自检两轮修正：更新仍期待演示命令的静态/no-JS 测试，改用 noscript p 定位无 JS 提示（getByText 忽略 noscript）。并发运行中出现一次取消断言失败，独立跨浏览器及最终全站复测均通过；WebKit 全平台遍历首次 30 秒超时，降低至两 worker、单例上限 60 秒复核实际 18.6 秒通过。最终检查使用稳定源码，未忽略失败用例。

本地验收服务 http://192.168.99.2:16216/#devices 已启用真实正式后端，可在首页选择一键脚本/终端安装后扫码；已有登录态会直接获取令牌。16206 仍为静态预览，不提供认证 API 代理；原 6002 与参考代码未改动。M1 用户真实扫码取令牌已通过，M2 首页流程自动化和布局验收通过；用户尚未在新首页完成真人扫码/复制反馈，微信内长按识别及正式域名完整会话、CSRF、跨域验收留在 M3。没有执行安装、创建设备或生产发布。按用户逐阶段确认要求，等待确认进入 M3。

## 2026-11-26 本地扫码 404 反馈：恢复联调服务

用户截图显示 Windows 终端扫码认证 HTTP 404（截图未包含地址栏，无法直接确认访问端口）。实际检查：16206 静态预览的 /api/login_status/ 返回 404；16216 联调服务已停止、连接失败。因此恢复 INSTALL_AUTH_CHECK=1 的 16216 服务，以独立进程组、关闭标准输入及日志重定向方式启动，不依赖当前交互终端。未修改认证业务逻辑或原 16206 / 6002 服务。

恢复后使用真实匿名接口在 16216 首页选择 Windows 终端并点击扫码，浏览器确认二维码图片可见、状态为“请用微信扫码确认账号”，随后取消；未保存二维码或凭据，未进行真实账号登录。三端口监听正常。本次是服务恢复，无业务代码变更，不重复全套测试；请用户使用 16216 链接重试，截图对应的实际访问地址仍未确认。仍停留 M2，未进入 M3 或部署。

## 2026-11-26 本地测试入口统一为 16206

用户提供地址栏后确认实际访问 16206 静态预览，导致认证接口 404。用户授权只保留一个本地官网服务：停止原 16206 静态预览，在同端口启动 INSTALL_AUTH_CHECK=1 的开发联调服务；通过实际局域网地址验证 Windows 终端安装按钮可取得正式二维码、取消后回到初始状态且无 pageerror，再关闭 16216。6002 设计参考服务未改动。README 和认证计划同步启动方式；此前双端口描述作为历史记录保留。

本次仅调整运行服务和文档，没有业务代码变更，未重复全套构建/E2E。扫码检查使用全新匿名浏览器，未保存真实二维码或凭据、未登录账号或执行安装。后续人工测试统一 http://192.168.99.2:16206/，刷新旧页面即可；仍停留 M2，未部署或进入 M3。

## 2026-11-27 每次获取命令必须重新扫码：影响分析，待确认会话范围

用户要求安装入口不保留登录状态，每次获取命令都重新扫码。定位 features/install-auth/session.ts 的 start()：login_status 返回 logined 时直接 complete() 取 profile；取消仅清除页面令牌，业务 Cookie 会话仍存在，故刷新或再次点击能够免扫码。只删除 localStorage 或内存复用不能解决此问题。

只读核对 console-2026/src/features/auth/api.ts：现有退出流程调用 SSO /wechat/oauth/jsonp_logout/ 和业务 /custom/logout。正式官网与控制台同属 web.ddnsto.com，直接复用退出登录接口可能影响控制台已登录会话。已向用户确认是否需要保留控制台登录；建议安装扫码使用独立临时会话，其正式实现需要后端或正式代理配合。确认前未修改认证逻辑、未调用退出接口、未改变服务；本轮为代码分析，无实现或测试通过声明。

## 2026-11-27 安装扫码独立临时会话（实现完成，真人闭环待反馈）

用户明确选择保留控制台登录，安装扫码使用独立临时会话。按已输出任务树实现 server/install-auth.mjs：每次 create 分配独立随机会话和空 Cookie 容器，仅内存保存，固定上游与限定操作。浏览器请求 credentials: omit，服务端忽略浏览器 Cookie、不输出 Set-Cookie、不调用 logout；业务与 SSO Cookie 隔离。服务端绑定 state/event_id，收到扫码事件且核实登录后才允许 profile；只返回设备令牌所需字段。成功取令牌立即移除隔离记录，取消/错误主动关闭，断网未完成清理由 240 秒 TTL 兜底。最多 200 活跃会话、每会话串行请求、8KB 请求体、35 秒上游超时；不记录会话、账号、二维码、Cookie 或令牌。

前端 api.ts 改为每轮独立 API 工厂，session.ts 删除已登录直接取令牌和二维码返回已登录时跳过扫码的路径，刷新/取消旧结果隔离仍保留。删除浏览器 JSONP/CSRF 和 Installation 的 SSO 环境分支；scripts/install-auth-dev.mjs 删除原共享认证代理，改挂同一个隔离中间件。首页命令生成/复制规则不变；辅助诊断页与视觉检查脚本同步新协议。没有修改控制台、后端项目或设计参考代码。

提供 server/start.mjs 作为正式同域隔离进程入口，但未部署或启动第二个本地官网服务。README、ARCHITECTURE、docs/install-auth/PLAN.md 已说明：正式站需要同域 /__install-auth-api/ 反代，单独发布 dist 不足以支持此功能；正式运行配置、发布归档纳入 server、进程托管、请求限制和单实例/会话亲和属于 M3。隔离服务删除其内存记录和 Cookie，不撤销设备令牌，上游遗留会话由上游自身过期机制处理。

自检：

- npm run validate 通过：0 errors / 0 warnings / 4 个既有提示，格式、构建、静态/命令/隔离服务测试 18/18。初次发现测试 Page 类型导入遗漏和格式问题，修正后完整复核通过。
- 全站 Chromium 桌面/手机 89 通过、1 个既有手机鼠标用例跳过，artifacts/install-auth-isolation-e2e.log。
- 认证状态机 Chromium 桌面/手机及 Firefox 24/24，覆盖拒绝意外已登录会话、扫码凭据/设备令牌分离、取消刷新、失败、过期和清理，artifacts/install-auth-isolation-auth.log。
- 安装扫码/安装方式/HTTP 复制跨 Chromium 桌面手机、Firefox、WebKit 桌面手机 30/30，通过成功后再次扫码、页面刷新再次扫码、控制台 Cookie 保留、错误重试、切换与晚到响应，artifacts/install-auth-isolation-browsers.log。Browser plugin not available，使用项目 Playwright；WebKit 沿用已有隔离运行库，非真人 iPhone 验收。
- 服务中间件使用真实 HTTP 请求和伪上游做集成验证，证明两轮 Cookie/state 隔离、SSO 不覆盖、成功后旧会话 410、未扫码禁止取 profile、close 幂等、TTL 与容量释放、跨域及任意端点拒绝；没有请求真实账号资料。
- 重启统一 16206 服务后，真实上游匿名 status/qr 均 HTTP 200。浏览器通过 192.168.99.2:16206 连续两次加载并请求二维码，确认两张二维码不同；预置控制台 Cookie 保持原值且 Cookie 总数不增加，pageerror 为空，取消有效。未保存二维码原文/图片或真实凭据。

仅 16206 官网与原 6002 参考继续监听，16216 未重启。已请用户刷新 16206 真人扫码成功后清除令牌并再次获取，反馈是否出现新二维码；截至记录尚未收到本次独立会话的真人扫码取令牌结果，因此不把此前共享会话成功当作本次真人闭环通过。正式域名和微信内实测仍留待 M3，本轮未执行安装、创建设备或生产部署。

## 2026-11-27 首屏青色背景呼吸光

按用户三张截图，只读核对原型 Hero.jsx 的 animate-pulse 和 globals.css，并读取 6002 实际动画关键帧：周期 2 秒、cubic-bezier(0.4,0,0.6,1)、透明度 0.3→0.5→0.3。当前 hero-glow-primary 原先固定 opacity:0.3，缺少该动画。

仅修改 src/features/hero/hero.css，复用已有背景元素、800px 大小、120px 模糊、位置和颜色，新增对应透明度动画。通过 :has(.hero-workflow[data-animating=true]) 复用首屏已有生命周期控制，默认暂停，关闭 JS 时静态；手动暂停、首屏演示离屏或后台时暂停，prefers-reduced-motion 下禁用动画并保留 0.3 静态背景。未新增资源、依赖或控制器，也未改变安装认证代码。

验证：npm run validate 通过（0 errors/0 warnings，静态及服务测试 18/18）。Browser plugin not available，使用项目 Playwright；实际 16206 的 360/390/768/1024/1440px 均验证真实时间内亮度变化、关键帧 0.3/0.5、暂停/离屏停止、减少动态效果关闭，无横向溢出及 pageerror。390/1440px 明暗截图已查看，证据 artifacts/hero-glow/check.json、各宽度截图及 hero-glow-validate.log。相对参考仅增加项目要求的暂停与减少动效支持。

全站 Chromium 回归 88 通过、1 跳过、1 失败：mobile-chromium install-methods 的错误后“取消”未回到 idle。单独复测该文件 1 通过、1 失败，仍为同一取消断言；未将此失败算通过或修改无关安装代码。此前 M2 与独立会话前的回归也记录过同类取消断言失败，本次需保留为未解决项，不能宣称全站回归全部通过。证据 artifacts/hero-glow-e2e.log、hero-glow-recheck.log。首屏动效专项均通过；16206 已热更新，6002 未改动，未部署。

## 2026-11-27：统一官网 Google 埋点与双项目事件文档

用户授权按已确认方案实施，且明确允许更新 console-2026 对应埋点文档。本次 console 仅追加 docs/ANALYTICS.md 外部官网来源章节，不修改控制台业务代码；参考原型未修改。

任务与验收：统一控制台/购买/Windows 下载分类；两个终端入口分别统计二维码展示和扫码后的首次安装命令复制；事件统一 click_ 前缀；SDK 缺失、同步抛错、异步拒绝均不得阻断业务；两个项目记录事件用途、参数、去重及统计边界。

实现：src/lib/analytics.ts 统一链接监听与静默发送；SiteLayout 安装一次监听器，Header/Hero 去掉重复事件；Pricing 添加套餐 ID；installation/controller.ts 在二维码解码展示和首次复制时记录，重试沿用轮次，取消/清除/切换重置。移除 click_free_use 与 ddnsto_outbound_click，不上传令牌、命令或认证数据。开发预览不发送，正式属性 ID 沿用 G-1QGR1XG068。业务不等待发送，失败允许漏报、不补报，不改变用户界面。

文档：[全部 7 个自定义事件及参数](ANALYTICS.md)，同步 README、ARCHITECTURE，以及 /projects/workspace-codex/linkease/ddns-fe/console-2026/docs/ANALYTICS.md。复制是约定的扫码转化代理指标，不等于安装成功；剪贴板失败也按首次点击计数，AI 复制不计入。

验证（Node 22.23.4）：

- npm run validate 通过：类型 0 errors / 0 warnings（5 条废弃 API hints，包含测试中的剪贴板故障模拟），格式、构建及静态测试 18/18 通过。
- 生产环境埋点专项 Chromium 桌面/手机 16/16 通过，验证实际链接分类、参数、两个平台、二维码失败、重试去重、新轮重置、剪贴板失败，以及 SDK 缺失/同步异常/异步拒绝时导航、购买、下载、扫码与复制仍完成。Google/Baidu 网络被拦截，不产生真实统计。
- 首轮测试注入因生产脚本定义的 gtag 属性不可重新配置而失败；改为赋值替换可写函数后通过。未为通过测试更改生产初始化逻辑。
- 全站 Chromium 101 通过、1 跳过、2 失败。失败为 install-methods.spec.ts:36 错误后取消未返回 idle，在桌面和手机均复现；上一条首屏光晕进度已记录该未解决问题。本次未修改无关取消逻辑，不宣称全站通过。
- 证据：artifacts/analytics-production-tests.log、artifacts/analytics-final-checks.log。两个仓库相关 diff 空白检查通过。

本次埋点专项达标；遗留取消问题仍待处理。未部署，未核验真实 GA 后台入库或自定义维度；现有 16206 预览服务保留且不开启真实统计，6002 参考服务未变更。

## 2026-11-27 首屏高屏留白收紧

用户截图要求减小导航与首屏正文之间的留白。只读核对最新 original-preview 与 Hero.jsx：原型仍采用大首屏布局；当前 .hero 的 min-height:calc(100vh - 81px) 配合垂直居中，在 2560×1271 下将正文推至 y=495.5。按本次用户要求适当收紧，仅将 src/features/hero/hero.css 的最小高度改为 min(calc(100vh - 81px), 900px)，给随视口增长的留白设置上限，保留原内边距、内容大小及移动端布局规则。该尺寸正文 y=350.5，上移 145px；1440×900 首屏高度仍为 819px，390px 手机正文仍为 y=120。首屏变矮使后续功能区域相应前移。

Browser plugin not available，使用项目 Playwright 验证现有 16206 服务，未另开人工预览或更改 6002。360/390/768/1024/1440/2560px 页面身份、正文、错误覆盖层、横向溢出、pageerror 及首屏三步切换均正常；查看 2560 与 390 截图确认排版。临时截图 /tmp/ddnsto-spacing-{width}.png，检查日志 /tmp/ddnsto-hero-spacing-checks.log。

Node 22.23.4 下 npm run validate 通过（静态测试 18/18），完整 Chromium 桌面/手机回归 103 通过、1 个触屏悬停用例跳过。此前安装取消断言本轮通过，但本次仅调整 CSS，不据此声称已经修复该间歇性问题。未验证其他浏览器及真人设备，未部署；16206 已热更新。

### 首屏留白微调确认

用户希望在上一版基础上略增间距。仅将 hero.css 高度上限从 900px 调至 940px：2560×1271 下正文顶部由 350.5 变为 370.5px，上方留白增加 20px；1440×900 与 390×844 正文位置保持不变，均无横向溢出。现有 16206 已热更新。

npm run validate 通过；首屏交互及导航 Chromium 桌面/手机专项 14/14 通过，日志 /tmp/ddnsto-spacing-adjust.log。本次未重复其他模块全站回归，上一轮全站结果见上文；未部署。

### 首屏上方间距再增加 70px

按用户追加要求，将 hero.css 高度上限从 940px 调至 1080px。垂直居中下，2560×1271 正文顶部由 370.5px 变为 440.5px，上方间距准确增加 70px。1440×900 和 390×844 正文位置保持不变，三种尺寸无横向溢出。仅调整这一项样式，16206 已热更新，参考服务未变。

npm run validate 通过，首屏与导航 Chromium 桌面/手机专项 14/14 通过，日志 /tmp/ddnsto-spacing-plus70.log。本次未重复全站或其他浏览器回归，未部署。

## 2026-11-27 TCP 优惠标题改为套餐定位

按用户要求，将优惠弹层“新功能 TCP 上线”从控制台外链改为与下方“高级套餐专享 · 查看套餐”相同的 data-offer-plan 链接：首页定位 #advanced-plan，其他页面返回 /#advanced-plan；复用关闭弹层、聚焦进阶套餐及三次呼吸高亮。删除 data-offer-console 专用分支及不再使用的 site 导入，将专用样式名 gift-console 改为 gift-announcement，视觉样式不变。

统一埋点仅匹配控制台/购买/下载地址，改为页内链接后不再发送此入口的 click_login_console，也不新增套餐定位事件；更新 ANALYTICS.md 统计边界。调整旧控制台跳转测试及双入口选择器，新增断言验证标题点击定位套餐、显示高亮、关闭弹层、不开新标签且不发送事件。

npm run validate 通过（静态测试 18/18）；Chromium 桌面/手机套餐客服、套餐高亮、埋点流程专项 34/34 通过，日志 /tmp/ddnsto-tcp-plan-checks.log。本次未重复全站与其他浏览器测试；16206 已热更新，未部署，6002 参考及控制台业务代码未改动。

## 2026-11-27 TCP 套餐定位稳定性

用户反馈偶尔停在安装区。按 diagnosing-bugs 流程检查普通、重复、悬停、安装方式切换及首屏 macOS 连续操作；普通等待完成路径未复现永久停错。新增真实链接激活回归，显式覆盖已有安装区平滑滚动正在进行、同一锚点重复点击、点击后最终位置及安装选择保留，旧实现位置断言失败。初次改为 scrollIntoView(instant) 后，Chromium 实测曾出现套餐顶部 -24.2px，回归还出现最终 top=3717.8px；Firefox 同位置重复点击也出现 top=1246.6px，说明仅改滚动行为不足以可靠取代已有滚动。

最终最小修正限定 support/controller.ts：两个 data-offer-plan 入口在首页阻止原生锚点默认行为，通过 pushState 更新锚点（同锚点不新增历史），避免无关 popstate 重置安装区；关闭弹层、设置焦点/高亮后，按目标绝对坐标减去现有 scroll-margin-top，用 window.scrollTo(instant) 直接到位，并在下一帧校准，取消未完成的上一帧校准且断开组件时清理。页外跳回首页及 Ctrl/Meta/Shift/Alt 修改键仍保留原生行为。不增加埋点，不改变三次呼吸高亮及其他导航。

最终稳定源码验证：Node 22.23.4 npm run validate 通过（静态测试 18/18）；完整 Chromium 桌面/手机 107 通过、1 个触屏悬停用例跳过，日志 /tmp/ddnsto-plan-position-verified.log。Chromium 2560×1271 连续首屏安装→TCP 操作 8 次稳定，Firefox/WebKit 与 Chromium 的已有滚动+两入口重复定位各 4 次均停在 y≈101px；人工查看 /tmp/ddnsto-plan-position.png，套餐不被固定导航遮挡。Browser plugin not available，使用项目 Playwright。

中间轮次曾出现安装认证及取消既有用例失败，并有运行期间调整源码的结果，不作为最终验收依据；最终稳定版本全站通过，不据此宣称修复无关间歇性认证问题。未验证真人手机/微信及用户原始操作的精确时序，未部署；16206 已热更新，6002 未改动。

## 2026-11-27 恢复 TCP 套餐平滑定位

用户指出上一轮直接定位丢失滑动过渡。本次将 support/controller.ts 调整为先在当前位置取消旧滚动，下一帧重新计算进阶套餐坐标并发起 smooth 滚动；保持 pushState、安装选择保留、固定导航偏移及重复点击取消旧帧。prefers-reduced-motion 仍直接定位。两个入口共享同一行为，不新增埋点，保留三次高亮。

更新定位回归为滚动结束后位置断言，并新增真实时间验证：点击 100ms 后仍处于滚动中，最终到达目标偏移 2px 以内。npm run validate 通过，Chromium 桌面/手机套餐与客服专项 26/26 通过，日志 /tmp/ddnsto-plan-smooth.log。Chromium、Firefox、WebKit 各连续 3 次覆盖旧安装滚动与重复套餐定位，最终均停于 y≈101px；未重复全站回归。16206 已热更新，未部署。

## 2026-11-27 暂时隐藏 Windows 终端按钮

按截图仅注释 Installation.astro 的“终端安装”分组 Windows 条目（terminalPlatforms[0]），保留数据、命令、认证、埋点及深链接处理。取消该行注释即可恢复。不改变电脑与通用环境中的 Windows、首屏 Windows 下载或 macOS/Linux 入口。此用户明确要求的临时注释保留优先于一般清理规则。

更新安装回归：确认终端 Windows 按钮不存在、普通 Windows 可见，并使用原深链接验证保留的终端流程。npm run validate 通过，安装方式及埋点流程 Chromium 桌面/手机专项 18/18 通过，日志 /tmp/ddnsto-hide-terminal-windows.log。现有 16206 的 390/1440px 均确认入口隐藏及 macOS/Linux 可正常切换。未重复全站测试，未部署。

## 2026-11-23 静态产物更新检查

源码 542f68b 已与远端同步。使用 Node 24.14.0，SITE_ENV=production、SITE_URL=https://web.ddnsto.com 执行 npm run build 成功；68 个文件与 ddnsto-static/runtime/py-static 官网产物逐文件哈希一致，无需更新官网。本轮仅更新控制台产物，未部署、未执行浏览器或实机验收。下一步按发布需求提交静态仓库并部署验证。

## 2026-11-24 一键安装命令切换正式域名

按用户确认，将 src/content/installation.ts 中的一键命令由 https://web.toany.net/i 改为 https://run.ddnsto.com/i；其余参数与用户令牌占位不变。展示、剪贴板复制和手动复制框继续复用 installCommand，不修改参考快照、旧官网或安装脚本本身。

按 TDD 先修改静态产物断言，确认旧产物因缺少正式地址失败，再修改内容源。npm run validate 通过：类型无错误/警告（既有 execCommand 弃用提示 2 项）、格式、构建和 Node 12/12。安装模块专项浏览器命令 npm run test:e2e -- tests/e2e/installation.spec.ts tests/e2e/installation-http-copy.spec.ts --workers=2 已尝试，但 12 项均在启动阶段因缺少 chromium-1255 可执行文件而失败，未进行实际浏览器交互或视觉验收。

本轮未请求或执行安装脚本，未更新共享预览、ddnsto-static 或服务器，未提交/推送。下一步补齐匹配的 Playwright Chromium 后重跑上述专项，再按授权发布官网产物。

## 2026-11-24 安装入口统一标准文件名

按用户确认将统一命令改为 https://run.ddnsto.com/install.sh，与 zsetup-scripts 发布目录的标准入口一致。展示、复制与手动复制框继续复用同一内容源，令牌占位和其他参数不变。

静态产物断言先确认旧产物缺少新地址而失败；更新内容后 npm run validate 通过，包含构建及 Node 测试 12/12，仍有两项既有 execCommand 弃用提示。本轮未重跑浏览器或真机安装验收。

未更新共享预览、ddnsto-static 或服务器，未提交/推送。需先由运维发布标准安装入口和依赖、回读域名映射，再发布引用新地址的前端；旧 /i 的兼容重定向由运维另行配置。

## 2026-11-27 合并远程 4 个与本地 2 个提交

按用户要求，以普通 merge 保留双方历史，不 rebase、不覆盖任一侧整棵文件树。合并前本地 main 为 01f6d02（含 3f78f84），远程 origin/main 为 5a6a4d0（含 771323a、ac790f9、a310d8c）。已建立本地备份分支 backup/main-before-merge-20261127 和 backup/origin-main-before-merge-20261127。

解决 README、进度、安装内容与页面、安装复制测试及同名新增测试的 8 个冲突。保留本地新版页面、独立扫码/令牌清理、安装方式、埋点和 Windows 终端按钮临时隐藏；接入远程正式 run.ddnsto.com/install.sh 短命令、显式 SITE_ENV=test 的 r6 候选入口与 --env test、阶段/成功提示。将远程旧安装页面的提示迁入新版 Methods，将原先静态展示占位命令的断言适配为扫码前命令为空、扫码后展示与复制一致；保留双方的环境选择和令牌转义单元测试。修正自动合并产生的重复 vite 字段，使安装命令构建注入与本地认证插件同时生效；curl、wget 和下载后执行共用 POSIX 构建环境，Windows 与 AI 提示词保留原正式入口。逐文件核对 134 个本地独有文件与 1 个远程独有文件（扣除上述明确整合文件）与各自原提交完全一致，包含已删除文件状态。

验证使用项目内依赖和隔离 Node 22.23.4。默认 npm run validate 通过，静态/单元测试 25/25；SITE_ENV=test npm run build 与 npm test 通过（25/25）。启用 INSTALL_AUTH_CHECK=1 与 SITE_ENV=test 的命令生成/剪贴板/HTTP 回退专项在 Chromium 桌面与手机 6/6 通过，确认扫码后的主命令及 POSIX 备用命令遵循测试环境。Browser plugin not available，沿用项目 Playwright。

默认完整 Chromium 桌面/手机回归：106 passed、3 failed、1 skipped，不记为全量通过。两个 install-auth “leaving the platform during profile fetch” 用例仍点击已按用户要求隐藏的 terminal-windows 按钮；在合并前本地提交的独立临时副本中，同样的桌面/手机用例均复现失败。另一个 install-methods 桌面取消扫码后 idle 可见性断言失败，与上文已记录的取消波动一致；合并前专项本次通过，未声称修复。没有为通过测试恢复用户明确隐藏的按钮或修改无关认证状态逻辑。

日志位于 /tmp/ddnsto-merge-validate.log、/tmp/ddnsto-merge-e2e.log、/tmp/ddnsto-merge-baseline-e2e.log、/tmp/ddnsto-merge-test-mode.log、/tmp/ddnsto-merge-test-e2e.log。未执行安装、未部署、未推送；未改原 6002 或人工 16206 服务。下一步按需处理既有浏览器用例/取消波动，推送本次合并结果。

## 2026-11-27 群晖下载示意对齐最新设计

用户对照截图指出群晖第一步仍为通用下载图标。首页实际使用 installationDesign.json 的 illustrationHtml，已将该项替换为最新只读原型 src/install-illustrations.js 中的 SPK 说明：套件下载入口、DSM 7.x/6.x、X86/ARM 四组示例文件名。installation.css 补充原型 globals.css 对应样式，桌面两列、600px 以下单列换行；含可点击链接的示意容器使用 group 语义。文件名仍为示例占位，不是具体下载包版本。保留此前隐藏的 Windows 终端入口，不恢复它。

仅修改首页安装示意数据及其局部样式，无新增资源或依赖。Node 22.23.4 npm run validate 通过，安装流程 Chromium 桌面/手机 10/10 通过，日志 /tmp/ddnsto-synology-design-final.log。实际 16206 的 1440/390px 均显示四组信息且无横向溢出，截图 /tmp/ddnsto-synology-{width}.png 已查看。未重复全站或外部下载验证，未部署。

## 2026-11-27 首屏安装入口定位留白收紧

用户要求点击首屏 macOS、华硕、OpenWrt、其他设备及一键脚本入口后，减小导航到安装区标题的留白。仅调整 installation/controller.ts 的定位目标为 install-title，installation.css 为该标题设置 scroll-margin-top:calc(var(--section-offset) + 24px)。保留平台选择、地址参数和原平滑滚动；一键脚本仍选择 terminal-unix 并保留 #install-options 地址，但统一展示安装区标题。顶部导航“设备”原有定位及区块正常浏览布局不变。

实际 16206 验证 2560/390px 下五个入口，标题顶部约 125px、导航底部 81px，间距约 44px。首轮导航回归发现普通 #devices 链接也被处理，已将新增普通设备链接处理限定到 Hero；最终 npm run validate 通过，首屏、导航、安装 Chromium 桌面/手机专项 24/24 通过，日志 /tmp/ddnsto-install-anchor-gap-final.log。未重复全站及其他浏览器，未部署。

## 2026-11-27 功能示意网址去除间距

用户指出自定义域名和远程桌面示意地址中的 https:// 与域名之间有空隙。FeatureVisual.astro 原先把协议与域名作为不同 flex 项，受到 gap:8px 影响；现合并为单个完整文本 span，保留锁图标与网址间距，并将 desktop-address 图标样式限定到第一个 span，移除不再使用的 strong 样式。

实际 16206 DOM 核对两处分别为 https://myrouter.ddnsto.com、https://app.ddnsto.com/vnc，无空白字符且各为单个文本元素。npm run validate 通过，功能图示 Chromium 桌面/手机专项 7 通过、1 个触屏悬停测试跳过，日志 /tmp/ddnsto-url-spacing.log。未改跳转目标、动画或其他模块，未部署。

## 2026-11-27 笔记本功能区轻量适配

用户对比 27 英寸和 14 英寸截图，希望小屏显示稍紧凑。第二张高密度截图推测对应约 1512px CSS 视口，实际适配使用可用宽度而非物理英寸。仅 Features.astro 增加 768–1600px 媒体规则：容器上限 1320→1160px、区块上下留白 88→56px、标题 48→40px、标题下间距 64→40px、卡片间距 32→24px、内边距 24→20px、卡片标题 20→18px、正文 16→14px。保持演示内容、交互及图示内部字体不变，1600px 以上大屏和手机规则不变。

实际 16206 验证 390/768/1024/1366/1440/1512/2560px 无横向溢出；1512px 卡片由大屏样式 644×422 收紧至 568×402，2560px 仍为 644×422。已查看 1512px 截图 /tmp/ddnsto-features-1512.png，手机截图 /tmp/ddnsto-features-390.png。validate 各项完成通过，功能图示 Chromium 桌面/手机报告 7 通过、1 个触屏悬停用例跳过；组合进程最终退出 143，日志 /tmp/ddnsto-laptop-features.log 已包含完整测试结果，不将进程退出码视作成功。未验证同事实体设备或其他浏览器，未全站缩放、未部署。

## 2026-11-27 全平台安装说明对齐最新设计

按用户要求逐个平台、逐步核对参考，不仅调整飞牛。飞牛改为默认 Compose（推荐）与常规 Docker 两种方式，新增项目创建图示及可复制模板；Docker 改命令安装。群晖、威联通同步下载、上传、令牌配置图示，威联通补签名失败展开说明。华硕入口和标题对齐新稿；其他平台核对说明和图示，仅在支持时显示脚本标签。完整清单见 [安装核对记录](refresh-2026/INSTALLATION-AUDIT.md)。

新增 ContainerGuide.astro 和平台图示样式，复用安装控制器，键盘导航跳过隐藏方式；模板复制失败提供手动文本，不触发终端扫码成功事件。保留真实独立扫码、已核实教程 URL、隐藏 Windows 终端入口以及旧平台深链接。没有修改参考目录、真实后端、设备指南路由或部署配置，没有新增静态图片及依赖。

验证：npm run validate 通过（类型检查、格式、构建、25 项单元测试）；全站 Chromium 桌面/手机回归 113 通过、1 个触屏悬停测试跳过，日志 /tmp/ddnsto-platform-verified.log。首轮发现旧 Docker 展示断言和隐藏终端按钮断言，同步为新行为；中间运行出现瞬态失败，停止源文件变动后完整重跑通过，未放宽原有业务断言。最后保留设计原有演示域名文本，再跑安装专项 14/14 通过，日志 /tmp/ddnsto-platform-final-content.log。

Browser plugin not available，使用项目 Playwright：390/1440px 逐个平台与步骤检查，360/768/1024px 补查飞牛、群晖、威联通、Docker，均无横向溢出；补查无页面脚本异常，已查看飞牛桌面和威联通手机截图。实际扫码由测试模拟接口回归，未重新手机扫码或实际执行安装命令，未验证其他浏览器和实体 NAS。16206 预览与 6002 参考服务保留，未提交或部署。

## 2026-11-27 顶部文档入口更新

按用户指定地址，仅修改 src/config/site.ts 的 docsUrl 为 https://doc.istoreos.com/zh/guide/ddnsto/ 。桌面“文档”和手机“官方文档”共用此配置，保留新标签页打开，不更改各平台的专属教程。

npm run validate 通过；Chromium 桌面/手机导航专项 4/4 通过，日志 /tmp/ddnsto-docs-link.log。实际 16206 返回页面中的两个入口均已使用新地址和 target=_blank。未部署。

## 2026-11-27 易有云软件入口更新

按用户要求，将 src/content/footer.ts 中“易有云软件”的地址从 https://app.linkease.com/ 改为 https://www.linkease.com/ 。首页和其他页面共用页脚，保留新标签页打开。

npm run validate 与 Chromium 桌面/手机 commerce-support 专项通过，日志 /tmp/ddnsto-footer-link.log。实际 16206 页面确认该文字对应新 href 和 target=_blank。未改其他产品入口，未部署。

## 2026-11-27 安装区第二轮逐平台样式核对

用户要求对齐再次更新的设计，并明确不改现有跳转地址。本轮对照每个平台及每一步：EasePi、iStoreOS、华硕、OpenWrt、群晖、威联通、Padavan 的步骤结构未变，只同步示意按钮弱化色；Windows 更新三个示意与步骤文案；爱快换教程封面卡；飞牛去掉大图，改紧凑步骤和分行命令；Docker、Unraid、铁威马补 Compose 展示，极空间/绿联改配置说明块，Linux/macOS 默认显示原有脚本方式。完整表见 refresh-2026/INSTALLATION-AUDIT.md。

现有平台 URL 与步骤链接对修改前数据逐项比对一致。爱快新卡片和下方文档入口复用原爱快教程地址，没有采用原型新 B 站链接；原型演示扫码弹窗未移植，模板继续使用原控制台链接。真实扫码、统一埋点和登录清理保留。Windows 按新稿去除重复“安装不了”行，下载入口仍使用原地址。原命令只做换行展示，复制不执行安装。

本轮资源仅新增 public/images/installation/ikuai-video-cover.jpg，复制自只读设计原型同名图片（约 92 KiB）。扩展 ContainerGuide.astro，增加 TemplateCode.astro，统一转义模板并避免格式化空格进入命令。删除不再使用的 Compose 大图/确认行样式，没有新增依赖，参考代码及 6002 服务未变。

验证：全站 Chromium 桌面/手机 115 通过、1 个触屏悬停用例跳过，日志 /tmp/ddnsto-install-style-final.log。先前检查发现旧 Linux/macOS 默认软件步骤断言及模板排版空格，已按新展示更新相关断言并修复空白文本；没有弱化扫码和业务断言。收尾清理后 validate（含 25 项单元测试）和安装专项 16/16 均通过，日志 /tmp/ddnsto-install-style-cleanup.log。

Browser plugin not available，采用现有 Playwright：390/1440px 遍历所有侧栏平台、可用方式和软件步骤，无页面脚本异常或横向溢出；360/768/1024px 补查变化平台。已查看爱快/飞牛桌面、Windows/极空间手机截图。未实际执行安装、未在实体设备或其他浏览器验证；未部署、未提交。16206 预览继续可用。

## 2026-11-27 安装区第三轮逐字核对

用户指出 OpenWrt 脚本简介和第三步仍为旧版长文案。本轮修正 Methods.astro 共享说明，覆盖所有脚本平台；逐个平台、安装方式及每个软件步骤对照当前只读设计页面，而非仅确认结构。补齐容器平台各自的操作说明、Docker 标题/网络提示/模板/启动与复制反馈，Padavan 按当前新稿缩为一步，移除过时“无独立离线包”提示。华硕与群晖折叠说明同步参考文案（实机型号结论来自设计源码，本轮未实机复验）。

实际双页面检查覆盖 18 个可见入口、44 个方式组合；排除排版空白和已登记的控制台/官网链接文案差异后，标题、主要说明、步骤、AI 提示全部一致，结果 /tmp/ddnsto-copy-comparison-final.json。26 个软件步骤的图示文字一致；正文仅保留原有群晖配置详情、Windows 下载/令牌这 3 个链接入口，地址不变。Docker 创建命令、Compose 与启动文本和 dockerGuideCommands.js 逐字符一致，未执行安装。真实扫码状态与手动复制回退没有替换为原型演示；容器令牌链接仍准确称“控制台获取令牌”。完整例外见 INSTALLATION-AUDIT.md。

新增 9 个脚本入口的逐平台文案回归。全站 Chromium 桌面/手机最终 117 通过、1 个触屏悬停用例跳过，日志 /tmp/ddnsto-copy-e2e-verified.log。前轮组合执行出现一次已记录的取消状态波动并以 143 结束，未记为通过；独立全量重跑通过，未修改取消逻辑或放宽断言。最终 validate 全部通过（含 25 项单元测试），日志 /tmp/ddnsto-copy-validate.log。

已查看 OpenWrt 1440px 与 macOS 390px 文案截图，无遮挡；Browser plugin not available，使用项目 Playwright。未部署、未提交，未改变现有跳转目标或真实扫码 API，6002/16206 服务保留。

## 2026-11-27 爱快播放入口修正

用户明确指出播放应去 B 站，替代此前“所有入口保留原文档目标”的解释。homeInstallation.ts 单独保存设计稿视频 URL（BV1tt4y157W5，保留原查询参数），Installation.astro 的播放卡片使用该 URL，显示“B站视频”“点击前往 B 站播放”，无障碍名称同步；下方“查看文档教程”与“更多教程”仍使用原爱快文档地址。

npm run validate 通过；安装/平台 Chromium 桌面手机专项 20/20 通过，日志 /tmp/ddnsto-ikuai-video.log。新增测试实际点击播放图标、断言新窗口目标完整地址，并独立断言文档地址；测试拦截视频响应，不声称验证 B 站远端播放器可用性。更新核对记录，未改参考源码，未部署。

## 2026-11-27 NAS 令牌字段与 Windows 脚本标签

按截图箭头修正 ContainerGuide 的令牌占位说明：铁威马、极空间、绿联以及同类 Unraid 字段统一为“填写扫码获取的用户令牌”；移除 Docker 两种方式中多出的“Docker 官网”链接。controller.ts 为 Windows 单独定义方式列表，将 script 条目注释保留，界面暂时只显示软件安装和 AI，不删除 PowerShell、扫码、复制、统计及 terminal-windows 深链接逻辑。其他平台脚本标签不变。

npm run validate 通过（含 25 项单元测试）；平台教程、安装方式与埋点 Chromium 桌面/手机回归 30/30 通过，日志 /tmp/ddnsto-token-copy-validate.log、/tmp/ddnsto-token-copy-e2e.log。新增断言覆盖 4 类 NAS 字段、Docker 多余入口不存在、Windows 标签隐藏和键盘跳过、OpenWrt 脚本仍可见；原 Windows 终端扫码及事件流程回归通过。实际 16206 的 390/1440px 均仅显示两个 Windows 标签，变化平台没有横向溢出，手机截图已查看。未部署、未执行安装，参考服务不变。

## 2026-11-27 容器令牌入口改为真实扫码弹窗

用户明确要求点击“扫码获取令牌”弹窗扫码，替代此前控制台跳转的处理。飞牛、Unraid、铁威马、极空间、绿联、Docker 共 10 个安装方式入口统一改为按钮，共用 TokenScanDialog.astro / token-scan-dialog.ts。弹窗按原型布局，打开立即使用现有正式认证 API 和 InstallAuthSession 创建独立临时会话；成功后显示真实设备令牌、支持复制及 HTTP/拒绝剪贴板时的手动回退。不使用原型模拟成功按钮或演示令牌，不改后端、教程链接、进入控制台入口或 Windows 已隐藏的脚本标签。

关闭按钮、Escape、遮罩、导航与页面离开均清空令牌/二维码/手动复制字段并取消会话；关闭后再开必须重新扫码。二维码绘制、认证请求、剪贴板晚到回调通过版本号和会话取消隔离；原生 dialog 负责焦点约束，关闭恢复入口焦点。没有持久存储、真实凭据日志或控制台退出请求。容器扫码/复制不混入 Windows 与 macOS/Linux 终端安装漏斗，更新 ANALYTICS.md 边界说明。

最终 npm run validate 通过（类型、格式、构建、25 项单元测试），全站 Chromium 桌面/手机 129 通过、1 个触屏悬停用例跳过。日志 /tmp/ddnsto-token-dialog-final-validate.log、/tmp/ddnsto-token-dialog-full.log；此前认证/平台/统计专项 38/38 通过。新增测试覆盖全部 10 个入口、每次新会话、精确复制、二维码绘制、错误重试、关闭清空、晚到认证与剪贴板、导航清理以及无持久存储。认证使用模拟 API/测试令牌，未进行本轮手机实扫，也未执行安装。

Browser plugin not available，使用项目 Playwright；390/1440px 弹窗无横向溢出，已查看二维码与成功状态截图 /tmp/token-dialog-scan-390.png、/tmp/token-dialog-ready-1440.png（均为测试内容）。无新增依赖或图片，复用既有二维码库；参考源码/6002 服务不变，16206 预览继续运行，未提交或部署。

## 2026-11-27 容器扫码弹窗埋点补齐

新增 click_token_scan_open（二维码生成、解码并显示后）及 click_token_copy（获取令牌后首次点击复制令牌），固定 section=installation，按入口携带 platform 与 method。覆盖飞牛、Unraid、铁威马、极空间、绿联、Docker 共 10 个方式入口；打开时锁定参数，每次打开为一轮，同轮重试/重复复制去重，关闭重开重新计数。复制按点击统计，剪贴板失败仍计一次。容器事件不混入控制台点击或终端安装命令漏斗，不上传认证信息。

复用 analytics.ts 的异步发送与异常隔离；没有新增 SDK、依赖、持久存储或后端请求。官网 ANALYTICS / ARCHITECTURE 与 console-2026/docs/ANALYTICS.md 同步更新，控制台仅更新文档。

npm run validate 通过（类型、格式、构建、25 项单元测试）；Playwright token-analytics、token-dialog、analytics-flows 在桌面/手机共 28/28 通过。验证所有入口维度、二维码失败与重试、重复复制、重新打开、剪贴板失败，以及 SDK 缺失/同步抛错/异步拒绝仍能扫码、复制、关闭。日志 /tmp/token-analytics-validate.log、/tmp/token-analytics-e2e.log。首轮发现重复声明已合并；测试端口占用后待释放重跑通过。Browser plugin not available，使用既有 Playwright；本轮无视觉样式变化，不新增截图。认证与统计 SDK 均为测试替身，未手机实扫或核验真实 GA 入库；开发预览保持统计关闭，未提交、部署或改动参考服务。

## 2026-11-27 暂时隐藏页头语言入口

按用户要求将公共 Header.astro 的语言入口标记注释保留，样式和代码保留以便恢复；不改变 AI 助手、控制台、导航或页面语言。npm run validate 通过（含 25 项单元测试），导航专项桌面/手机测试通过，日志 /tmp/ddnsto-hide-language-validate.log、/tmp/ddnsto-hide-language-e2e.log。使用现有 Playwright 检查 16206 预览在 390/1440px 语言入口不输出、控制台入口保留且无横向溢出。未部署、未改参考服务。

## 2026-11-27 提交前检查

复核本轮安装教程/响应式样式、容器扫码与独立埋点、链接修正及语言入口隐藏的全部改动。npm run validate 通过（类型、格式、构建、25 项单元测试）；完整 Playwright 桌面/手机回归 135 通过、1 项触屏悬停用例跳过。日志 /tmp/ddnsto-precommit-validate.log、/tmp/ddnsto-precommit-e2e.log。现有 .gitignore 已排除依赖、构建产物、环境文件和临时结果；未删除未跟踪文件，打包对比临时副本保留在 /tmp/ddnsto-bundle-audit-20261127-fea0。当前仓库提交范围不含另一仓库 console-2026 的文档修改；未部署或推送。

## 2026-11-30 线上安装二维码 404 排查

用户报告 web.ddnsto.com 上线后无法显示安装二维码。按截图重放 POST /__install-auth-api/create（JSON 空对象、Origin 与 X-Install-Request 头），两次均返回 HTTP 404、text/plain、404 page not found；本地直接加载同一 server/install-auth.mjs 中间件重放返回 HTTP 200、application/json 且会话 ID 有效，随后关闭测试会话，未输出凭据。前端与中间件路径一致，create 不依赖上游认证，因此当前故障位于正式域名的隔离服务接入链路。尚未读取生产网关或进程配置，不能区分服务漏部署、路由漏配或路径被改写。

验证命令 node --test tests/install-auth-proxy.test.mjs：3/3 通过。未修改业务代码或生产配置；仅诊断记录，无需构建。Browser plugin not available，当前工作区没有项目 Playwright 依赖，本轮采用实际 HTTP 请求和中间件测试，未进行浏览器或真人扫码验收。

下一步按 docs/install-auth/PLAN.md 部署契约托管 server/start.mjs，设置 INSTALL_AUTH_ORIGIN=https://web.ddnsto.com，将同域 /__install-auth-api/ 原路径转发至隔离服务（默认 127.0.0.1:16209），禁止缓存并保留会话头，长轮询超时至少 45 秒。上线后验证 create、二维码展示及真人连续两次扫码；本轮未部署，不将线上故障记为已修复。

## 2026-11-30 官网 AI 安装提示词文档入口修正

按用户转发的修正要求，仅修改本项目 src/content/installMethods.ts 中共用 aiPrompt 的文档入口，将 https://run.ddnsto.com/ddnsto-install/agent/install.md 改为 https://run.ddnsto.com/install.md。Token 占位、正式业务环境、目标设备确认及读取失败停止提示保持原样；其他脚本命令、控制台源码和 ddnsto-static 发布仓库均未改动。

静态产物测试增加新地址存在、旧路径不存在的断言；既有复制交互测试增加新入口的独立文字断言。Node 22.23.4 执行 npm run validate 通过（类型、格式、构建、25/25 测试）；npm run test:e2e -- tests/e2e/install-methods.spec.ts --grep "all commands and AI prompt copy exact text" 桌面/手机 Chromium 2/2 通过，覆盖复制内容、剪贴板失败后的手动字段及异步回调隔离。日志 /tmp/ddnsto-ai-url-validate.log、/tmp/ddnsto-ai-url-e2e.log。

Browser plugin not available，使用项目 Playwright，测试地址 http://127.0.0.1:16208。仅文案地址修改，没有视觉布局变化，未新增截图或执行全站浏览器回归；未实际执行远程安装文档或安装命令。已完成本地默认构建，未更新发布仓库、提交或部署；下一步由既有发布流程构建生产产物并上线。此前线上二维码 404 属于独立问题，本次未修复。

## 2026-11-30 官网独立扫码接入分析

根据用户部署说明截图，核对 server/start.mjs、server/install-auth.mjs、前端 api.ts 和工作区 deploy_homepage.sh。现有实现已支持每轮独立扫码、隔离控制台 Cookie；当前官网发布脚本仅构建及同步静态产物，未纳入扫码 Node 进程与专用反代。后续应补齐服务发布、进程托管、同域路由和接口验收。服务固定使用正式 web/sso 上游，INSTALL_AUTH_ORIGIN 只控制浏览器来源；容器场景须注意进程仅监听 127.0.0.1。create 验收必须使用 POST 和 X-Install-Request: 1，不能通过浏览器 GET 判断。

本轮为源码与部署脚本静态分析，未修改业务代码、未运行测试、未请求线上接口或部署；截图中的线上 404 未独立复验。下一步为部署集成及正式域名真人连续扫码、控制台会话保留验收。

## 2026-11-30 独立扫码部署缺口验证与修复

用户要求先验证再修改。使用与浏览器一致的 POST、Origin 和 X-Install-Request 探测，正式 web.ddnsto.com 的 create 连续两次 404，web.toany.net 连续两次 405。通过测试服务器配置登记的 SSH 2233 端口只读核实：16209 未监听、ddnsto-install-auth inactive，HTTPS vhost 没有专用路径，仍为旧官网静态根目录。服务器 Node 为 18.19.0，Python 3.11.2；上线前须提供系统可访问的 Node >=22.23.4。最初使用默认 SSH 22 端口被拒绝，随后按仓库配置使用 2233。未读取或记录账号凭据。

先用真实 Nginx 和 Node 的回归复现静态 POST 405，再补 server/deploy.py：指定官网 origin/vhost 的精确路由接入、Node 版本校验、systemd DynamicUser 托管、release 切换、HTTP/HTTPS create/close 校验和失败恢复。HTTPS 检查连接本机入口但校验公网域名证书；修改范围仅匹配的 HTTPS server，保留控制台 /api/ 与其他站点。部署测试覆盖重复执行、歧义拒绝、真实 HTTP/HTTPS 转发、会话隔离、错误来源、关闭失效、控制台路由保留和 HTTPS 失败回滚。4/4 通过；systemd 回滚测试模拟外部管理命令，未在宿主机安装服务。

工作区 ddns-server/scripts/ops/deploy_homepage.sh 接入扫码部署：缺少目标主机/vhost/Node 配置时预先失败，构建后先部署并校验扫码，再同步静态产物。新增 deploy_homepage_auth.sh 负责仅传输三个必要文件及清理远端暂存；部署目标可独立于网关。Nginx 发布增加拒绝丢失 managed 扫码路由的检查。发布顺序回归及既有官网/Nginx selected 脚本测试均通过；未触碰用户已有测试安装脚本路由修改。

本地独立进程真实连接正式认证上游，create/status/qr/close 均 200，匿名二维码和 event 存在，响应无 Set-Cookie；不输出会话、二维码原文或令牌。没有真人扫码、没有 profile 取令牌、没有业务设备操作。本次未部署或重载任何远端服务，线上 404/405 尚未修复；正式服务器内部配置未检查。部署说明见 docs/install-auth/DEPLOYMENT.md，根 AGENTS/README 与官网架构已同步。

验证：Python 部署回归 4/4；官网认证单元测试由 npm run validate 覆盖。完整 validate 首轮在 docs/ARCHITECTURE.md 格式检查失败，已格式化，最终完整 validate 通过（类型检查 0 errors / 0 warnings、10 个既有 hints；格式、构建及 25/25 单元测试通过），日志 /tmp/ddnsto-auth-validate-20261130.log。首个 validate 误在工作区根运行，随后在本项目根重跑。无 UI 改动，本轮不重复全站视觉测试。待办：准备正确 Node 和实际官网入口发布参数，部署后真人连续扫码、控制台登录保持及微信内验收。

## 2026-11-30 合并远程与本地提交

按用户要求使用 merge 保留双方原始历史：本地 476282a（含 0df11b0 的 AI 安装文档地址修复）与远程 7907f79（独立扫码服务部署及回滚）。合并前建立 backup/main-before-merge-20261130 和 backup/origin-main-before-merge-20261130；唯一冲突为本文件末尾的追加记录，已完整保留两边内容。逐文件比对确认：本地 4 个改动路径、远程 8 个改动路径的内容均保留，非冲突文件与各自原提交完全一致。

使用现有隔离 Node 22.23.4 运行 npm run validate 通过（类型、格式、构建、25/25 单元测试）；python3 -m unittest discover -s tests/deployment -v 通过（4/4）。日志 /tmp/ddnsto-merge-20261130-validate.log、/tmp/ddnsto-merge-20261130-deployment.log。没有改写业务代码，本轮未重复浏览器测试；没有执行部署或推送。后续同步远程可普通 push，无需强推。

## 2026-11-30 调整方向：官网复用统一扫码认证

用户明确要求取消为官网新增独立扫码服务，先分析需求及现有后端。核对 little-pony 的 wechat_sso_state/LoginQRCode/微信回调、ddns-mgr 的 login_status/signal_login/Player 同步，以及 console-2026 实际 features/auth/api.ts：现有链路会复用 Cookie 登录态，无法直接同时满足每次新扫码与控制台登录保持。官网实际需要扫码授权获取安装令牌，建议在统一 SSO 与业务后端增加与浏览器登录态分离的短期操作，官网继续静态发布。完整依据、接口设计建议、改动及验收边界见 docs/install-auth/UNIFIED-AUTH-ANALYSIS.md。当前未发现可直接复用的通用一次性 ticket 换设备令牌接口，不把旧 ExpireLoginToken 或门户域名导入权限当成此能力。

此前独立 Node 服务及强制发布步骤已提交但不再作为推荐上线方案；尚未删除，等待按统一方案实施时整体替换。本轮仅源码分析与文档记录，未改业务/部署代码，未运行测试或进行远端部署。

## 2026-11-30 统一扫码实施，移除独立官网服务

按用户要求替换旧方案：官网改用同域 `/api/auth/install-scan/{start,status,redeem,cancel}/`；ddns-mgr 对接现有 little-pony，后者用新增 InstallScan 表存储短期扫码授权，复用微信回调但不建立或替换浏览器登录态。每轮使用独立 OAuth state 和浏览器内存证明，服务间使用独立私密密钥。状态查询不返回账号令牌；兑换复用业务 Player 同步，同一证明允许 30 秒内重试，取消立即失效。补充首次扫码且 unionid 缺失时不得误关联其他空 unionid 用户的回归。

删除旧 docs/install-auth/DEPLOYMENT.md、server 下独立进程与部署器、部署器测试、ddns-server 的 deploy_homepage_auth 脚本及其测试；官网发布恢复静态构建同步，移除 Nginx 的旧专用路由保护。开发代理只转发统一协议，丢弃 Cookie。当前契约、现有后端配置及发布顺序改记于 docs/install-auth/PLAN.md，根 AGENTS/README 同步。上面历史记录中独立 Node 服务、16209 端口、运行时 Node 升级和旧部署文档要求均已失效。

后端验证：Python 3.6 / Django 2.2 环境中，little-pony 新扫码、既有 SSO 登录和微信换绑共 29 项通过；ddns-mgr 新扫码与既有 signal_login 共 8 项通过。测试覆盖登录 A 扫码 B 的身份隔离、无 Set-Cookie、错误证明、过期、取消、兑换重试、迟到与重复 OAuth 回调。额外尝试 Django 1.11：全量 URL 导入被既有 marketing_charts/urls.py 使用 django.urls.path 阻断，不能宣称 1.11 全项目验证通过；未修改生产依赖或无关模块。官网/Nginx selected 发布脚本回归通过。

本次未部署远端、未迁移生产数据库、未生成或写入生产密钥、未执行真人微信扫码。上线须先更新现有 little-pony 与 ddns-mgr、注入相同 INSTALL_SCAN_SERVER_SECRET、按环境设置 INSTALL_SCAN_SSO_ORIGIN 并执行 SSO 0011_installscan 迁移，再更新官网静态产物并真人验收。没有新增官网服务。

官网最终验证：`npm run validate` 通过（类型检查 0 errors / 0 warnings、11 个 hints，格式、构建和 24 项单元测试通过）；`npm run test:e2e` 最终 137 passed / 1 skipped。认证专项 Chromium 首轮通过，Firefox 首轮因浏览器未安装失败，安装后 Firefox 6/6 通过，合计覆盖 18 项认证用例。完整浏览器首轮曾发现两项测试仍断言旧 create 动作，改为 start 后专项 8/8 和全套回归均通过。日志：/tmp/unified-homepage-final.log、/tmp/unified-e2e-final.log、/tmp/unified-auth-firefox.log、/tmp/unified-sso-regression.log、/tmp/unified-mgr-final.log。保留工作区其他并行修改，未提交或发布本轮改动。

## 2026-11-30 测试环境统一扫码后端发布与验证

用户授权更新测试服务器后端。只读确认 web.toany.net 的 /api/ 经 tx-nj-02 转发至 tx-nj-08 的 ddnsmgr-web，/wechat/ 经 sso.toany.net 转发至同机 little-pony-release-web。两个现有容器实际均为 Django 2.2.28；SSO 使用 SQLite 和 pony_sessionid。未新增服务、未更新官网静态文件、未触碰正式后端。

在 tx-nj-08 的 /home/build/ddnsto/projects/{little-pony,ddns-mgr} 定向应用本轮 10 个源码文件的增量补丁，保留远端既有 settings 差异。发布前 git apply --check 通过；发布后两个补丁 reverse --check 通过，9 个文件与本地哈希一致，settings.py 的既有 TCP_QUOTA_GRACE_SECONDS 差异保留。原 little-pony .git 指针失效，改在 /tmp 使用指定绝对目标目录检查/应用补丁，未修改 Git 元数据。

备份位于测试服务器 /home/build/apps/unified-install-scan/backups/20261130T104037Z，包含变更前源码、私有配置、在线 SQLite 一致性快照及迁移/重启日志。测试专用随机密钥只生成并写入服务器两套 local_settings.py；ddns-mgr 的 INSTALL_SCAN_SSO_ORIGIN 指向 https://sso.toany.net。执行 SSO migrate wechat_login，0011_installscan 已标记应用；重启 little-pony-release-web、ddnsmgr-web、ddnsmgr-worker，运行状态正常且 RestartCount=0。

通过真实 HTTPS 入口验证 13 项：start 200（确认 _debug 回调状态）、status pending 200、未扫码 redeem 409、错误 proof 410、跨站 Origin 403、cancel 200、取消后 status/redeem 410、重复 cancel 200、无服务密钥直连 SSO 403；原 /api/profile/、公告接口、/wechat/oauth/login/sso/ 均 200。扫码业务接口均无 Set-Cookie 且 Cache-Control=no-store，创建的测试操作已取消。验证脚本未输出二维码原文、proof 或令牌。默认本机 Python 缺 requests，改用既有 /tmp/ddnsto-mgr-py36 环境完成检查。

仍未执行真人微信授权，因此成功兑换安装令牌及控制台 A/扫码 B 的线上验收不标为通过（本地自动化此前已覆盖）。后续更新测试官网或使用开发页连接 web.toany.net 后，可进行真人连续扫码验收。本轮没有发布正式环境。

## 2026-11-30 拉取远端、rebase 与静态产物更新

按用户要求 fetch origin 后将本地两项提交 rebase 到 origin/main 39c5392；重放后为 adeabac、4bc28ae。唯一冲突为本文件末尾的追加记录，保留远端历史合并记录和本地统一扫码/测试部署记录；远端新增 AI 文档地址测试保留。业务实现无冲突。

执行 npm ci、npm run validate 通过（24 项单元测试）；安装方式、安装扫码及令牌弹窗的桌面/移动 Chromium 回归 18/18 通过。以 SITE_ENV=production SITE_URL=https://web.ddnsto.com 构建成功，24 个页面。日志位于 /tmp/homepage-rebase-{install,validate,e2e,production}.log。

使用既有 sync_homepage_root_local，将本项目 dist/ 同步到 servers/ddnsto-static/runtime/py-static/，46 个产物文件逐字节一致。同步前后验证 app、old-app、static、ee、linkease、doc、bind、openwrt-bind、ddnsto-install 下 311 个文件哈希不变；产物含统一 /api/auth/install-scan/ 与正确 AI 文档链接，无旧 /__install-auth-api/。更新前静态仓库提交为 9d1b712，可作为产物回退依据。本次只更新本地静态产物，没有推送或远端部署；正式上线仍须先完成正式后端配置与迁移。

## 2026-12-08 纯前端站内文档

官网导航、安装教程和场景内的文档入口在当前标签打开 `/docs/`。浏览器读取官方公开仓库 master 分支的 Markdown 和 VuePress 目录；查询参数标识文章，静态服务器可直接处理分享和刷新。正文由浏览器清理后显示，保留章节锚点、图片、分类和搜索。访问源文件失败时，在本站内嵌对应的官方发布页。发布只需要官网静态文件，原文档项目只读。

本地通过构建和 24 项静态及单元检查。在浏览器中读取了真实的 46 篇文档目录，验证 Windows 安装配图、客服二维码、站内搜索、深链接刷新和实际官方页面的内嵌回退。模拟源仓库更新后，同一静态页面可读取新增章节及更新正文。已检查 360、390、768、1024、1440px 视口。本轮未部署生产环境。

文档工具栏随滚动固定在官网导航下方。侧栏高度和章节锚点偏移使用工具栏的实际高度，兼容手机搜索框换行。已在本地预览用 1440px 和 390px 视口验证滚动 1200px 后工具栏位置不变、搜索可用，桌面目录跳转后标题可见；`npm run validate` 通过。

文档页的页面与侧栏滚动条采用深色轨道、灰蓝色滑块。已在本地快速入门页用浅色系统主题验证配色和侧栏滚动，并确认首页保持默认滚动条；`npm run validate` 通过。

桌面首页小幅收紧主视觉留白，功能区标题直接接在首屏下方。浏览器实测 2560 × 1271 时，导航至主视觉、主视觉至功能标题均为 342px；1366 × 768 至 2560 × 1271 的四组桌面视口均完整露出标题。360、390、768、1024px 单列布局尺寸与调整前一致。点击「功能」后标题与固定导航间距为 20px。`npm run validate` 通过，端到端测试 143 项通过、1 项跳过，本地预览已更新，可直接验看。

官网文档首次加载时，目录或正文的请求超过 1.2 秒即切换至原文档站的同一篇文章，保留地址栏和锚点。站内搜索沿用原超时。在本地预览用 Chromium 验证了正常加载和 GitHub 持续无响应两种情况：慢连接测试中 1.20 秒开始加载原站，约 1.92 秒可见实际 Windows 安装指南。已通过 `npm run validate`，变更供本地预览验收。

文档阅读器在同一页面内切换章节。目录与搜索只初始化一次，新正文或备用文章准备好前继续显示上一篇，连续选章以最后一次点击为准。本地预览从总览切换到真实的 Windows 安装指南再后退，仅加载一次顶层页面。已运行 `npm run validate`，新增桌面和手机回归用例覆盖慢响应、备用文档、连续点击及前进后退。

官网文档正文中的跨站 HTTP(S) 链接统一在新页签打开，文档章节及页内锚点保留当前阅读上下文。已在本地爱快指南的官网视图及原站备用视图点击视频教程、Docker 教程，四次均打开新页签并保留原文档地址。`npm run validate` 已通过，新增浏览器回归用例覆盖外链与站内链接。

站内文档已移除整页 iframe。GitHub、jsDelivr 与官网构建时生成的静态副本共用深色阅读器。构建产物包含 46 篇文档的目录、正文和引用的仓库配图，约 33 MiB。已在桌面与手机浏览器阻断两个外部源，验证群晖指南、配图实际解码、站内搜索及切换 Windows 指南。截图已在本地预览服务提供。改动仅在官网项目，日常内容仍由原文档仓库维护；使用静态副本时显示本次构建版本。运行 `npm run validate` 通过。

按最新要求移除随官网部署的文档副本及其构建路由。阅读器只在线读取 GitHub 或 jsDelivr，两个来源均不可用时保留阅读界面并提供重试。`npm run validate` 通过，重新构建的 `dist/docs/` 仅含阅读器入口，旧副本地址在本地预览返回 404。浏览器实测在 GitHub 被阻断时恢复 CDN 后可重新加载群晖指南及配图。本轮更新到本地预览。

文档阅读器已修复审查发现的五项问题。GitHub 请求较慢时镜像与原请求并行，使用先成功返回的内容；单张配图失败时换另一来源尝试一次。前进和后退按历史条目恢复阅读位置，长图按已知尺寸预留空间。历史导航失败时显示对应章节的错误状态，可在原位置重试。暂时无法建立索引的小节会在下次搜索时重新读取。本地预览已更新，`npm run validate` 通过，新增桌面和手机浏览器用例覆盖上述场景。

## 2026-12-08 新手入门教程合入（待用户本地验收）

完成 `/guide/` 六篇简洁教程、包含访问路径的配置示例，沿用官网页头页脚。增加桌面/手机导航、安装区域与文档中心入口；修正非首页的官网锚点链接。教程静态正文不依赖外部文档源，默认与无脚本示例在构建时输出。模块 CSS 限定作用域，未改官网其他模块风格。图片复制自用户已确认预览的真实网页截图，见 guide-integration.md。

验证：`npm run validate` 通过（类型检查无错误，已有 11 个提示；24 项基础测试通过）。`npm run test:e2e` 首轮 163 通过、1 跳过，新增无 JS 用例的两项断言因为 Playwright 忽略 noscript 容器文本失败；改为检查实际字段可见性后，`npx playwright test tests/e2e/getting-started.spec.ts` 4 项通过，无产品代码变更。

通过普通静态服务器在 360/390/768/1024/1440px 检查教程无横向溢出，查看 390/1440px 截图，首页、文档入口、深链接刷新与返回安装区域通过浏览器回归。宿主机访问 192.168.9.3:3003 的首页、教程与文档入口均 200。

正式构建验证：第一次输出到 /tmp 因跨文件系统 rename 被拒绝，改为项目内 `artifacts/guide-production-check` 后构建通过；确认正式 /guide/ canonical、sitemap 与预览 noindex。正式检查产物未发布，本地预览仍提供默认 dist。

本地官网 http://192.168.9.3:3003/ ，教程 /guide/。后续维护以官网源码为准，原独立预览归档。不更新 ddnsto-static、不发布线上，等待用户验收；未验收 Safari、Firefox 和真实手机浏览器，本次 Chromium 手机视口不代替真机。

## 2026-12-08 用户验收完成与静态源固化

用户已验收官网内的新手教程。正式构建已导入本地 `servers/ddnsto-static/runtime/py-static/`，包括 `/guide/`、图片、导航入口与 sitemap；493 个独立业务文件逐项 SHA-256 比对未变化。保留本轮替换的旧 hash 样式供缓存页面过渡。正式构建中间目录已清理，避免 Astro 检查把生成脚本当作源码；本地官网预览仍提供 noindex 的 dist。

新增 `tests/guide-output.test.mjs` 防止后续漏掉六篇正文、路径说明、图片与入口。`npm run validate` 通过，基础测试共 25 项。官网部署脚本增加导入时必需 guide/index.html 检查，以及本地/远程同步在目的地已有教程但源缺失时拒绝覆盖；对应 Python 测试和现有部署 shell 回归通过。

当前完成本地静态源更新和版本留存，不代表远程服务器已更新。上线仍需按目标执行静态发布、检查 /guide/，旧静态版本与发布清单记录在静态仓库 registry/homepage-guide.json。

## 2026-12-10 官网安装引导一期（本地验收，实机配图待补）

用户通过 grilling 确认范围后实施，仅修改本官网。电脑入口顺序为 Windows、Mac OS、Linux、Docker；macOS / Linux 安装方式为一键脚本、手动安装、AI 帮我装。一键脚本和手动安装复用原软件安装的图示窗口和底部三步按钮，不自动前进、不增加下一步按钮。Docker 保持独立。手动安装下载正式 4.2.9 包，按架构提供 chmod 与 `-u` 前台运行命令，补充 `--daemon` 与开机启动的区别。下载链接及包内文件已通过实际下载解包只读核对，未执行安装。

新 DesktopFlow 复用 InstallAuthSession 及现有扫码 API。点击复制后弹窗扫码，成功生成并自动复制完整命令或 AI 提示词；实际复制失败显示手动复制入口，不误报成功。设备令牌按用户产品定义明文显示，AI 提示词不再复制占位符。步骤切换保留本次命令；平台、安装方式、架构切换及离开页面清除。扫码弹窗成功后可关闭并保留命令；扫码中关闭取消会话。取消、超时及重试依赖原会话逻辑。第三步链接到控制台并提示使用刚才扫码的微信账号。各电脑平台提供视频制作中提示。

验证：`npm run validate` 通过（26 项基础测试）；完整 `npm run test:e2e` 155 passed / 1 skipped。首轮在修改文件触发 HMR 时有旧 AI 占位符断言和页面重载失败，更新契约断言、停止编辑后全套通过。360/390/768/1024/1440px 的三种方式均无横向溢出；人工查看 1440px、390px 截图。真实生产扫码入口只验证二维码获取及取消，未进行真人微信授权或实际安装；自动化使用 fixture 验证扫码后的明文命令、复制成功/失败、取消和迟到响应、平台及架构清理。

本地开发预览监听 0.0.0.0:3003，通过现有宿主端口映射提供 http://192.168.9.3:3003/?platform=macos#devices 。以 INSTALL_AUTH_CHECK=1 和 INSTALL_AUTH_API_ORIGIN=https://web.ddnsto.com 启用原开发扫码代理，宿主网络访问返回 200，实际二维码可显示。不修改 ddnsto-static、不部署线上。

未完成素材项：本工作区没有适用于新步骤的 macOS/Linux 真实终端与当前控制台截图；本次沿用原站样式的 HTML 操作示意并明确标注，不将示意图称作实机截图。真实截图仍待补齐，需用户验收当前交互。控制台发现设备、添加域名、连接检测与首次访问验证属于第二阶段，本期未修改。未验收 Safari、Firefox 和真实手机；Chromium 手机视口不代替真机。

### 2026-12-10 预览进程退出修复

用户反馈 3003 无法访问后，检查确认端口映射正常、预览进程已退出，宿主网络 curl 复现连接失败。改用 `docker exec -d` 在既有 linkeaseubuntu 容器中启动，固定 `/config/.local/share/mise/installs/node/24.14.0/bin/node`，脱离工具会话进程树；保留原扫码代理配置。进程在容器内 PPID 为 0，独立工具调用从宿主网络验证原地址返回 200。日志 `/tmp/ddnsto-homepage-install-preview.log`。该启动方式不配置容器重启后的自动启动。

### 2026-12-10 安装命令区域视觉修正

根据用户三张验收截图，移除跨步骤共用的大命令框。一键脚本命令只在第一步展示，生成后替换原扫码获取卡片；手动安装命令仅在第二步展示，生成后隐藏原获取按钮。返回对应步骤可再次复制，不重复扫码。关闭弹窗后焦点回到可见的复制按钮。弹窗采用独立紧凑文本框与 16px 网格间距，修复再次复制按钮贴住文本框及过大的留白；终端示意去除模板缩进造成的首行偏移。保留现有整体风格。

验证：npm run validate 通过（26 项基础测试）；完整浏览器回归 155 passed / 1 skipped。新增断言验证命令显示范围、生成后原入口隐藏，以及弹窗按钮与文本框的实际间距。以示例令牌在 360/390/768/1024/1440px 检查弹窗间距均为 16px，并查看 390/1440px 的弹窗及各步骤截图。宿主网络访问原 3003 预览地址返回 200；沿用独立 Docker 后台预览进程，未更新线上。

### 2026-12-10 移除视频入口、修正终端和下载布局

按最新验收意见移除本期新增的视频占位入口及对应事件、样式。终端示例改为直接写入整个 pre 元素，避免格式化工具重新插入 code 外部的模板空白，保证第一行与后续行左对齐。手动下载区改为居中单列：程序标题、架构选择框与下载按钮共享一列，按钮与选择框等宽；取消继承的自动右对齐，容器随内容自适应高度。

验证：npm run validate 通过（26 项基础测试）。新增浏览器回归断言检查终端原始文本无前导空白、下载按钮与选择框的实际位置及宽度一致、视频入口不再存在。360/390/768/1024/1440px 检查无横向溢出，已人工查看 390px 手动终端及 1440px 脚本终端、下载区截图。预览原地址宿主网络 GET 200；没有发布线上。

完整浏览器回归：156 passed / 1 skipped，另有一项既有 TCP 套餐动画采样测试在并发运行中未采到透明度峰值（0.875 < 0.9），单独重跑通过。安装流程及新增布局断言均通过；未修改无关动画代码或放宽断言。

### 2026-12-10 扫码后自动复制与提示修正

用户在 LAN HTTP 预览发现扫码完成后实际未复制。通过真实 Chromium 剪贴板复现：扫描响应延迟 6.5 秒，等待期间不执行 locator/evaluate（这些自动化操作会额外产生用户激活），用 CDP userGesture=false 读取结果；HTTP 和未预授权的 localhost 均在点击激活过期后复制失败。先新增 install-clipboard.spec.ts，旧实现失败：预期复制成功，实际要求再次复制。

新增 pending-clipboard.ts：首次点击时调用 Clipboard.write，并通过 ClipboardItem 的 Promise 在扫码完成后提供命令；取消、过期或扫码错误拒绝待写入数据，不写空占位内容。用户主动重试仍走直接复制。复制成功才显示已复制及再次复制；首次未成功显示复制命令/复制提示词，HTTP 自动复制受限明确说明原因；手动点击仍失败时提供手动选择文本提示。

真实原生剪贴板专项桌面/手机共 6 项通过：长等待后无需第二次点击完成写入并读回校验；取消扫码保留剪贴板原内容；非安全 HTTP 来源自动复制失败如实提示，首次手动点击可成功写入。没有预先授予 clipboard-write 权限，仅读回校验时授予 read。当前 LAN HTTP 地址不能保证自动复制，完整体验需要 HTTPS 或 localhost 安全上下文及浏览器允许；未绕过浏览器权限。WebKit 下载后因宿主库缺失不能运行，Firefox 在本容器启动页面失败；本轮不宣称 Safari/Firefox 真机验证通过。

技术依据：MDN Clipboard API 安全上下文/用户激活规则 https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API ，WebKit Async Clipboard API https://webkit.org/blog/10855/async-clipboard-api/ 。本地 3003 预览已热更新，宿主网络 GET 200，未发布线上。

最终验证：npm run validate 全部通过（26 项基础测试）；完整浏览器回归 163 passed / 1 skipped，包括 6 项真实剪贴板用例。未改生产部署及证书配置。

### 2026-12-10 手动安装终端同步真实命令

修复手动安装第二步终端仍显示固定“示例令牌”的问题。扫码前只显示生成命令的操作提示；扫码后终端直接使用与复制框相同的完整命令，包含真实用户令牌。切换架构、平台或退出安装方式时清除旧命令，避免继续展示上一配置的内容。macOS / Linux 共用此逻辑。

新增浏览器断言验证终端与扫码生成命令完全一致，以及切换架构后恢复扫码提示。npm run validate 通过（26 项基础测试）；本地 3003 预览热更新，宿主网络访问返回 HTTP 200，未发布线上。

完整浏览器回归：163 passed / 1 skipped，桌面和手机安装用例通过。

### 2026-12-10 扫码前展示一键安装命令

根据用户截图，在 macOS / Linux 一键脚本第一步的获取卡片增加真实命令模板预览，与安装命令共用内容源，令牌参数显示“扫码后自动填入”。预览无需登录，不发起扫码请求；点击复制仍走原扫码与自动复制流程，成功后原卡片隐藏并展示真实命令。此轮只调整一键脚本获取卡片，手动安装行为保持。

命令使用 set:text 输出，避免模板缩进进入 pre；允许换行，卡片高度随内容自适应。查看 390px / 1440px 截图，360/390/768/1024/1440px 命令框无横向溢出且首行无缩进。新增扫码前预览可见、无请求断言，并细化旧终端测试定位。最终 npm run validate 通过（26 项基础测试），完整浏览器回归 163 passed / 1 skipped。原局域网 3003 预览已热更新，宿主网络 GET 200；未发布线上。

### 2026-12-11 首屏安装入口调整

Windows 下载改为 Windows 安装，点击使用现有设备选择逻辑滚动到 Windows 安装指南。其他安装方式末尾新增“查看更多设备”，目标来自平台列表第一项，点击后重置为该设备，避免保留之前的平台选择。保留首屏按操作系统排序和现有样式。

验证：npm run validate 通过；更新首屏导航及统计故障场景测试，覆盖 Windows 安装跳转与更多设备重选。完整浏览器回归 160 passed / 1 skipped，两个旧下载地址断言更新后重跑通过；另一个既有 TCP 动画峰值采样失败，单独重跑通过（共 3 项重跑通过）。390/1440px 截图已检查，360/390/768/1024/1440px 入口无横向溢出。局域网 3003 预览热更新并返回 HTTP 200，未提交或发布线上。

### 2026-12-11 手动安装标签前置

macOS / Linux 安装方式顺序调整为手动安装、一键脚本、AI 帮我装，模板与运行时排序保持一致。默认仍选中原推荐的一键脚本；键盘 Home 切换至第一项手动安装。

验证：npm run validate 通过；完整浏览器回归 158 passed / 1 skipped，旧首项默认选中断言修正，并补充 Home 键进入手动安装断言；修改期间受热更新影响的用例与断言修正后共 5 项重跑全部通过。390/1440px 截图检查无重叠，360/390/768/1024/1440px 顺序正确。3003 预览已热更新，未提交或发布线上。

### 2026-12-11 首屏其他安装方式文案精简

删除重复的“其他设备”入口，将“一键脚本安装”改为“一键脚本”，“查看更多设备”改为“更多设备”，保留原有跳转与首设备选择。同步更新导航、无脚本与刷新位置测试中的入口定位。

验证：npm run validate 通过；完整浏览器回归 161 passed / 1 skipped，两项仍定位已删除入口的刷新测试更新后重跑通过。390/1440px 截图已检查，360/390/768/1024/1440px 无横向溢出，预览已热更新。未提交或发布线上。

### 2026-12-11 更多安装方式入口命名

按最新反馈将首屏“更多设备”改为“更多安装方式”，保留首设备选中与滚动行为，同步调整已有测试入口名称。390/1440px 截图已检查，360/390/768/1024/1440px 无横向溢出。validate 日志显示类型、格式、构建与 26 项基础测试全部完成通过，但工具会话最终返回 143；浏览器回归 162 passed / 1 skipped，既有 TCP 动画采样测试单独重跑通过。预览已热更新，未提交或发布线上。

### 2026-12-11 终端实机缩略图与大图查看（macOS 待授权）

按用户提供的测试设备采集真实终端窗口，新增 TerminalScreenshot 图片查看组件。Linux 一键脚本和手动安装第二步显示对应截图，通用 Unix 终端入口复用 Linux 图；既有 terminal-windows 深链接显示 Windows PowerShell 图，不恢复之前隐藏的 Windows 终端标签。点击缩略图打开原图，支持 Esc、关闭按钮、点击遮罩及关闭后焦点返回；平台/方式切换关闭旧弹层。扫码弹窗改为显式 .flow-dialog 定位，避免新增图片 dialog 干扰认证。

素材来源：public/images/installation/terminal/linux-script.png、linux-manual.png 为本机 Ubuntu Xterm 原始窗口截图（scrot -ub）；windows-script.png 为用户指定 Windows 测试机的真实 PowerShell 窗口截图（系统屏幕截图 helper，经交互式 RDP 会话采集），内容使用官网相同的完整 Windows 命令模板。仅输入命令、没有按回车执行安装，没有绑定测试账号或伪造成功输出。令牌使用明确占位 YOUR_DEVICE_TOKEN，页面文案说明使用扫码复制的真实命令。未对截图内容做绘制或合成。Windows 临时截图计划任务、采集窗口和 RDP 连接已清理；本机采集窗口已关闭。

未完成：macOS SSH 可连接，但截图技能的系统权限预检查返回 screenCapture=false；已发起一次系统请求并请用户授权，目前没有获准，因此 macOS 仍保留原操作示意，没有替换成 Linux 截图。还需用户在 Mac 测试机允许屏幕录制后补采 macOS 脚本/手动图。用户尚未提供专用测试令牌，所以现有截图呈现“命令已粘贴、准备按回车”，不宣称安装完成。

验证：npm run validate 通过（26 项基础测试）；最终完整浏览器回归 166 passed / 1 skipped，另有既有 TCP 动画峰值采样失败，单独重跑通过。新增 Linux/Windows 图片与弹层用例覆盖原图、焦点返回、Esc 和扫码弹窗隔离；390/1440px 页面和弹层截图已检查，360/390/768/1024/1440px 无横向溢出。3003 局域网预览 GET 200，未提交或发布线上。

### 2026-12-11 macOS 终端示意图补齐

用户明确允许制作 macOS 终端示意图，替代待授权的真机采集；无需继续等待屏幕录制权限。新增 macos-script.svg 和 macos-manual.svg，以 macOS 窗口栏、zsh 提示符和对应命令展示粘贴操作，不包含虚构成功输出。手动图明确标为 Apple Silicon 示例。图片、缩略图说明、alt 和大图弹层名称均标注“操作示意”，Linux/Windows 仍标注实机截图。两种安装方式均接入既有点击放大、Esc 关闭与焦点返回。

验证：npm run validate 通过（26 项基础测试）；完整浏览器回归 168 passed / 1 skipped，新增 macOS 两种方式图片加载、示意标识与放大用例通过。既有功能卡片鼠标返回测试单独重跑通过。390/1440px 弹层截图已检查，360/390/768/1024/1440px 无横向溢出。预览热更新，未提交或发布线上。

### 2026-12-11 控制台发现设备与添加域名场景图

删除电脑安装第三步红框中的两行说明，以“发现新设备”“添加域名”两张缩略图替换原简化设备卡片，保留进入控制台按钮。截图来自 console-2026 实际工作台及弹窗，使用本地模拟账号、设备和域名数据，未创建真实域名、未修改控制台源码。支持点击放大、Esc/按钮/遮罩关闭与焦点返回，手机单列、桌面双列，内容高度自适应。

验证：npm run validate 通过（26 项基础测试）；完整浏览器回归 171 passed / 1 skipped；修正旧固定高度样式覆盖后，相关桌面/手机用例 2 项重跑通过，390/1440px 页面与大图检查通过，未出现横向溢出。3003 局域网预览 GET 200；未提交或发布线上。

### 2026-12-14 macOS 手动安装直接下载卡片

将 macOS 手动安装的架构下拉框与独立下载按钮替换为 Apple Silicon（M 系列）、Intel 两个并排下载卡片，点击直接打开既有官方下载包，并同步后续运行命令使用的二进制架构；切换架构清空此前生成的命令。现有 macOS 发布包同时包含两种架构，因此两张卡片共用已核实的包地址。Linux 保留原多架构选择。390/1440px 截图已检查，360/390/768/1024/1440px 无横向溢出。预览热更新，未提交或发布线上。

验证：npm run validate 通过（26 项基础测试）；完整浏览器回归 170 passed / 1 skipped，既有手机 TCP 套餐动画测试单独重跑通过。桌面及手机的两张下载卡片、架构切换后命令更新和旧命令清理均通过。

### 2026-12-14 默认程序下载与精简卡片

按用户反馈移除 macOS 两张架构卡片的“↓ 下载”一行，保留整卡下载链接；“手动安装”标签改为“程序下载”，macOS/Linux 默认选中该首项。一键脚本仍可手动切换。检查 390/1440px 页面，360/390/768/1024/1440px 无横向溢出且默认选中正确。

验证：npm run validate 通过（26 项基础测试）；完整浏览器回归 157 passed / 1 skipped，14 项依赖旧默认脚本或标签文案的测试更新后全部重跑通过。预览已热更新，未提交或发布线上。

### 2026-12-14 Linux 架构下载卡片

Linux 程序下载同步替换为四张两列架构卡片（x86_64、ARM64、ARM 32 位、MIPS 小端），移除可见下拉框及独立下载按钮。沿用官方多架构压缩包，点击卡片同步后续命令架构；窗口标题统一为程序下载。五种视口无横向溢出，390/1440px 截图检查通过，四种卡片点击后的二进制说明逐一核对通过。

验证：npm run validate 通过（26 项基础测试）；完整浏览器回归 171 passed / 1 skipped。预览已热更新，未提交或发布线上。

### 2026-12-16 移除新手入门入口

删除官网桌面导航、手机导航、首页安装区域与文档中心的新手入门入口及专用样式，保留 /guide/ 直达内容。同步调整静态输出和浏览器测试中的旧入口断言。390/1440px 导航截图检查通过，360/390/768/1024/1440px 均无入门链接且无横向溢出。

验证：validate 的类型、格式和构建检查通过；旧入口保留断言更新后 npm test 全部 26 项通过。完整浏览器回归 170 passed / 1 skipped，既有功能卡片鼠标返回用例单独重跑通过。预览已热更新，未提交或发布线上。
