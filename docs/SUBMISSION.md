# HackTheFashion Global'26 — 投稿草稿（12-08 投稿期开后提交）

## 赛道
Fashion for Everyone（转售 + 可持续），兼 Try-On Commerce

## 标题
ReWear — 二手衣服，先试再买

## 文字说明（Devpost description，英文版，提交时用）
> Buying secondhand clothes online is a gamble: you can't try them on, and you usually can't return them. Fit uncertainty is the #1 reason people don't buy used — so good clothes go to landfill instead.
>
> ReWear puts an AI fitting room on every secondhand listing. Upload one photo of yourself, tap "Try On" on any pre-owned item, and see yourself wearing that exact garment before you pay — powered by the Clothsy AI try-on API. A before/after slider, size guidance ("runs half a size small"), one-tap full-outfit try-ons, and a sustainability ledger (CO₂ and water saved vs. buying new) turn a guessing game into a confident purchase.
>
> Track: Fashion for Everyone — resale and sustainability. The try-on API is the core of the experience, not a wrapper: every listing, every outfit, every decision runs through it, with real latency shown on screen.
>
> Built with Node.js (zero-dependency server proxy — the API key never reaches the browser) and vanilla HTML/CSS/JS. Demo mode runs the full flow on pre-generated results; with a key it calls the live Clothsy API.

## 中文说明（备用）
二手衣服网上买最大的问题是不能试穿、基本不能退，尺码合不合适全靠猜，很多人因此不敢买二手。ReWear 给每个二手上架都加了一键 AI 试穿：上传一张照片，就能看到自己穿上这件真正的二手衣服的样子，合身再买。带前后对比、尺码建议、整套搭配试穿和环保账本（省多少 CO₂ 和水）。赛道 Fashion for Everyone。

## 提交物清单
- [ ] 代码仓库 URL（公开 + MIT licence，或私密共享给 support@fabricvton.com）
- [ ] 文字说明（上）
- [x] 截图 4 张（docs/shot-1..4）+ 真实试穿结果图 3 张（docs/live-tryon-*.jpg）
- [x] 演示视频已生成 docs/rewear-demo.mp4（约 88 秒，真实截图+真实试穿图+英文字幕）；待上传 YouTube 设公开
- [ ] 测试链接（部署链接 + 说明演示模式/真实模式）
- [ ] 团队代表（待定）
- [ ] 获奖后面试（待定）

## 待办
- [x] API key：2026-12-08 已通过控制台 Google 登录直接开 key（新账号 20 次免费额度）
- [x] 有 key 后实测真实试穿至少 3 次，记下真实延迟，更新 README 与演示（3 次全成功，平均 26.4 秒）
- [x] 部署包就绪：deploy-static/（GitHub Pages 静态演示）+ render.yaml（Render 真实模式），见 docs/DEPLOY.md；待建仓推送
- [x] 截图已完成
- [x] 视频已生成，待上传 YouTube
- [ ] Devpost 投稿（账号 mbggcfm 已有，投稿期已开，截止 12-31 17:00 EST）

## Devpost 投稿字段定稿（直接粘贴）
- Project name: ReWear — Try On Secondhand Clothes Before You Buy
- Tagline: An AI fitting room on every pre-owned listing, powered by the Clothsy try-on API.
- Built with: Node.js, vanilla JavaScript, HTML/CSS, Clothsy AI Try-On API
- Try it out links: [静态演示链接]（demo mode, instant）+ [Render 真实模式链接]（live Clothsy API, free tier may take ~1 min to wake）
- Video: [YouTube 链接]
- Repo: [GitHub 仓库链接]（MIT）
- 实测数据写进说明：3 次真实试穿全成功，17.0s/23.8s/38.5s，平均 26.4s
