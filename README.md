# 小梦 · 澳洲留学咨询智能体

## 快速演示

交付包根目录的“小梦-澳洲留学咨询智能体.html”包含程序、知识库、3D 角色和所需的运行库。解压后在 Chrome 中打开即可，不需要安装下列开发工具。访问原文链接时需要联网。学生证件、真实姓名和联系方式不应输入咨询框。对话只保存在当前页面内存，请在离开前自行导出所需内容。

## 如何复现

以下命令均在本目录运行。开发时使用 Node.js 24.18.0 和 npm，首次安装依赖需要网络。没有 API 密钥或在线模型依赖。

1. 运行 `npm ci` 安装锁定版本。
2. 运行 `npm run build` 生成 `dist/小梦.html`，这是交付网页的构建文件。
3. 运行 `npm test` 检查单元测试和易混淆的问法。
4. 运行 `node tests/verify.mjs` 复测 30 个问题的文字与来源标识，另查 17 个项目的定位，详见 `work/results.json`。
5. 如需验证本机 LangGraph 平台，运行 `node tests/platform.mjs`。测试仅临时监听本机 127.0.0.1 的 42391 端口，读取注册信息，调用三次后停止。结果记录在 `work/platform.json`。
6. 如需重新生成浏览器截图，先确保设备装有 Chrome。在工程中运行 `npm install --no-save --package-lock=false playwright`，或将环境变量 PW_PATH 指向已有的 Playwright 模块。运行 `node tests/browser.mjs`。默认读取构建结果，截图保存在 `work/evidence`。

## 工作流与内容

- `langgraph.json` 注册图 xiaomeng，入口是 `src/agent.js` 中的 graph。调用输入包含 q 和 ctx，第一次传入空背景对象，追问时传回上一次 result.ctx。
- `src/persona.json` 配置角色、开场白、引导问题和边界。运行时由规则、检索和计算完成咨询。它不会自动代交申请或把信息发给第三方。
- `src/catalog.json` 存放分项目记录。更新时逐项核对年份、专业名称、学制、适用人群和国际生学费。课程条目中的 refs 在 `src/sources.json` 中对应原文网址。
- `src/guides.json` 是问法和有出处的指南。`src/retriever.js` 完成字符级 TF-IDF 检索，`src/knowledge.js` 核对校名和项目，`src/advice.js` 整理回答，`src/budget.js` 计算开支。
- `src/koala.js` 使用 Three.js 绘制考拉，`src/koala.png` 用于设备不支持 WebGL 的情况。交付网页在 licenses 模板中保留依赖许可信息。

## 如何解读结果

用例表在 `tests/cases.json`。检查通过只表示回答包含指定内容、能对应预期来源，并不保证未来政策、所有专业和临时价格均适用。课程未覆盖、材料不足、法律或签证个案需要人工确认。更新资料后请同时复核说明、问答与引用，再重新构建。

课程材料另附失败样例和修订记录，实际答辩时建议先演示昆大 5581 与 5522 的区别，再展示费用计算和转介。
