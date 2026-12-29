# FDE V3.1 手册的构建和复核

已生成的 [HTML](../FDE/fde-production-guide.html) 可直接双击。修改源码、图或 Markdown 后才需要构建。以下操作均在同时含有 `FDE` 和 `build-guide` 的父目录执行。请先备份自定义修改，打包脚本会替换同名的 V3.1 压缩包，保留既有的 V3.0 归档。

## 准备独立工具环境

本版使用 Python 3.12、Node.js 24、Playwright 1.62.1 和已安装的 Chrome。先激活独立 Python 环境。在本地副本安装工具，或使用提供相同版本依赖的构建机。

```sh
python -m pip install -r FDE/example-project/requirements-v3.txt
python -m pip install Pygments==2.21.1 PyYAML==6.0.5 lxml==6.2.1 pypdf==7.4.2 html5lib==1.1 Markdown==3.11.5
npm install --no-save --package-lock=false playwright@1.62.1
```

## 编辑入口

- `build.py` 生成页面。`edition31.py` 和 `src` 目录负责新版首屏、导航、交互和动效。`cover.py` 保留原图。`app.js`、`ui.css`、`v2.js`、`v2.css` 和 `v3.css` 负责原内容与通用交互。
- [视觉规范](../FDE/design-system.md) 和 [动效说明](../FDE/animation-guide.md) 提供源文件索引。动画资源已保存在 [vendor](vendor/NOTICE.md)，构建时检查文件校验和。JavaScript 以原始字节保存，版本更新时一并更新说明与摘要。
- `v3.py` 组织第 17～33 章，引用 `FDE` 下的部署、接口、模型等文档。`diagrams3.py` 生成新增图，`desk-v3.png` 是使用虚构资料的工作台截图。替换截图前应检查个人信息、凭据和客户数据。
- 早期教学章由 `figs.py`、`field.py`、`practices.py` 等文件生成。`snapshot.json` 固定仓库快照，更新时应同时核对精读的提交与文件行号。
- `package.py` 中的 DOCS、V3、BUILD 以及 `lab.py` 的 INCLUDED 是允许打包的清单。增加文件后同步更改清单并审阅下载内容。严禁加入真实环境文件、备份、凭据和权重。

## 复核顺序

```sh
python -B build-guide/build.py
python -B build-guide/tests/preserve.py
node build-guide/verify.cjs
node build-guide/tests/reading.cjs
node build-guide/tests/routes.cjs
node build-guide/tests/layouts.cjs
node build-guide/tests/experiments.cjs
node build-guide/tests/editor.cjs
node build-guide/tests/source.cjs
node build-guide/tests/bench.cjs
node build-guide/tests/capture.cjs
python -B build-guide/audit.py
python -B build-guide/package.py
```

1. 构建读取两个项目的真实文件。任何源码改变都应重新生成 HTML 内嵌 ZIP。
2. 浏览器使用离线模式，输出 `results.json`、图像、下载样本和 `print-check.pdf`。可加 `--quick` 预览，完整审计需要去掉该参数重跑，以免误用过期样本。`node build-guide/view.cjs` 另存首页桌面和手机截图。
3. `audit.py` 核对源码、旧版离线演示与测试、示例、浏览器结果、打印页和已保存的 `console-test.json`。它不会启动真实业务服务。服务或界面修改后，在独立测试实例上按照 [项目说明](../FDE/example-project/README.md) 和第 30 章设置测试进程环境，先运行 `node build-guide/console-test.cjs` 生成新的工作台记录。此命令会在回环地址写入合成数据，使用真实模型可能计费。
4. `package.py` 校验下载内容，解压临时副本执行单元测试、配置初始化和 OpenAPI 检查，输出 `fde-production-guide-v3.1.zip`。独立项目 `beichen-v3.zip` 如存在则核对原文件，缺失时从 HTML 还原。若旁边有 V1、V2、V3.0 归档，还会检查其固定摘要。
5. [质量报告](../FDE/quality-report.md) 记录本版运行条件。发布新版本时另行更新实测数据与未执行项目。单独复核 Compose 用 `python FDE/example-project/scripts/check_ops.py`。容器构建与外部接入仍需按 [部署指南](../FDE/deployment-guide.md) 在目标环境验收。

## 版本比对与复测

`tests/preserve.py` 使用 `v30-reference.json` 核对 34 个章节区块、原插图和下载内容。若工作区存在旧版 ZIP，则同时验证原始摘要与 78 份工程文件。该保护适用于只升级阅读体验的 V3.1。以后主动改变技术正文或工程时，先审核差异并按实际版本更新基线和打包策略。

`tests/capture.cjs` 默认只重拍新版。可在命令末尾追加从 V3.0 归档提取的旧 HTML 路径，更新对比截图。`tests/bench.cjs` 的浏览器时序与机器负载有关。每次复跑都会覆盖测量记录，发布前核对 [性能说明](../FDE/performance-report.md)。从完整包直接构建和对比不需要旧 ZIP。
