# 手册构建与验证

本目录保存 FDE 手册的源文件和测试脚本。阅读手册可直接打开 [HTML 文件](../FDE/fde-production-guide.html)，需要示例项目和交付模板时可下载[完整资料包](../fde-production-guide.zip)。

## 构建与打包

使用 Python 3.12 和 UTF-8 终端。从仓库根目录先执行 `cd ai`，下文所有命令都在 `ai/` 下运行。

构建前请在 `build-guide/` 下编辑对应的 Python、CSS 或 JavaScript 源文件，示例项目位于 `FDE/example-project/`。构建会覆盖 `FDE/fde-production-guide.html` 和 `FDE/templates.md`，打包会重写 `fde-production-guide.zip`。

```sh
python -m pip install --target build-guide/vendor Pygments==2.21.1 PyYAML==6.0.5 lxml pypdf
python -B build-guide/build.py
python -B build-guide/package.py
```

若项目文件数量有变化，请同步修改 `package.py` 的清单断言和 `verify.cjs` 的文件计数。打包前请根据实测结果更新[质量检查记录](../FDE/quality-report.md)。

## 本地复测

复测需要 Node.js、Playwright 和本机 Chrome。确保 Node.js 能加载 `playwright`。`console-test.cjs` 默认按 Node.js 的安装位置查找 `python.exe`。若目录结构不同，请将脚本中的 `py` 设为本机 Python 3.12 的可执行文件路径。构建工具和测试依赖未随交付 ZIP 分发。

```sh
python -m pip install --target build-guide/api-deps -r FDE/example-project/requirements-extra.txt
node build-guide/console-test.cjs
node build-guide/verify.cjs
python -B build-guide/audit.py
```

`verify.cjs` 在 `build-guide/` 生成临时截图、下载副本与打印样本。`audit.py` 读取这些文件并核对内容。`results.json` 和 `console-test.json` 保留本次检查摘要。完整项目的 CLI、MCP 及依赖测试另见[项目使用说明](../FDE/example-project/README.md)。
