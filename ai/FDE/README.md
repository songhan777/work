# FDE 生产环境实战指南 · V3.1

先打开 [离线 HTML 手册](fde-production-guide.html)。正文、图、检索、源码和下载在本机可用。GitHub 及官方资料链接需要网络。运行应用需要单独启动服务。

## 试用新版

1. 点击首屏的 **交互实验**，以财务部身份运行一次差旅查询，再切换到销售部，检查引用为何消失。其余实验可在窗口左侧或手机下拉菜单切换。
2. 跳到 [第 17 章](fde-production-guide.html#ch17)，在图右上角选 **演示**。点击节点、调整速度或用方向键切换步骤。图下方可跳转源码和对应章节。
3. 按 Ctrl / ⌘ + K，输入 `>项目源码`，查看项目目录、搜索和版本对比。输入一般文字则搜索正文与代码。按 B 收藏当前位置，按 F 进入专注模式，按左右方括号切换章节。
4. 顶栏的 T 图标可调整字号、行距、栏宽及页面动效。进度和书签按浏览器与页面地址保存在本机，禁用本地存储或移动文件后可能无法继续使用原记录。

V3.1 是手册版本。V3 部署工程和 V2 教学工程都保留原版本，页面实验使用合成数据，命令演示不会运行终端指令。查看 [设计规范](design-system.md)、[交互与动画](animation-guide.md)、[页面性能](performance-report.md)、[新版测试](quality-report.md) 和 [原应用测试](quality-v3.md)。

| 预览 | 原版 | 新版 |
| --- | --- | --- |
| 桌面 | [V3.0](previews/v30-desktop.png) | [V3.1](previews/v31-desktop.png) · [夜间](previews/v31-night.png) |
| 手机 | [V3.0](previews/v30-mobile.png) | [V3.1](previews/v31-mobile.png) |
| 交互 | [第 17 章](previews/v31-chapter.png) | [架构演示](previews/v31-diagram.png) · [检索实验](previews/v31-rag.png) · [源码阅读器](previews/v31-code.png) |

## 工程资料

| 要完成的事 | 从哪里开始 | 完成标志 |
| --- | --- | --- |
| 读懂交付流程 | [15 阶段流程](fde-production-guide.html#ch2) 与 [18 份模板](templates.md) | 写出范围、验收样本、停止条件和交接人 |
| 部署北辰制造 | [项目说明](example-project/README.md)、[部署与恢复](deployment-guide.md)、[配置字典](configuration-guide.md) | 登录工作台，发布资料，拿到当前版本的授权引文 |
| 接入模型 | [模型与评测](model-guide.md)、[接口契约](api-reference.md)、[工作台](frontend-guide.md) | 真实连接探针通过，检查用量、引用和拒答 |
| 复核设计 | [技术架构](architecture.md)、[性能与容量](performance.md)、[安全检查](security-checklist.md) | 复测跨租户隔离、撤版失效和工单去重 |
| 从旧版迁移 | [V2 升级手册](upgrade-v2-to-v3.md)、[旧版项目](legacy-v2/README.md) | 核对用户映射、重建索引、单据数量和回退点 |
| 组织试点 | [北辰试点](fde-production-guide.html#ch31)、[五个行业案例](industry-v3.md)、[上线清单](production-checklist.md) | 在现场跑完验收后再决定是否扩大范围 |
| 处理异常 | [排障步骤](troubleshooting.md)、[质量报告](quality-report.md)、[差距分析](gap-analysis.md) | 区分本机可复现项与目标环境仍需验证的部分 |

## 启动一个隔离的开发实例

进入 `example-project`。准备 Python 3.12、Docker Linux 容器和 Compose 插件。首次构建需要下载镜像和依赖。

```sh
python scripts/manage.py init
python scripts/manage.py start
python scripts/manage.py smoke-test
```

访问 [本机工作台](http://127.0.0.1:8080/)。租户 `beichen`，管理员 `admin`，随机密码保存在本机 `.env` 的 `ADMIN_PASSWORD`。请勿分享该文件。默认开发模式返回原文摘录。`start` 自动校验配置、执行 `docker compose up -d --build` 并等待健康检查。

生产环境在独立目录运行 `python scripts/manage.py init --mode production`，配置真实对话与向量服务后再启动。生产模式不允许只用摘录。服务经受控网关和 TLS 对外开放。配置和代码面向单机部署，本次实测为 Windows 原生临时服务，目标 Linux 容器环境仍需执行首次部署与验收。

## 版本和资料

- 第 1～16 章保留 V2 教学路线。第 5 章的 SQLite 工程单独保存在 `legacy-v2`。
- 第 17～33 章覆盖 V3。第 18 章可直接下载与 `example-project` 一致的部署包。第 34 个入口是 [参考资料](fde-production-guide.html#ch34)。
- [GitHub 调研](github-research.md)、[项目对照表](project-comparison.md)、[固定提交快照](github-projects.json)、[学习路线](learning-roadmap.md) 和 [变更记录](CHANGELOG.md) 可独立阅读。
- 完整压缩包包含 [手册构建与复测脚本](../build-guide/README.md)。单独部署包仅包含应用和配套脚本。两者都不含已生成的密码、权重、数据库或客户资料。
