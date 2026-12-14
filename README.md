# 被裁员后，五险一金怎么办？

[在线查询](https://qryctx.github.io/china-social-insurance/) · [城市对比](https://qryctx.github.io/china-social-insurance/#compare) · [失业金测算](https://qryctx.github.io/china-social-insurance/#job) · [门诊测算](https://qryctx.github.io/china-social-insurance/#care)

面向普通参保人的独立公开资料库。2026-12-14 快照，分批核实。覆盖内地 31 个省级地区的 369 个查询入口，含 333 个地级地区、4 个直辖市和 32 个省级直辖县级地区。行政区划索引基于 [china-division](https://github.com/modood/Administrative-divisions-of-China) 2.7.0，拼音由 pinyin-pro 生成。统筹区另列，尚未核实为 null。

[完整 JSON](https://qryctx.github.io/china-social-insurance/policies.json) · [五年参保对比 CSV](https://qryctx.github.io/china-social-insurance/cities.csv)

失业金按省级期限与城市金额分别核实。北京、上海、广州、深圳另支持限定参保类型的普通门诊估算。其他城市分批录入。历史日期仅限收录版本。未核实不按零计算。未覆盖特殊人群、跨境、异地结算、住院账单、重复申领和多项补助叠加测算。各项以当期经办机构核定为准。输入只在浏览器内使用。

## 维护

使用 Node 24，执行 `npm ci`、`npm run dev`。提交前运行 `npm run check`、`npm test`、`npm run build`。本机安装 Chrome 后可执行 `node scripts/smoke.mjs https://qryctx.github.io/china-social-insurance/` 验证桌面与手机宽度。

- data/regions 按行政区划索引。首批四城、其余重点城市、重点就业地区及其他地区依次对应 batch 1 至 4。
- data/unemployment 按城市名或省份匹配。start 为收录版本起点，history 为起止日期均包含的历史金额。rates 为首月各档标准。政策日期不明留空。
- data/medical 按已确认的城市统筹区维护。plans 依次为适用人群、机构、百分比、起付标准和独立门诊支付限额。特殊分段在 src/rules.ts 处理。
- data/sources 收录原文与全国规则。refs 用空格分隔，指向来源表。各条沿用快照核实日。更新需保存历史版本、检查文件效力及适用地区，再修订测试和快照日期。
- 每周一北京时间 09:20 检查已收录 URL。首次建立基线，后续内容变化和访问错误写入 Actions 的 review.json 制品。缓存过期会重建基线。动态页面变化需人工复核，新增文件仍需查询当地主管部门。main 推送后自动测试和发布。

请勿在公开反馈中提供身份证、病历、参保记录等个人信息。

## 五险一金清单

首页支持地图选省、城市名、拼音及代码搜索。城市分享链接使用 #city/440100，历史明细使用 #detail/440100。按各项业务所在地选择城市，展开查看条款和历史版本。失业金测算仅填写实际参保月，按需填写养老基数和公积金封存日期。跨城核算分领取地展示，结果仅供估算。个人信息只在当前页面使用，切换前可导出或打印。

[政策卡片 CSV](https://qryctx.github.io/china-social-insurance/rights.csv) 和 JSON 的 rights 数组按 topic 区分险种。空值表示尚未核实。已失效或部分核实的卡片不作为计算依据。日期为资料快照，需核对申请时当地文件。

运行 `node scripts/exit-smoke.mjs https://qryctx.github.io/china-social-insurance/` 检查首页、跨省试算、旧链接、导出和打印。

## 地图和统计口径

[外交部中国地图下载页](https://www.mfa.gov.cn/ziliao_674904/zgdt/202607/t20260722_11989560.shtml) 提供自然资源部监制的横版原图，审图号 GS(2021)5448号。原始 JPEG 不重绘、不裁切，不修改颜色和界线。透明导航区只用于点击省份，不能用于判定行政边界。小区域、交界处或图片加载失败时可直接选择列表。 [地图审核管理规定](https://www.fmprc.gov.cn/wjb_673085/zzjg_673183/bjhysws_674671/bhflfg/dtdmxgfl/202303/P020230313586143347764.pdf)

[国家统计局行政区划年表](https://www.stats.gov.cn/english/Statisticaldata/annualdata/)用于核对地级总数。尚未完成民政部门最新代码逐项校验。首页统计按首次缴满五年且能取得数值的地区计数。地方医保衔接按命中当地或省级补充说明计数，不代表全部情形核实。省级 term 数组从满一年起索引，末项为封顶月数，空项表示口径待核。省级规则仅在适用地区生效，区县有不同档位的地区需另核参保区县。
