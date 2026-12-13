# ReWear 部署方案（免费）

两条路，推荐两条都上：静态演示给评委秒开，真实模式证明 API 真跑。

## A. 静态演示（GitHub Pages，零服务器，推荐先上）
- 内容：`deploy-static/`（已生成，含 demo-shim.js 拦截 /api/*，全流程可跑，预生成结果）
- 步骤：建公开仓库 → 把 deploy-static 内容推到仓库根或 gh-pages 分支 → Settings → Pages 开启
- 优点：免费、秒开、不消耗 Clothsy 额度（剩约 17 次，省着给评委/录视频）
- 界面已标注演示模式 + AI 生成，合规

## B. 真实模式（Render 免费 Web Service）
- 配置：根目录 `render.yaml` 已写好（Node、零依赖、startCommand=node server/index.js）
- 步骤：Render 用 GitHub 登录 → New Web Service 选仓库 → 环境变量填 CLOTHSY_API_KEY（key 只填 Render 后台，绝不进仓库）→ 部署
- 注意：Render 免费档闲置会休眠，首次打开等约 30–60 秒；投稿说明里注明，并把静态演示链接放前面
- 额度：每次真实试穿扣 1 credit，剩约 17 次；评委乱点可能耗完，耗完后自动失败退款不扣费，但体验变差——所以静态链接做主链接

## 仓库打包清单（公开仓库，MIT）
- server/ public/ deploy-static/ docs/（截图+视频） README.md LICENSE render.yaml .gitignore
- 已核查：代码里无 key，只有环境变量引用；.gitignore 已挡 .env
- 不要提交：任何含 key 的文件、旧谷歌表单相关东西

## 卡点（需账号/人工）
1. GitHub 建仓+推送+开 Pages：需登录 GitHub（账号 mbggcfm-jpg，谷歌登录可能要手机验证）
2. Render 注册+连仓库+填 key：需账号；key 由持有者填入后台
3. YouTube 上传演示视频：需谷歌账号登录（可能要手机点确认）
4. Devpost 投稿：账号已有（mbggcfm），填表提交即可，文案见 docs/SUBMISSION.md
