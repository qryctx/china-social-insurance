# 城市社保指南

[在线查询](https://qryctx.github.io/china-social-insurance/) · [城市对比](https://qryctx.github.io/china-social-insurance/#compare) · [失业金测算](https://qryctx.github.io/china-social-insurance/#job) · [门诊测算](https://qryctx.github.io/china-social-insurance/#care)

面向普通参保人的独立公开资料库。2026-12-14 快照，分批核实。覆盖内地 31 个省级地区的 369 个查询入口，含 333 个地级地区、4 个直辖市和 32 个省级直辖县级地区。行政区划索引基于 [china-division](https://github.com/modood/Administrative-divisions-of-China) 2.7.0，拼音由 pinyin-pro 生成。统筹区另列，尚未核实为 null。

[完整 JSON](https://qryctx.github.io/china-social-insurance/policies.json) · [五年参保对比 CSV](https://qryctx.github.io/china-social-insurance/cities.csv)

首批北京、上海、广州、深圳支持首次普通失业金和限定参保类型的普通门诊估算。其他城市分批录入。历史日期仅限收录版本。未核实不按零计算。未覆盖特殊人群、跨境、异地结算、住院账单、重复申领和多项补助叠加测算。各项以当期经办机构核定为准。输入只在浏览器内使用。

## 维护

使用 Node 24，执行 `npm ci`、`npm run dev`。提交前运行 `npm run check`、`npm test`、`npm run build`。本机安装 Chrome 后可执行 `node scripts/smoke.mjs https://qryctx.github.io/china-social-insurance/` 验证桌面与手机宽度。

- data/regions 按行政区划索引。首批四城、其余重点城市、重点就业地区及其他地区依次对应 batch 1 至 4。
- data/unemployment 按城市名或省份匹配。start 为收录版本起点，history 为起止日期均包含的历史金额。rates 为首月各档标准。政策日期不明留空。
- data/medical 按已确认的城市统筹区维护。plans 依次为适用人群、机构、百分比、起付标准和独立门诊支付限额。特殊分段在 src/rules.ts 处理。
- data/sources 收录原文与全国规则。refs 用空格分隔，指向来源表。各条沿用快照核实日。更新需保存历史版本、检查文件效力及适用地区，再修订测试和快照日期。
- 每周一北京时间 09:20 检查已收录 URL。首次建立基线，后续内容变化和访问错误写入 Actions 的 review.json 制品。缓存过期会重建基线。动态页面变化需人工复核，新增文件仍需查询当地主管部门。main 推送后自动测试和发布。

请勿在公开反馈中提供身份证、病历、参保记录等个人信息。

## 裁员后先做什么

[打开权益清单](https://qryctx.github.io/china-social-insurance/#rights) · [办理时间线](https://qryctx.github.io/china-social-insurance/#timeline) · [证据清单](https://qryctx.github.io/china-social-insurance/#evidence) · [下载政策卡片](https://qryctx.github.io/china-social-insurance/rights.csv)

选择解除情形并填本单位日期和工资。月平均工资包括应得奖金津贴等，另填的未付奖金只用于离职结算。当地平均工资及最低工资须按解除时适用口径填报，缺少时仅给出待核算式。工龄含最后工作日，月末、闰日临界情况请核对经办口径。违法解除赔偿与恢复履行分开，未经认定的项目不进入小计。

按实际失业保险缴费月填写多地记录，起领日留空按快照估算。结果只在当前页面生成，跳转前可导出 TXT 或打印。假设金额和资格未变，不预测未来政策。争议时效仅作提前提醒，请及时向仲裁机构核对。

数据源 data/rights.json 加入 policies.json 的 rights 数组，原城市 CSV 格式保留。refs 按空格引用官方来源。null 表示未核实。核实状态仅指所述规则，办理耗时、起止日期、不同区县及特殊群体需分别核对。每周巡检对链接、正文摘要、新增相关标题与60日内到期文件生成复核清单，无法覆盖未收录站点和动态页面。

本地验证需要 Node 24 和 Chrome。执行 npm run check、npm test、npm run build。启动预览后可执行 node scripts/exit-smoke.mjs https://qryctx.github.io/china-social-insurance/ 验证线上发布，省略网址默认使用本机 4552 端口。
