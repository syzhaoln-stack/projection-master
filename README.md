# 现代机械制图 · 读图、打印与装配

## 在线使用 · v9.2

**[打开现代机械制图](https://syzhaoln-stack.github.io/projection-master/)**　[课堂导览](https://syzhaoln-stack.github.io/projection-master/course/index.html)　[选面与移刀视频](https://syzhaoln-stack.github.io/projection-master/course/index.html?film=projection)

| 想练什么 | 直接进入 |
|---|---|
| 让 AI 讲解眼前的面 | [例 5-1 · 肋板侧面与三视投影](https://syzhaoln-stack.github.io/projection-master/?mode=compound&model=textbook51&stage=3&face=1&ai=1) |
| 在三个方向找同一块肋板 | [例 5-1 · 整块构件投影](https://syzhaoln-stack.github.io/projection-master/?mode=compound&model=textbook51&stage=3&face=1&part=1) |
| 拖动黄色切刀，比较切前和切后 | [例 5-6 · 底板方槽](https://syzhaoln-stack.github.io/projection-master/?mode=compound&model=textbook56&stage=1&cut=1) |
| 选一章做练习 | [每章一例](https://syzhaoln-stack.github.io/projection-master/?mode=lab&lesson=point&chapter=3) |
| 逐件装配，观察丝杠传动 | [机用虎钳](https://syzhaoln-stack.github.io/projection-master/?mode=assembly&kit=vice) |
| 看飞机引擎如何运转 | [LEAP-1C 纵剖](https://syzhaoln-stack.github.io/projection-master/?mode=assembly&kit=leap1c) · [双转子](https://syzhaoln-stack.github.io/projection-master/?mode=assembly&kit=leap1c&overlay=rotors) · [气流](https://syzhaoln-stack.github.io/projection-master/?mode=assembly&kit=leap1c&overlay=flow) |
| 对照引擎部件和装配位置 | [六组分解](https://syzhaoln-stack.github.io/projection-master/?mode=assembly&kit=leap1c&view=explode) · [逐组装回](https://syzhaoln-stack.github.io/projection-master/?mode=assembly&kit=leap1c&view=explode&join=1) · [燃烧室三视图](https://syzhaoln-stack.github.io/projection-master/?mode=assembly&kit=leap1c&view=views&part=fire) |
| 选择打印机，查看支撑并导出模型 | [3D 打印工作台](https://syzhaoln-stack.github.io/projection-master/?mode=print&model=textbook13B) |

GitHub Pages 提供静态课堂版，支持模型操作、录制的切片案例和文件导出。要按新参数运行 PrusaSlicer 切片，请按下方说明在本机启动。原有桥梁和机械制图综合版保留在 [v8.7 教学网站](https://syzhaoln-stack.github.io/projection-master/v8.7/)。

## 在本机打开

机械版源码在 `feature/mechanical-print-lab`，网站由 `gh-pages` 发布。上个课堂版本为 `f16af60`。原工作区已在本地 `mechanical-before-print-20261222` 留档，对应提交 `bcbefc6`。

有构建的 Windows 电脑双击 `start-projection-master.bat`。若使用离线课堂包，从解压目录双击“01 课堂导览”。首次使用源码时，先安装 Node.js 22.13 或更新版本，在本目录运行下列命令。

```powershell
npm.cmd ci
npm.cmd run build
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\start-projection-master.ps1 -Guide
```

本机开发目录已通过联接复用依赖。已有依赖时可直接构建。启动器只监听 127.0.0.1，默认端口 5187。**保留启动窗口**，按回车会停止本次启动的服务。若已有相同构建，会复用服务。不同程序占用端口时可加 `-Port 5200`。`-CheckOnly` 检查构建及端口。

| 建议从这里开始 | 入口 | 用途 |
|---|---|---|
| [课堂导览](http://127.0.0.1:5187/course/index.html) | `-Guide` | 13 段操作实录，逐段暂停、局部放大、迁移题、进入实验 |
| [选面与移刀演示](http://127.0.0.1:5187/course/index.html?film=projection) | `-ProjectionGuide` | 从一个圆环、整段筒身到移刀试切，分段讲解，每段可动手验证 |
| [看肋板和侧面](http://127.0.0.1:5187/?mode=compound&model=textbook51&stage=3&face=1&part=1) | `-Faces` | 比较单面和整块构件在主、俯、左三图中的范围 |
| [在图上移刀](http://127.0.0.1:5187/?mode=compound&model=textbook56&stage=1&cut=1) | `-Cut` | 拖动黄色手柄或图中黄区，点数字可直接输入毫米数。先看切后，再决定是否切除 |
| [通槽开口练习](http://127.0.0.1:5187/?mode=lab&lesson=point&chapter=5) | `-Chapter 5` | 先判断开口，再打开同题三视图选面核对 |
| [点的投影](http://127.0.0.1:5187/?mode=lab&lesson=point) | `-Point` | 改一个坐标，跟踪三个投影。手动展开投影面 |
| [每章一例](http://127.0.0.1:5187/?mode=lab&lesson=point&chapter=3) | `-Chapter 3` | 第 1 至 13 章，每章 A、B 两题。演示后要独立操作才记完成 |
| [例 5-1](http://127.0.0.1:5187/?mode=compound&model=textbook51&stage=1) | `-Reading` | 逐步构形、点棱联动、三等关系 |
| [跟着做例 5-1](http://127.0.0.1:5187/?mode=compound&model=textbook51&stage=1&view=free) | `-Construct` | 底板、立板、圆筒与肋板、逐孔切除。每次只跟一个蓝色动作 |
| [三视图对齐](http://127.0.0.1:5187/?mode=compound&model=textbook51&stage=4&view=free&guides=1) | `-Align` | 查看同一零件三个方向的轮廓，追踪 45° 转线。点图名放大或返回 |
| [补左视图的点](http://127.0.0.1:5187/?mode=compound&model=textbook51&stage=4&task=side) | `-Plot` | 看两图补第三图。支持鼠标、触屏、方向键和回车 |
| [第 13 章耳板支座](http://127.0.0.1:5187/?mode=explore&model=textbook13C) | `-Bracket` | 固定底面对照三套原件、孔边放大、理论质量、转入打印 |
| [打印工作台](http://127.0.0.1:5187/) | 默认 | 选机、调参、支撑与切片、导出试制包 |
| [合页项目课](http://127.0.0.1:5187/?lesson=hinge&stage=1) | `-Lesson` | 八步，从选孔径到验证转动 |
| [机用虎钳](http://127.0.0.1:5187/?mode=assembly&kit=vice) | `-Vise` | 以底座为基准，逐件装入其余 14 件 |
| [剖开看传动](http://127.0.0.1:5187/?mode=assembly&kit=vice&cut=1) | `-Section` | 拖动方头，核对钳口开度 |
| [空间练习](http://127.0.0.1:5187/?mode=quiz) | `-Practice` | 先判断，再显示证据，最后重练错题 |

选面与移刀可打印[练习纸](http://127.0.0.1:5187/course/projection-sheet.html)与[教师核对页](http://127.0.0.1:5187/course/projection-sheet.html?teacher=1)。第 5 章教学流程和几何边界见[课堂说明](docs/print-assembly-lab.md#用十分钟看面移刀和验图)。

在[底板方槽](http://127.0.0.1:5187/?mode=compound&model=textbook56&stage=1&cut=1)把中心高度改成 5.25 mm，依次点“看切后” → “3D 打印” → “对比三视图”。切换前后图纸时，留意同一块黄色材料怎样在主视图变成青色的线。打印页同时给出同一摆放的悬垂投影和接触面积。可回到组合体继续调刀。

原导览的[学生任务单](http://127.0.0.1:5187/course/worksheet.html) 和 [教师核对页](http://127.0.0.1:5187/course/worksheet.html?teacher=1) 可按 A4 打印。导览的段号与教材章号分别编排。更多链接、依据、数据限制和复核命令见 [课堂与技术说明](docs/print-assembly-lab.md)。

## 运行条件

- 静态课堂模式可用 Windows PowerShell 5.1，参数 `-Classroom`。读图、装配、录制案例、模型处理与导出可离线使用。浏览器需支持 WebGL 2，推荐近期 Chrome 或 Edge。
- 默认优先使用 Python 3.9+ 标准库服务。安装过 PrusaSlicer 的电脑可用本机通用切片。也可用 `PRUSASLICER_BIN` 指向绝对路径。Python 和切片器都没有随网页打包。
- 在线版使用网站的共享 AI 服务。打开“AI 助教”后，展开“查看本次上下文”核对当前步骤、选中对象和参数。点发送才会把问题、近期对话、本步资料和勾选的视图交给 DeepSeek。可以取消附图。请勿上传敏感图纸。
- 读图、找 P 点、移动切刀、章节练习、模型柜、3D 打印、装配和合页项目课均可原地提问。导览暂停在当前片段，两份任务单可以按题提问。未完成的练习使用提示模式。AI 的讲解需结合图样核对。
- 共享密钥只在 Cloudflare Worker 的加密变量里配置。构建网页时只设置主入口 `VITE_AI_PROXY_URL` 和备用入口 `VITE_AI_BACKUP_URL` 的公开地址。两个入口共用同一个后台和额度，自动切换只用于检查连接。本机版未配置主入口时默认关闭共享服务。打印页可从助教中复制参数、保存复核图。
- 发送失败时，问题和当前步骤会保留。点“重新发送”再次提问，或点“仅发文字”去掉截图和所有附件。连接中断时可以先查看本步提示。
- 维护者可参照[共享 AI 部署与故障排查](AI_SHARED_DEPLOYMENT.md)，用 `tools/verify-tutor.py`、`tools/verify-tutor-recovery.py` 核对上下文、断网与重试流程。两个脚本会拦截问答请求，不消耗模型额度。
- 打印参数用于课堂与试制。用真实设备、耗材和板材配置重新切片。虎钳用于演示装配与运动。网站不会把任务送往打印机。

## 保留原先的实验

[例 5-5 自由实验](http://127.0.0.1:5187/?mode=compound&model=textbook55&stage=5&view=free) 中仍可演示 B3 刀具从 50 mm 到 30 mm，再撤回 50 mm。先打开演示工作流并载入起点，再预览、应用并核对、撤销并复核。三幅投影跟随当前布尔实体。例 5-5 的网页教学换算为 1 格 10 mm，其他模型请分别查看尺寸依据。

[机械模型柜](http://127.0.0.1:5187/?mode=explore&gallery=mechanical)、[原虎钳实验](http://127.0.0.1:5187/?mode=vice) 和固定教材案例仍可使用。桥梁版本另存于 `feature/bridge-engineering-spatial-lab` 与 `preserve/bridge-v8.7-20261025`，分出点为 `cd3f5aa`。仓库中的桥梁历史材料只供回溯与来源验证。
