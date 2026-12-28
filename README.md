# 卡牌对战 · Visual Coding 网页游戏 · 困难题

一道完整的 Visual Coding 创意编程题：**《梯坎夜市 · 小卖部对决》**——山城梯坎夜市小卖部主题的回合制卡牌对战网页游戏。三流派构筑（麻辣进攻/连锁、清甜回复/护盾、烟火气费用/过牌）、对手阶梯三关（含 Boss 专属技能）、敌方意图明示、选牌预览、连锁顺序可视化、每 4 回合夜市事件、残血大招、战后三选一构筑，暖色夜市灯光与原创 SVG 卡面。

## 四部分结构

| 部分 | 文件 |
|---|---|
| 1. 原始需求（含五轮演进） | `01-original-requirement.md` |
| 2. 输入素材（原创卡牌数据表 + 界面参考图） | `02-input-materials/cards.json`、`02-input-materials/ui-reference.svg`、`02-input-materials/materials-notes.md` |
| 3. 参考成品（可运行完整代码 + 构建说明） | `03-reference-solution/`（见其 `README.md`） |
| 4. 验收 rubric（视觉/功能/定量，是/否可判定） | `04-rubric.md` |

素材来源与授权：`SOURCE-AND-LICENSE.md`；验证记录：`VERIFICATION.md`。

## 快速运行参考成品

```bash
cd 03-reference-solution
python3 -m http.server 8000
# 浏览器打开 http://localhost:8000
```

或直接双击 `03-reference-solution/index.html`（纯前端、零依赖、离线可玩）。
定量测试：`node 03-reference-solution/tests/run-tests.js`（55 条）。

## 短局节奏（3–5 分钟一局）

牌组 25 张（加三选一加卡最多 30 张）、玩家 30 血、关卡对手 24/30/36 血，费用每回合成长、疲劳递增、每 4 回合事件加速。定量模拟（每关 100 局 AI 对 AI）平均回合数为第 1 关 8.69、第 2 关 8.00、第 3 关 9.84 回合；真人每回合约 20–30 秒决策，一局约 3–5 分钟。
