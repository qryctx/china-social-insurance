# 五险一金指南

被裁员后，失业金能领多久？医保怎么续？公积金能否提取？

**[在线查询](https://qryctx.github.io/china-social-insurance/)** · [失业金测算](https://qryctx.github.io/china-social-insurance/#job) · [城市对比](https://qryctx.github.io/china-social-insurance/#compare) · [门诊测算](https://qryctx.github.io/china-social-insurance/#care)

![广州五险一金查询示例](docs/home.png)

## 功能

- 按实际缴费月份估算失业金，支持多地参保经历。
- 查询医保接续、养老缴费、生育和工伤待遇、公积金提取条件。
- 对比城市政策，查看官方原文，打印或导出清单。

## 数据覆盖

<!-- coverage -->
失业金快照 2026-12-14 · 最近补录核实 2026-12-16 · 内地 31 个省级地区 · 369 个查询入口

| 地方政策 | 覆盖地区 | 比例 |
|---|---:|---:|
| 失业金首月 | 202 | 54.7% |
| 领取期限 | 368 | 99.7% |
| 失业金合计 | 201 | 54.5% |
| 地方医保衔接 | 369 | 100.0% |
| 医保统筹区 | 369 | 100.0% |
| 养老缴费 | 192 | 52.0% |
| 生育保险 | 247 | 66.9% |
| 工伤离职补助 | 337 | 91.3% |
| 公积金 | 297 | 80.5% |

[按月求职补贴](docs/supplements-20261216.md) · 旧制取消 21 地，待核实 348 地。

首次缴满五年，201 地可直接计算合计。另有 93 地需选辖区或档位、61 地需确认当地最低工资、13 地需输入个人缴费基数并按需选档。补齐这些信息后，369 地可算首月，368 地可算合计，不含手填核定期限。公积金按至少一项地方规则计，含封存、转移、贷款或自愿缴存。离职提取已核实 22 地，部分核实 74 地，口径冲突 2 地。统筹区仅作参考。
<!-- /coverage -->

[分省及城市缺口](https://qryctx.github.io/china-social-insurance/#coverage) · [下载缺口清单](https://qryctx.github.io/china-social-insurance/gaps.csv)

## 数据下载

[完整 JSON](https://qryctx.github.io/china-social-insurance/policies.json) · [城市政策 CSV](https://qryctx.github.io/china-social-insurance/cities.csv) · [权益清单 CSV](https://qryctx.github.io/china-social-insurance/rights.csv)

[出处 CSV](https://qryctx.github.io/china-social-insurance/sources.csv) · [历史 CSV](https://qryctx.github.io/china-social-insurance/history.csv) · [明细 CSV](https://qryctx.github.io/china-social-insurance/coverage.csv)

政策来自政府公开文件，未核实金额不参与计算。结果仅供参考，以当地经办机构核定为准。个人输入仅在浏览器本地处理。

[开发文档](docs/development.md) · [数据维护](docs/data.md) · [来源管理](docs/sources.md) · [反馈问题](https://github.com/qryctx/china-social-insurance/issues)
