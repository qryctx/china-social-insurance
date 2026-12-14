# 本地开发

使用 Node 24，执行 `npm ci`、`npm run dev`。提交前运行 `npm run check`、`npm test`、`npm run build`。本机安装 Chrome 后可执行 `node scripts/smoke.mjs https://qryctx.github.io/china-social-insurance/` 验证桌面与手机宽度。


运行 `node scripts/exit-smoke.mjs https://qryctx.github.io/china-social-insurance/` 检查首页、跨省试算、旧链接、导出和打印。

更新数据后运行 `npm run build`，一并提交自动生成的 README 覆盖统计。main 推送后自动发布到 GitHub Pages。
