# 虎钳拆装实验：纯机械版本

平台通过同源 iframe 打开此目录的独立网页。2026-10-25 起，本分支在 `vice-src/` 保存可维护源码；原桥梁分支及原虎钳项目均未修改。

模型来源为 `02虎钳_解析工作/web_demo`，原项目版本 `8b120c3c8e7675b206c8fa5e3778cb9e7099f709`。`虎钳_assembled.glb` 保持原样，SHA-256 为 `3C587B9C62ED43574A29CCB26BD2A99179315B0413B99F5B316996641B158E9B`。

## 本分支的行为修正

- 正常夹紧保留原模型的固定丝杠、平移螺母构型，按钮增加连续转动动画，4 mm/圈。
- 顶部右旋螺钉从头部侧逆时针旋出。丝杠从后端先旋出58 mm，再直线退出。
- 活动侧M8及两块护口板先退出连接，再上提，避开对侧钳口和方块螺母；装回严格逆序、逆向。
- 自由取出的零件保持可见并自动聚焦；增加“放回所选”“撤销移动”和整机复位。部分拖出也能直接放回。手机全景按实际可见零件范围取景。

几何依据与实际网格相交结果见 `docs/vice-geometry-audit.md`。自由取件用于观察，拆装训练使用编排的装配路径；未引入通用刚体碰撞系统。

## 重建与验证

在平台根目录运行：

```text
npm run build:vice
npm run build
node --test tests/vice-mechanics.test.mjs
playwright-cli -s=vice-audit run-code --filename=tools/verify-vice-browser.cjs
playwright-cli -s=vice-audit run-code --filename=tools/verify-vice-partial.cjs
```

浏览器验收针对 `http://127.0.0.1:5187/assets/vice-lab/index.html`。平台构建将本目录原样复制到 `dist/client/assets/vice-lab`；虎钳构建只替换自己的 HTML/JS/CSS，保留 GLB 和机构参数，并清理不再引用的旧 JS/CSS。2026-10-25 验证：417项测试通过，桌面与390px手机操作闭环通过，部分取出93%→放回→撤销恢复93%通过。

平台切换离开虎钳时卸载 iframe，再进入从初始状态开始。构建产物中的相对路径支持本地预览和子路径部署。