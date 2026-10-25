# 例5-5：P切面角度与B3尺寸

P角度定义为主视图中P切面与水平线的夹角。原模型为atan(26/29)=41.8778695…°；默认仍使用这一精确角度。输入范围25–55°，可以直接输入30。旋转轴沿前后方向，穿过原斜边中点；水平/高度滑杆平移该旋转轴。黄色楔体的三角截面刚性旋转，有限外侧面延伸到母体之外，避免旋转时外包络引入额外切口。预览CSG与精确BRep读取同一份几何函数。

“显示尺寸”在主视图显示当前P角度或B3尺寸链。尺寸链位于实体轮廓下方，前、左视图同步增加相同下方留白，保持三视图比例和对齐。点/面高亮使用相同显示画幅。

B3计量以原母体X向[-22,22] mm为基准，1格=10 mm。刀具总长与母体内X向覆盖必须分开：

| 刀具总长 | 中心X | 母体内覆盖 | 距左端 | 距右端 |
| --- | --- | --- | --- | --- |
| 50 mm | 0 | 44 mm | 0 | 0 |
| 30 mm | 0 | 30 mm | 7 mm | 7 mm |
| 30 mm | +5 mm | 30 mm | 12 mm | 2 mm |
| 30 mm | -5 mm | 30 mm | 2 mm | 12 mm |

端距是沿母体X向基准到B3交集端点的距离，不是斜面上的边长。上述示范状态已通过真实BRep材料探针确认：槽内无材料、局部槽止端外有材料。AI上下文也接收这些尺寸事实和44 mm母体基准，避免误用50−30计算端距。

验收包括：默认切面兼容；12组角度/平移边界的切后体积与独立半平面积分一致；实际HLR斜边为30°；真实BRep止端材料探针；全部现有参数边界语义校核；显示/AI编辑/选面回归；实际网页截图。

录制选择器：

- P角度：`[data-cutter-id="cut-p"][data-cutter-axis="angleDeg"]`（数字输入）。
- 显示尺寸：`[data-boolean-action="toggle-dimensions"]`。
- B3长度：`[data-compound-parameter="slotLength"]`（在“参数与爆炸”内）。
- B3平移：`[data-cutter-id="cut-slot"][data-cutter-axis="x"]`（0.5格=5 mm）。
- 尺寸读数：`[data-dimension-readout]`，其中`data-measure`为`tool-length`、`coverage`、`left-margin`、`right-margin`或`angle`。
- 精确状态：`#compound-kernel-status`显示“精确 BRep / HLR”后截图。

截图位于qa/angle30-dimension-full.png、qa/angle30-dimension-front.png、qa/b3-dimensions-centered.png、qa/b3-dimensions-centered-front.png、qa/b3-dimensions-shifted.png、qa/b3-dimensions-shifted-front.png。
