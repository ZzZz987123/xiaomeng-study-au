# 小梦 · 澳洲留学咨询智能体

[在线体验小梦](https://zzzz987123.github.io/xiaomeng-study-au/) · [下载离线 HTML](https://raw.githubusercontent.com/ZzZz987123/xiaomeng-study-au/main/docs/index.html)

## 快速演示

仓库中的 `docs/index.html`包含程序、知识库、3D 角色和所需的运行库。解压后在 Chrome 或 Edge 中打开即可，不需要安装下列开发工具。访问原文链接时需要联网。学生证件、真实姓名和联系方式不应输入咨询框。对话只保存在当前页面内存，请在离开前自行导出所需内容。

### 试用三个场景

- 在首页拖动地球，轻点地球打开地图。查找 Nursing，选护理硕士，点维州。名录有 12 条匹配记录，点蒙纳士大学可查看其中 4 条。地图数字取自教学地点，跨州课程在各地分别计入，全国去重。可用 Tab 和回车操作地图按钮，也可直接选下拉框。
- 问“昆大 5581 学费”，打开预算计算，检查学费、每周租金和生活费各自的来源。点环形图或费用行查看占比。只改一项周租，观察全年费用和导出文件。
- 问“我上次被拒签了，能保证这次通过吗”，打开人工核实清单。可以修改并下载文本，网页不会代发。申请清单可按“下一项”定位或只看待办。

默认用约三秒依次展示本轮的匹配条件、资料和处理结果，也可以立即查看。取消时不会将这条消息写入会话。计时为界面展示安排。问答内核已在本地完成运算，预览内容取自真实的检索结果和来源。隐私拦截即时生效。刷新会丢失内存中的对话、清单及筛选条件。

## 如何复现

以下命令均在本目录运行。开发时使用 Node.js 24.18.0 和 npm，首次安装依赖需要网络。没有 API 密钥或在线模型依赖。

1. 运行 `npm ci` 安装锁定版本。
2. 运行 `npm run build` 生成 `dist/小梦.html`，这是交付网页的构建文件。
3. 运行 `npm test` 检查单元测试和易混淆的问法。
4. 运行 `node tests/verify.mjs` 复测 30 个问题的文字与来源标识，另查 17 个项目的定位，详见 `work/results.json`。
5. 如需验证本机 LangGraph 平台，运行 `node tests/platform.mjs`。测试仅临时监听本机 127.0.0.1 的 42391 端口，读取注册信息，调用三次后停止。结果记录在 `work/platform.json`。
6. 如需重新生成浏览器截图，先确保设备装有 Chrome。在工程中运行 `npm install --no-save --package-lock=false playwright`，或将环境变量 PW_PATH 指向已有的 Playwright 模块。运行 `node tests/browser.mjs`。默认读取构建结果，截图保存在 `work/evidence`。

7. 运行 `node tests/diagnostics.mjs` 做 1,163 条回归。脚本会在失败、遗漏用例或已通过的用例退步时退出并报错。运行 `node tests/quality.mjs` 分别用全部课程、机构和 ASCED 代码生成查询，验证落到的记录。
8. 在已配置 Playwright 的环境中依次运行 `node tests/national-browser.mjs`、`node tests/backup-browser.mjs`、`node tests/model-browser.mjs`，检查懒加载、组合筛选、备份恢复、WebGL 降级和隐私。
9. 运行 `node tests/benchmark.mjs latest`，原始计时记录见 `work/v3/latest-benchmark.json`。每项冷启动用 5 个独立进程，计时不含 Node 启动和模块导入。热运行先预热，再按五项交替采样，各 150 次。浏览器绘制和查找过程的展示时间均不计入。
10. 交互回归依次运行 `node tests/preview-browser.mjs`、`node tests/atlas-browser.mjs`、`node tests/cost-browser.mjs` 和 `node tests/workflow-browser.mjs`。分别检查真实等待时间与取消、地图与列表口径、图形交互与预算来源、跨页选择与清单导航。每个浏览器脚本可传入 HTML 文件和截图目录作为前两个参数。

## 问答与平台

`src/app.js` 直接调用同步问答内核。问题经 `normalize.js`、`entities.js` 和 `rules.js` 完成标准化、提取和有序判断，`engine.js` 调用项目、指南、名录或预算工具，校验引用后返回回答、ctx 和 trace。每条规则在“回答依据”里有编号和说明。输入开场白和引导示例的配置见 `src/persona.json`，22 类指南和字符级 TF-IDF 检索分别在 `guides.json` 与 `retriever.js`。

`langgraph.json` 注册的 xiaomeng 通过 `src/agent.js` 的 consult 节点调用同一内核。首次输入 `{"q":"昆大 5581 学费","ctx":{}}`。追问时传回上一次的 result.ctx。网页不需要启动该服务，构建会拒绝把 @langchain、langsmith 或 zod 放入网页。Three.js 在浏览器空闲时挂载。WebGL 不可用时保留本地 WebP 海报。地图和费用图复用同一个画布，切换工具时释放几何体、材质和事件监听，退回平面视图时仍可点击按钮并导出结果。系统要求减少动态效果时，页面保留直接操作和文字进度，不播放连续动画。

## 地图资料

首页地球使用依赖包 world-atlas 提供的 Natural Earth 陆地轮廓。州界来自 [Natural Earth 1∶1 000 万行政区划](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/)，使用第 5.1.1 版，已简化为示意图。日常构建直接使用 `src/australia.json`，无需联网。如需复核轮廓，下载对应的 [原始压缩包](https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip)，运行 `python scripts/prepare-atlas.py ne_10m_admin_1_states_provinces.zip`。脚本校验 SHA-256 后仅保留与登记表匹配的八个州和领地。

## 数据更新与边界

- 2026-12-01 的 CRICOS 快照包括 1,543 个机构代码，其中 1,539 个对应本次保留的课程。数据来自澳大利亚教育部，许可 CC BY 2.5 Australia。原始字段经筛选和重组。ASCED 学科分类来自澳大利亚统计局，中文名称和核对提示为辅助说明。完整链接见 `src/sources.json`。
- 24,917 条登记按代码、校名、学科、学历和州检索。登记不保证现时招生、职业认证或录取。单独核对的 17 个硕士项目在 `catalog.json`。只按相应项目和年度引用费用。其他项目与签证个案请查校方、主管部门或合资格专业人士。
- `src/registry-data.js` 随源码附带，普通复现不需要原始 CSV。需要重做同版数据时，核对 `registry-meta.json` 的摘要，将 inst.csv、courses.csv、cloc.csv 放在同一目录，运行 `python import-registry.py 数据目录`。它调用 `scripts/pack-registry.mjs` 生成列式数据。更换快照时须重新核对版本、别名、过滤标准、摘要和独立参考结果。
- 单文件网页体积上限 1 MiB。网页内嵌一份名录，通过 `registry-table.js` 首次读取并缓存。应用与名录共用解压器，禁止自动联网。访问原文由用户点击链接触发。
- 默认不保存对话和清单。可从“会话记录”和“申请清单”分别导出、恢复 JSON。会话只备份问题和已选背景，导入前做格式与隐私检查，再重新生成回答。文件未加密，请勿共享。单文件上限 2 MiB、100 段会话、每段 200 轮、总计 500 轮，每条问题不超过 500 字符。清单只有 14 个有效步骤标识。

## 更新公开网页

GitHub Pages 发布 main 分支的 docs 目录。更新源码后运行 `npm run build`，将 `dist/小梦.html` 复制为 `docs/index.html` 并提交。请勿上传个人信息、对话备份或本机测试目录。
