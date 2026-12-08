# 新手入门教程合入与发布准备

## 当前状态

官网源码已包含 `/guide/`，仅启动本地静态预览。用户已验收，正式产物已更新本地 ddnsto-static；尚未更新线上服务器。

- 官网预览：http://192.168.9.3:3003/
- 教程预览：http://192.168.9.3:3003/guide/
- 服务：tmux 会话 `ddnsto-homepage-guide-preview`，Python 静态服务器提供本项目 `dist/`。
- 预览无业务后端代理，不用于扫码登录验收；官网原有扫码逻辑未修改。
- 内容来源：工作区 `docs/tutorial-preview/index.html` 中用户确认的简洁版本，包含访问路径示例。
- 图片来源：`docs/tutorial-preview/assets/website.png`，实际网页截图，已复制入 `public/images/guide/website.png`，不依赖原目录或外部参考服务。
- 源码维护入口：`src/features/guide/Guide.astro`、`src/content/guideExamples.ts`。原独立教程仅留作历史预览，不再同步维护。

## 验收后的静态发布

源：本项目在 Node >=22.23.4 下执行 `SITE_ENV=production SITE_URL=https://web.ddnsto.com npm run build` 得到的 `dist/`。

目标：`servers/ddnsto-static/runtime/py-static/`，服务器对应 `/home/ddnsto/shared/ddnsto-static/runtime/py-static/`。

导入需要覆盖官网拥有的入口 HTML（包括新 guide/index.html 和已改的首页、文档入口）、图片及构建生成的 `_astro` 资源。以实际构建清单为准，不能只复制教程 HTML；不可清空 py-static，也不可删除 app、bind 等独立应用入口。构建资源和页面应成套发布，过渡期保留旧构建资源供缓存中的旧 HTML 使用。

发布前记录静态仓库原提交与新增/替换文件清单。发布后检查 `/guide/` 直接访问、刷新、章节链接、所有资源、首页三个入口、正式 canonical 和 sitemap；同时回归控制台与绑定入口。

回滚时恢复本次清单内旧文件及官网导航，移除本次新增且无其他页面引用的教程文件，按原静态同步方式回滚；不触碰其他业务目录。

无需新增官网运行进程或业务 API。当前临时预览服务仅用于本地审阅。

## 后续防丢失约束

官网源码中的 /guide/ 路由随每次构建生成，guide-output 测试同时检查正文和入口。部署脚本的 publish_homepage_to_ddnsto_static 要求新产物包含 guide/index.html；本地和远程同步若目标已有教程而来源缺失，则在文件变更前拒绝同步。不要绕过保护直接 rsync --delete。

构建产物、源码与同步保护分别保存在对应 Git 仓库，父工作区记录版本指针。此保护覆盖维护流程，不能代替备份，也不能阻止绕过脚本的人工删除。
