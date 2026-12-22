# 现代机械制图课堂与技术说明

## 一节 40 分钟的课

| 时间 | 学生做什么 | 教师看什么 |
|---|---|---|
| 0 至 5 分钟 | 在 [点的投影](http://127.0.0.1:5187/?mode=lab&lesson=point) 只改 Z，预测走向。保持正面不动，展开水平面和侧面 | 能说出 a、a′、a″ 分别在哪个面，并指出哪个点没有移动 |
| 5 至 12 分钟 | 进 [第 3 章](http://127.0.0.1:5187/?mode=lab&lesson=point&chapter=3)，在右上网格补点。换一组坐标独立再做 | 如果左右偏，追问宽度应从哪里取。如果上下偏，先对主视图 |
| 12 至 20 分钟 | 从 [例 5-1](http://127.0.0.1:5187/?mode=compound&model=textbook51&stage=1) 底板逐步加形。最后 [补左视图中的 P](http://127.0.0.1:5187/?mode=compound&model=textbook51&stage=4&task=side) | 橙色标记是否落在同一空间棱。让学生指一条可见和一条不可见的投影 |
| 20 至 26 分钟 | [对照耳板支座](http://127.0.0.1:5187/?mode=explore&model=textbook13C)，估算 C 孔顶和孔底两处余厚，再等比缩放到 75% | 能指出底面、板面、孔中心三个基准，区分直径与半径 |
| 26 至 32 分钟 | 同一支座比较 [普通支撑](http://127.0.0.1:5187/?mode=print&case=baseline) 和 [树状支撑](http://127.0.0.1:5187/?mode=print&case=grid-tree)。再看 [合页轴套的预录路径](http://127.0.0.1:5187/?mode=print&case=hinge-tree) | 找到支撑落脚点、接口与清理方向。判断少用料和少用时是否同时成立 |
| 32 至 40 分钟 | 选择 [孔轴间隙](http://127.0.0.1:5187/?mode=print&model=fit6)，再 [装合页](http://127.0.0.1:5187/?mode=assembly&kit=hinge)。用 [虎钳剖视](http://127.0.0.1:5187/?mode=assembly&kit=vice&cut=1) 验证半圈、整圈的开度 | 能解释孔径为什么要加两次单边间隙。能说出丝杠每转一圈时的线位移 |

课前可先看 [分段导览](http://127.0.0.1:5187/course/index.html)。课中只打开当前需要的一段。最后给学生发 [任务单](http://127.0.0.1:5187/course/worksheet.html)，教师可另开 [核对页](http://127.0.0.1:5187/course/worksheet.html?teacher=1)。合页能用 [八步项目课](http://127.0.0.1:5187/?lesson=hinge&stage=1) 单独上一节。换成 [定滑轮](http://127.0.0.1:5187/?mode=assembly&kit=pulley) 时，先问轮槽怎样对准两侧耳板，最后检查轮子能否转动。

## 读图和反馈怎样设计

先让学生读懂 V、H、W、视向和图线，再用一次只改一项的案例引出三等关系。这与 Mayer 等关于[分段和预训练](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-for-managing-essential-processing-in-multimedia-learning/A9E77D0172F905AC957689D1771E2888)的研究一致。

- 初学者在同一屏看实体和三图。正面在上左、水平面在下左、左视图在上右。三图同尺度，点图名将实体转到相应方向。共用长度、共用高度和经 45° 转折传宽度都可单独看。只想看图线时可关辅助、虚线或标记。
- 橙色只作定位。图中 P 为取样点，空心表示从这个方向看被遮挡。可切换同一投影位置的多条候选棱。标记与图形邻近，孔顶、孔底的计算贴近对应位置，借鉴 Fiorella 与 Mayer 的[信号、连贯和空间邻近原则](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-for-reducing-extraneous-processing-in-multimedia-learning/F29A19FCD34C542806F736E0661C05F5)。
- 从示范过渡到补点和错因提示。第一次错误给调整方向，再次错误可看示范，关闭后可自己重试。章练习 B 题换条件。空间练习保留错题重练。已熟悉几何的使用者可直接进入“自由实验”。这些是参照 [Sweller、van Merriënboer、Paas 的认知负荷研究](https://link.springer.com/article/10.1007/s10648-019-09465-5)作出的设计选择。
- 导览 13 段按工作过程排列，章节 13 章按教材排列。导览默认段末暂停，每段有一个迁移问题和一个动手入口。手机在视频下方单独排要点字幕。需要听时再播放，文字讲解可展开。章节内的单题“看演示”与导览视频分开。
- 读图题以原版 8 个教材模型、3 套第 13 章原件和例 5-1、5-5、5-6 的 14 个构形阶段为依据。更改参数后按真实结果追踪棱线，停用原参数题。任意外部模型可用自由实验。
- 这些改动已经过几何和浏览器验证。学习效果仍需通过实际教学评估。可让两组学生交换使用 A、B 题，记录第一次作对、借助一次提示作对、看演示后重做和隔周同构题的表现。避免以播放次数或界面上的通过标记推断学习增益。

## 教材对应

第 1 至 12 章主题据工作区《现代机械制图》教材，点投影参照图 3-10 至图 3-13。第 13 章据 2026 年 11 月修订稿和随附三份实体。网页中的 A、B 题是配套练习。实际模型方案 A、B、C 与练习变式 A、B 分别命名。用于辨错的 AI 建议有课堂模拟标记。

| 章 | 操作 | 重点 |
|---|---|---|
| 1 | 选择轮廓线或中心线 | 可见、不可见与对称位置 |
| 2 | 调整叠加的特征 | 先有基体，再看成形顺序 |
| 3 | 从两投影补第三点 | 分辨高和宽 |
| 4 | 找斜截圆柱最高点 | 先读高度，再对回俯视位置 |
| 5 | 按槽口补第三视图 | 核对开口、槽宽和虚实 |
| 6 | 选择要画剖面线的区域 | 区分材料与空腔 |
| 7 | 在分布圆上排孔 | 分清分布直径与孔径 |
| 8 | 量圆头键槽 | 区分总长和圆心距 |
| 9 | 给销轴留间隙 | 区分单边量与直径差 |
| 10 | 校准轴套、插销 | 先配合再装入 |
| 11 | 按轴向确定空间点 | 识别正等轴测轴向 |
| 12 | 从起点确定终点 | 区分绝对位置和相对位移 |
| 13 | 检验改图建议，再开三种 STEP | 从基准推算孔高、总长与余厚 |

第 13 章的外弧、孔径和长度关系直接来自三份 STEP。原件的孔心距左侧均为 43 mm，孔径 16 mm。三视图按实测轮廓、切点和圆弧关系绘制，隐去相切处多余的轮廓线。构建时用 OCCT 检查几何、实体、体积和 11 个定位点，用原件指纹防止资料替换后仍沿用旧答案。

| 方案 | 板厚 | 孔中心离底面 | 外弧 | 总长 × 宽 × 高 | 孔顶余厚 / 孔底距板面 | 体积 mm³ |
|---|---:|---:|---:|---|---|---:|
| A | 6 | 19 | R13 | 56 × 22 × 32 | 5 / 5 | 18039.81 |
| B | 10 | 23 | R13 | 56 × 22 × 36 | 5 / 5 | 22936.91 |
| C | 10 | 19 | R9 | 52 × 22 × 28 | 1 / 1 | 14857.11 |

长度单位为 mm。实心件理论质量使用体积 ÷ 1000 × 假设密度。钢、铝的课堂假设分别为 7.85 和 2.70 g/cm³。FDM 耗材会受路径、外壁、支撑和填充影响，应以切片结果及实测另行核对。

## 打印实验的事实边界

网页提供的是设备参数、几何提示和切片核对流程。8 种机型分别为拓竹 A1、A1 mini、P1S、P2S，创想三维 Ender-3 V3 KE、K1C，Prusa MK4S、CORE One+。规格与限制对话框链接到各厂商页面。[机型和材料数据](../print/profiles.js) 将设备上限与教学预设分开。机型中列的是本版已覆盖的喷嘴选项，不代表厂商所有改装组合。

1. 选定实际打印机、喷嘴与打印板，核对材质、干燥要求、外廓和板边留量。PLA Basic、PETG HF、TPU 95A HF、ABS 的区间按[拓竹线材指南](https://cdn1.bambulab.com/filament/filament-guide/250123/filament-guide-en.pdf)作教学参照。不同品牌耗材需再看包装及对应配置。
2. 0.4 mm 喷嘴提供 0.12、0.20、0.28 mm 三个起点。保持姿态、喷嘴、材料相同，再看 [0.12 mm](http://127.0.0.1:5187/?mode=print&case=layer12) 与 [0.28 mm](http://127.0.0.1:5187/?mode=print&case=layer28) 的实际记录。层高还要受机器和喷嘴范围限制。[层高说明](https://help.prusa3d.com/article/layers-and-perimeters_1748)
3. 在六个方向中比较接触和悬垂，向下看悬空处。彩色面和投影面积只用于定位，桥接、支撑分叉、热变形和可拆性仍需切片核验。网页添加或排除的笔刷标记留在方案里。最终支撑请在 [Bambu Studio](https://wiki.bambulab.com/en/software/bambu-studio/support-painting)、[Creality Print](https://wiki.creality.com/zh/software/creality-print/parameter-support) 或 [PrusaSlicer](https://help.prusa3d.com/article/paint-on-supports_168584) 处理。[支撑角度与接触说明](https://help.prusa3d.com/article/support-material_1698)
4. 预录记录来自 PrusaSlicer 2.9.8 通用教学配置，可断网回放。普通支撑下的例 5-1 支座为 14.13 g 和 1 时 8 分 49 秒，树状支撑为 12.21 g 和 1 时 9 分 18 秒，少 1.92 g、多 29 秒。合页从普通支撑 33.50 g 变为树状 32.33 g。这些只适用于各自的同一组条件。关掉支撑的切片可用于辨认风险。几何层数、实际出现挤出的 Z 高度数量可能不同。
5. 外部切片可读回网页作路径播放。只解析支持的文本指令子集。二进制、自定义宏、加密文件、多盘和专用厂商工程可能无法读入。不会发送任何设备指令。使用打印机前仍须落实实验室的通风、防护和监督要求。[NIOSH 说明](https://www.cdc.gov/niosh/bulletin/2024/safe-3d-printing.html)

### 原件与打印副本

- 模型导入支持普通 STEP、STL、OBJ、GLB、内嵌数据的 glTF 和基础单模型文档 3MF，输入上限 32 MB。OBJ、STL 等需核对单位。设备兼容性需要用户持有的机器和切片软件最后核对。
- 例 5-1 的肋板与圆筒相切处只在打印副本向内延伸 0.20 mm，解决相切导致的连接问题。教材原件保留。对各零件请查看“尺寸依据”或“打印副本”。任意改参件或导入件不附错配的 STEP。
- 下载包以 `part.3mf` 保存毫米几何和子件，另附 `part-mm.stl`、`方案.json`、工艺单和适用的 STEP。装配体 STEP 以设计坐标保留装配位置，与排好盘的打印模型分别提供。不把设备控制指令放进试制包。
- [Ø6 试片](http://127.0.0.1:5187/?mode=print&model=fit6) 对应合页，[Ø8 试片](http://127.0.0.1:5187/?mode=print&model=fit8) 对应滑轮。四档单边径向间隙为 0.20、0.30、0.35、0.40 mm，孔径为轴径加两倍间隙。试片测量栏初始留空，可记录直径、插入手感和偏差，导出 CSV。整套模型按所选间隙调用预生成的对应实体。合页两侧的轴向余量仍各为 0.45 mm。
- 合页共 3 件，滑轮共 4 件。试配件和运动均可检验几何关系。已采样检查运动中的网格接触，无法证明承载能力、实际可装性或制造公差。
- 原有虎钳 GLB 共 15 件。拆装模式沿演示路径装入和取出，可暂停、撤回、拖动进度、逐件观察。剖视保留丝杠，剖切钳体和螺母等。方头每圈 4 mm，开度范围 0 至 55 mm。螺纹、导轨、孔附近存在接触或网格交叠，未通过实物干涉与强度认证。

### AI 复核

“GPT-6.3extra”在此按 [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) 和 `xhigh` 推理强度配置。打印复核默认本地生成问题和图像。教师可选择是否使用外部服务。在 Python 本机服务启动前显式设置 `PRINT_LAB_AI=1` 和 `OPENAI_API_KEY` 才会显示在线复核能力。发送操作把用户确认的问题与 JPEG 复核图交给 Responses API，设置 `store: false`。请先确认有权外发图中包含的数据。原有读图问答保留自身连接设置。验证使用模拟返回，没有用真实凭据或外发学生的作业。

## 复核和构建

源码依赖由 `package-lock.json` 固定。首次构建会按几何、图样和教材参数生成 `.cache/print-public`。投影引擎包含大型 CAD WebAssembly 文件，构建可能提示包体积较大。以下为开发检查，离线课堂使用者无需执行。

```powershell
npm.cmd run build
npm.cmd test
python -B -X utf8 tests/test_print_server.py
node tools/check-assembly.mjs
node tools/print-fixtures.mjs
python -B -X utf8 tools/check-print-exchange.py
python -B -X utf8 tools/package-classroom.py
```

浏览器检查使用 Python Playwright 与 Chrome。先在另一个窗口打开当前构建。交换文件复核另用 OCP，设置 `PRUSASLICER_BIN` 或使用 `--slicer` 可追加切片软件读回。已安装且可用本机切片时为打印检查加 `--slice`。启动脚本的 `-Classroom` 参数可验证不使用 Python 服务的场景。

```powershell
python -B -X utf8 tools/verify-reading.py --port 5187
python -B -X utf8 tools/verify-print-lab.py --port 5187 --slice
python -B -X utf8 tools/check-local-slicing.py --port 5187
```

设备和线材配置集中在 [profiles.js](../print/profiles.js)，八组录像路径及工艺数据对应 [案例清单](../print/cases.json)。新增或更改教学组时需要重新切片并运行检查。离线包默认写入 `.cache`，不打包临时目录、密钥、Python 或切片器。部署到其他服务前请另行核对课程素材使用权限。
