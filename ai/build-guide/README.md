# FDE V3.0 手册的构建和复核

已生成的 [HTML](../FDE/fde-production-guide.html) 可直接双击。修改源码、图或 Markdown 后才需要构建。以下操作均在同时含有 `FDE` 和 `build-guide` 的父目录执行。请先备份自定义修改，打包脚本会替换同名的两个 V3 压缩包。

## 准备独立工具环境

本版使用 Python 3.12、Node.js 24、Playwright 1.62.1 和已安装的 Chrome。先激活独立 Python 环境。在本地副本安装工具，或使用提供相同版本依赖的构建机。

```sh
python -m pip install -r FDE/example-project/requirements-v3.txt
python -m pip install Pygments==2.21.1 PyYAML==6.0.5 lxml==6.2.1 pypdf==7.4.2 html5lib==1.1 Markdown==3.11.5
npm install --no-save --package-lock=false playwright@1.62.1
```

## 编辑入口

- `build.py` 生成页面。`cover.py`、`app.js`、`ui.css` 负责首屏和通用交互。`v2.js`、`v2.css` 和 `v3.css` 处理分版阅读与项目库。
- `v3.py` 组织第 17～33 章，引用 `FDE` 下的部署、接口、模型等文档。`diagrams3.py` 生成新增图，`desk-v3.png` 是使用虚构资料的工作台截图。替换截图前应检查个人信息、凭据和客户数据。
- 早期教学章由 `figs.py`、`field.py`、`practices.py` 等文件生成。`snapshot.json` 固定仓库快照，更新时应同时核对精读的提交与文件行号。
- `package.py` 中的 DOCS、V3、BUILD 以及 `lab.py` 的 INCLUDED 是允许打包的清单。增加文件后同步更改清单并审阅下载内容。严禁加入真实环境文件、备份、凭据和权重。

## 复核顺序

```sh
python -B build-guide/build.py
node build-guide/verify.cjs
python -B build-guide/audit.py
python -B build-guide/package.py
```

1. 构建读取两个项目的真实文件。任何源码改变都应重新生成 HTML 内嵌 ZIP。
2. 浏览器使用离线模式，输出 `results.json`、图像、下载样本和 `print-check.pdf`。可加 `--quick` 预览，完整审计需要去掉该参数重跑，以免误用过期样本。`node build-guide/view.cjs` 另存首页桌面和手机截图。
3. `audit.py` 核对源码、旧版离线演示与测试、示例、浏览器结果、打印页和已保存的 `console-test.json`。它不会启动真实业务服务。服务或界面修改后，在独立测试实例上按照 [项目说明](../FDE/example-project/README.md) 和第 30 章设置测试进程环境，先运行 `node build-guide/console-test.cjs` 生成新的工作台记录。此命令会在回环地址写入合成数据，使用真实模型可能计费。
4. `package.py` 校验下载内容，解压临时副本执行单元测试、配置初始化和 OpenAPI 检查，输出 `fde-production-guide-v3.zip` 与 `beichen-v3.zip`。若旁边有 V1、V2 归档，还会检查其固定摘要。
5. [质量报告](../FDE/quality-report.md) 记录本版运行条件。发布新版本时另行更新实测数据与未执行项目。单独复核 Compose 用 `python FDE/example-project/scripts/check_ops.py`。容器构建与外部接入仍需按 [部署指南](../FDE/deployment-guide.md) 在目标环境验收。
