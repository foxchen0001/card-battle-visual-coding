# 验证记录（真实运行输出）

环境：Linux，Node.js v24.22.1，Python 3.12.3。以下为实际运行命令与原始输出，非预期输出。升级前基线为 14 条测试全过，升级后 55 条全过（旧 14 条保留并继续通过）。

## 1. 定量测试（55 条）

```text
$ node --version
v24.22.1
$ node 03-reference-solution/tests/run-tests.js
PASS 费用守恒（200局全部出牌记账） — 5165 笔出牌
PASS AI 合法出牌率 100%（200局） — 非法动作 0 次
PASS 连锁系统被触发 — 200局共触发连锁 1957 环
PASS 200局全部有胜负/平局结果 — {"player":185,"ai":15,"draw":0}
PASS 连锁按出牌顺序结算 — 实际顺序 c04,c01
PASS 连锁序号递增
PASS 费用不足拒绝出牌
PASS 非自己回合拒绝
PASS 有嘲讽时不能打脸
PASS 有嘲讽时可打嘲讽
PASS 同种子结果可复现 — player/8轮
PASS 卡池 18 张且 id 唯一
PASS 默认牌组 25 张且全部在卡池内
PASS 费用曲线覆盖 0-8 费
PASS 三流派每派6张且字段合法 — {"qingtian":6,"mala":6,"yanhuo":6}
PASS cards.json 与引擎卡池同步（含流派字段）
PASS 护盾先抵伤害不扣生命
PASS 护盾溢出部分扣生命
PASS 清甜卡上场回复并给护盾 — hp=22 shield=2
PASS 随从打脸先扣护盾
PASS 三关血量递进 24/30/36 — 24,30,36
PASS 三关AI难度递进 easy/normal/hard
PASS 三关牌组强度递进 — 5.78 < 7.16 < 8.85
PASS 三关牌组均为25张
PASS Boss关血量36且有专属技能明示
PASS Boss技能真实结算（护盾抵1点+自获2护盾）
PASS 第1关无Boss技能
PASS 意图=场攻5+直伤2=7 — 下回合预计打脸 7 点（场上攻击 5 + 直伤 2）；出牌倾向：直伤抢血（下回合费用 5，预计能出 1 张）
PASS 有嘲讽时意图打脸只剩直伤2 — 下回合预计打脸 2 点（场上攻击 0 + 直伤 2）；出牌倾向：出牌展开（下回合费用 5，预计能出 1 张）；你的嘲讽（共 6 血）挡住了随从打脸
PASS 意图斩杀警告
PASS Boss意图含技能1点
PASS 预览第1张不触发连锁
PASS 预览第2张连锁打脸合计3 — 费用 1 → 打出后剩 2 点 / 效果：敌方英雄 -2 / 连锁触发（本回合第 2 张）：敌方英雄 -1 / 预计打脸伤害合计 3 点（对方护盾 0 点先抵）
PASS 非法出牌大白话提示（费用不够） — 费用不够：「整条梯坎的招牌」要 8 点费用，你现在只有 3 点。等下回合费用涨上来，或先出便宜的牌。
PASS 能出的牌无非法提示
PASS 连锁顺序序列可视化数据 — 1:c15:首张 -> 2:c04:连锁
PASS 麻辣共鸣额外1点（首张2+次张2+连锁1+共鸣1=6） — 实际伤害 6
PASS 预览回复/护盾数字
PASS 第4回合触发夜市事件 — 涨价风波
PASS 事件·涨价风波扣费用
PASS 事件·停电熄灯全体-1攻
PASS 事件·人流高峰双方抽牌
PASS 事件·夜市大促加费用
PASS 事件·辣味飘香护盾抵挡
PASS 事件·冰粉派送回复+护盾
PASS 满血大招未解锁
PASS 血量≤10解锁大招
PASS 大招真实结算（打脸5护盾抵2、清场、回复护盾）
PASS 大招每局只能用一次
PASS 三选一为三流派各一张 — c11,c01,c07
PASS 三选一同种子可复现
PASS 选卡加入牌组且不改原牌组
PASS 非法卡不能加入牌组
PASS 加卡后的牌组能开新局（26张）
PASS 三关平均回合数≤12（短局节奏） — 8.69 / 8.00 / 9.84

结果: 55 通过, 0 失败
exit=0
```

## 2. 静态服务启动与取回

在 `03-reference-solution/` 用 Python `http.server` 起服务后实际请求：

```text
/index.html HTTP 200 40653 bytes
title ok: True
/engine.js HTTP 200 35744 bytes
```

（等价启动命令：`cd 03-reference-solution && python3 -m http.server 8000`，浏览器打开 http://localhost:8000；也可双击 index.html 离线游玩。）

## 3. 界面冒烟（DOM 桩驱动真实界面脚本）

无头浏览器不可用时，用最小 DOM 桩加载真实 `index.html` 内联脚本与 `engine.js`，模拟点击：关引导、点牌预览打出、随从攻击、结束回合，贪心打完整局第 1 关并验证胜利三选一、加卡落盘、连胜推进、构筑区、音效开关、切 Boss 关与意图显示。原始输出：

```text
guide shown first visit: true
guide closed: true guideSeen saved: true
levels rendered: 3
hand cards: 3
intent: 下回合预计打脸 0 点（场上攻击 0）；出牌倾向：出牌展开（下回合费用 1，预计能出 1 张）
stats: 战绩 胜 0 · 负 0 · 平 0 · 当前连胜 0（最高 0） · 关卡进度 0/3 已通关 · 三选一加卡 0 张
game finished guard= 16 won= true lost= false banner= 你赢下了这条梯坎的招牌！
draft choices: 3
after draft pick bonus: [ 'c10' ]
draftHint: 已把「暴雨收摊令」加入牌组，下一局生效。
nextLevel visible: true
advanced to level, aiName: 第 2 关 · 夜市摊主
toast after ult click: 生命降到 10 点或以下才能解锁大招，你现在还有 30 点。
builder pool buttons: 18 deckCount: 基础牌组 25/25（另有加卡 1 张）
sound btn: 音效：开
boss level aiName: 第 3 关 · 便利店经理（Boss）
intent boss: 下回合预计打脸 1 点（场上攻击 0 + Boss技能 1）；出牌倾向：大概率攒牌等待（下回合费用 1，预计能出 0 张）
log lines: 3
SMOKE OK
```

说明：DOM 桩冒烟验证的是界面逻辑与交互链路，不替代真机浏览器视觉验收；视觉项（V1–V10）仍建议在浏览器/手机上对照 rubric 逐条看一遍。
