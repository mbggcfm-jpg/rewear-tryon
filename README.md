# ReWear — 二手衣服，先试再买

HackTheFashion Global'26 参赛作品 · 赛道：Fashion for Everyone（转售 + 可持续）

## 一句话

二手衣服最大的问题是**不能试穿、基本不能退**。ReWear 让每一件二手上架都带一键 AI 试穿：上传一张照片，就能看到自己穿上这件真正的二手衣服的样子，合身再买。

## 功能

- **上传照片一次，全站通用**：支持 JPEG/PNG（≤4MB），只对自愿成年人照片试穿
- **二手商品流**：6 件真实感二手上架（实拍图、尺码、成色、价格、新品价对比、卖家）
- **一键 AI 试穿**：Clothsy AI 试穿 API，进度条 + 真实耗时显示，失败自动退款（不扣次数）
- **前后对比滑杆**：拖动看试穿前 / 试穿后
- **尺码建议**：每件衣服给出版型提示（偏大 / 偏小 / 标准）
- **搭一身**：一键试穿整套搭配（针织毛衣 + 百褶裙），链式试穿
- **可持续账本**：每件标 CO₂ / 水节省量，买下后计入个人累计
- **收藏、分享**：造型收藏进本地，分享文案自带 AI 生成说明

## 技术

- Node.js 服务端（**零 npm 依赖**，只用内置模块）：静态托管 + Clothsy API 代理
- API key 只存在服务端环境变量 `CLOTHSY_API_KEY`，绝不进浏览器代码
- 两种模式：`live`（有 key，真实 Clothsy API）/ `demo`（无 key，预生成结果 + 模拟延迟，全流程可跑通）
- 前端：原生 HTML/CSS/JS，无框架，手机端自适应

## 运行

```bash
cd server
node index.js          # 演示模式：http://localhost:3000
CLOTHSY_API_KEY=你的key node index.js   # 真实模式
```

不需要 `npm install`。Node 18+ 即可。

## 演示模式说明

没有 API key 时服务自动进演示模式：试穿走预生成结果（`public/assets/demo-*.jpg`），
延迟 9–14 秒模拟出图时间。API key 到账后设环境变量重启即切真实模式，
届时可上传自己的照片实时试穿。演示模式的试穿图由 AI 生成、界面上有明确标注。

## 真实试穿实测（2026-12-08，live 模式）

用自带模特样张对 3 件衣服做真实试穿，3 次全部成功，从发起试穿到拿到结果的实测耗时：
- 轻水洗短款牛仔外套（denim-jacket）：38.5 秒
- 鼠尾草绿亚麻中长连衣裙（linen-dress）：17.0 秒
- 奶油色粗针织毛衣（knit-sweater）：23.8 秒

平均约 26.4 秒，范围 17–39 秒——比演示模式模拟的 9–14 秒要长，真实出图就是这个速度。结果图存在 `docs/live-tryon-*.jpg`。每次成功试穿扣 1 credit，本次 3 次共扣 3 credit。

## API key

已于 2026-12-08 通过 Clothsy 控制台 Google 登录直接开 key（新账号 20 次免费额度），3 次真实试穿共扣 3 credit，剩 17 次。不要再走旧的谷歌表单路线。不要把 key 提交进仓库。

## 目录

- `server/` — Node 服务（`index.js` 代理 + 演示模式，`package.json`）
- `public/` — 前端（`index.html`、`styles.css`、`app.js`）
- `public/data/garments.json` — 二手商品目录
- `public/assets/` — 模特样张、衣服图、演示试穿结果
- `docs/` — 投稿说明、演示视频脚本、截图

## 试穿 API 调用链（真实模式）

```
浏览器 --POST /api/tryon--> 服务端 --POST /images--> Clothsy
浏览器 <--202 {id}-------- 服务端 <--201 {img_id}---- Clothsy
浏览器 --轮询 GET /api/tryon/:id--> 服务端 --GET /tryons/:id--> Clothsy
浏览器 <--{status, resultUrl}------ 服务端 <--{status, resultUrl}-- Clothsy
```

每次试穿 1 credit，失败自动退款；`Idempotency-Key` 用 UUID 防重复扣费。

## License

MIT
