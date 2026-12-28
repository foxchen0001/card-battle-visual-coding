/* 定量验收测试：node tests/run-tests.js（无第三方依赖） */
'use strict';
const E = require('../engine.js');
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name + (extra ? ' — ' + extra : '')); }
  else { fail++; console.log('FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

// 1. 费用守恒：200 局模拟里每笔出牌 before-cost=after 且 after>=0
let ledgerOk = true, ledgerCount = 0, illegalTotal = 0, chainTotal = 0;
const winners = { player: 0, ai: 0, draw: 0 };
for (let seed = 1; seed <= 200; seed++) {
  const r = E.simulateGame(seed, ['easy','normal','hard'][seed % 3]);
  winners[r.winner]++;
  illegalTotal += r.illegal;
  chainTotal += r.chainCount;
  for (const e of r.energyLedger) {
    ledgerCount++;
    if (e.before - e.cost !== e.after || e.after < 0) ledgerOk = false;
  }
}
check('费用守恒（200局全部出牌记账）', ledgerOk, ledgerCount + ' 笔出牌');
check('AI 合法出牌率 100%（200局）', illegalTotal === 0, '非法动作 ' + illegalTotal + ' 次');
check('连锁系统被触发', chainTotal > 0, '200局共触发连锁 ' + chainTotal + ' 环');
check('200局全部有胜负/平局结果', winners.player + winners.ai + winners.draw === 200,
  JSON.stringify(winners));

// 2. 连锁顺序：同回合依次打 c15(0费抽牌) → c04(1费) → c01，链环顺序应为 c04 后 c01
(function () {
  const s = E.createGame({ seed: 7, playerDeck: E.DEFAULT_DECK.slice(), aiDeck: E.DEFAULT_DECK.slice() });
  s.players.player.hand = ['c15', 'c04', 'c01'];
  s.players.player.energy = 10; s.players.player.maxEnergy = 10;
  s.players.player.board = [];
  E.playCard(s, 'player', 0);
  // 抽牌后手牌顺序变化，按 id 找下标
  E.playCard(s, 'player', s.players.player.hand.indexOf('c04'));
  E.playCard(s, 'player', s.players.player.hand.indexOf('c01'));
  const order = s.chainLog.map(x => x.card).join(',');
  check('连锁按出牌顺序结算', order === 'c04,c01', '实际顺序 ' + order);
  check('连锁序号递增', s.chainLog.every((x, i) => x.seq === i + 1));
})();

// 3. 非法动作被拒：费用不足 / 非自己回合 / 嘲讽必须先打
(function () {
  const s = E.createGame({ seed: 3 });
  s.players.player.hand = ['c14']; s.players.player.energy = 1;
  check('费用不足拒绝出牌', E.playCard(s, 'player', 0).ok === false);
  check('非自己回合拒绝', E.playCard(s, 'ai', 0).ok === false);
  const s2 = E.createGame({ seed: 5 });
  s2.players.player.board = [{ uid: 9001, name: '测试攻击者', atk: 3, hp: 3, maxHp: 3, keywords: [], canAttack: true }];
  s2.players.ai.board = [{ uid: 9002, name: '嘲讽墙', atk: 1, hp: 5, maxHp: 5, keywords: ['taunt'], canAttack: false }];
  check('有嘲讽时不能打脸', E.attack(s2, 'player', 9001, null).ok === false);
  check('有嘲讽时可打嘲讽', E.attack(s2, 'player', 9001, 9002).ok === true);
})();

// 4. 确定性：同种子同结果
(function () {
  const a = E.simulateGame(123, 'hard'), b = E.simulateGame(123, 'hard');
  check('同种子结果可复现', a.winner === b.winner && a.rounds === b.rounds && a.chainCount === b.chainCount,
    a.winner + '/' + a.rounds + '轮');
})();

// 5. 卡池与牌组完整性
check('卡池 18 张且 id 唯一', E.CARDS.length === 18 && new Set(E.CARDS.map(c => c.id)).size === 18);
check('默认牌组 25 张且全部在卡池内', E.DEFAULT_DECK.length === 25 && E.DEFAULT_DECK.every(id => E.CARD_BY_ID[id]));
check('费用曲线覆盖 0-8 费', [0,1,2,3,4,5,6,7,8].every(cost => E.CARDS.some(c => c.cost === cost)));

// 6. 三流派与护盾
(function () {
  const counts = {};
  E.CARDS.forEach(c => counts[c.faction] = (counts[c.faction] || 0) + 1);
  check('三流派每派6张且字段合法', counts.mala === 6 && counts.qingtian === 6 && counts.yanhuo === 6,
    JSON.stringify(counts));
  const fs = require('fs'), path = require('path');
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../../02-input-materials/cards.json'), 'utf8'));
  const sync = data.cards.length === 18 && data.cards.every(jc => {
    const c = E.CARD_BY_ID[jc.id];
    return c && c.faction === jc.faction && c.name === jc.name && c.cost === jc.cost;
  });
  check('cards.json 与引擎卡池同步（含流派字段）', sync);
  // 护盾先抵伤害：直伤打在护盾上不扣血，溢出才扣
  const s = E.createGame({ seed: 11 });
  s.players.ai.shield = 5; const hp0 = s.players.ai.hp;
  const r1 = E.damageHeroTarget(s, 'ai', 3, '测试');
  check('护盾先抵伤害不扣生命', r1.absorbed === 3 && r1.hpDamage === 0 && s.players.ai.hp === hp0 && s.players.ai.shield === 2);
  const r2 = E.damageHeroTarget(s, 'ai', 4, '测试');
  check('护盾溢出部分扣生命', r2.absorbed === 2 && r2.hpDamage === 2 && s.players.ai.hp === hp0 - 2 && s.players.ai.shield === 0);
  // 清甜卡真实给护盾：冰粉摊阿姨上场回复+护盾
  const s2 = E.createGame({ seed: 12 });
  s2.players.player.hand = ['c02']; s2.players.player.energy = 10; s2.players.player.hp = 20;
  E.playCard(s2, 'player', 0);
  check('清甜卡上场回复并给护盾', s2.players.player.hp === 22 && s2.players.player.shield === 2,
    'hp=' + s2.players.player.hp + ' shield=' + s2.players.player.shield);
  // 随从打脸也被护盾抵
  const s3 = E.createGame({ seed: 13 });
  s3.players.player.board = [{ uid: 9101, name: '测试攻击者', atk: 4, hp: 3, maxHp: 3, keywords: [], canAttack: true }];
  s3.players.ai.board = []; s3.players.ai.shield = 10; const ahp = s3.players.ai.hp;
  E.attack(s3, 'player', 9101, null);
  check('随从打脸先扣护盾', s3.players.ai.hp === ahp && s3.players.ai.shield === 6);
})();

// 7. 三关阶梯与 Boss 技能
(function () {
  const hp = E.LEVELS.map(l => l.hp), diff = E.LEVELS.map(l => l.difficulty);
  check('三关血量递进 24/30/36', hp.join(',') === '24,30,36', hp.join(','));
  check('三关AI难度递进 easy/normal/hard', diff.join(',') === 'easy,normal,hard');
  const strength = E.LEVELS.map(l => l.deck.reduce((s, id) => s + E.cardValue(E.CARD_BY_ID[id]), 0) / l.deck.length);
  check('三关牌组强度递进', strength[0] < strength[1] && strength[1] < strength[2],
    strength.map(x => x.toFixed(2)).join(' < '));
  check('三关牌组均为25张', E.LEVELS.every(l => l.deck.length === 25));
  const boss = E.createGame({ seed: 21, level: 3 });
  check('Boss关血量36且有专属技能明示', boss.players.ai.hp === 36 && !!boss.levelInfo.bossSkill
    && boss.log.some(x => x.includes('连锁店压价')));
  boss.players.player.shield = 3; const php = boss.players.player.hp;
  E.applyBossSkill(boss);
  check('Boss技能真实结算（护盾抵1点+自获2护盾）',
    boss.players.player.hp === php && boss.players.player.shield === 2 && boss.players.ai.shield === 2);
  const lv1 = E.createGame({ seed: 21, level: 1 });
  check('第1关无Boss技能', E.applyBossSkill(lv1).ok === false && lv1.players.ai.hp === 24);
})();

// 8. 敌方意图真实计算
(function () {
  const s = E.createGame({ seed: 31, level: 2 });
  s.players.ai.board = [
    { uid: 9201, name: 'A', atk: 3, hp: 3, maxHp: 3, keywords: [], canAttack: false },
    { uid: 9202, name: 'B', atk: 2, hp: 2, maxHp: 2, keywords: [], canAttack: false }];
  s.players.ai.hand = ['c04']; // 1费直伤2
  s.players.ai.maxEnergy = 4; s.players.ai.pendingEnergyMod = 0;
  s.players.player.board = [];
  let it = E.computeIntent(s);
  check('意图=场攻5+直伤2=7', it.faceDamage === 7 && it.boardAtk === 5 && it.directDamage === 2, it.text);
  s.players.player.board = [{ uid: 9203, name: '墙', atk: 1, hp: 6, maxHp: 6, keywords: ['taunt'], canAttack: false }];
  it = E.computeIntent(s);
  check('有嘲讽时意图打脸只剩直伤2', it.faceDamage === 2 && it.tauntBlocked === true, it.text);
  s.players.player.hp = 2; s.players.player.shield = 0;
  check('意图斩杀警告', E.computeIntent(s).lethalThreat === true);
  const b = E.createGame({ seed: 31, level: 3 });
  b.players.ai.board = []; b.players.ai.hand = []; b.players.player.board = [];
  check('Boss意图含技能1点', E.computeIntent(b).faceDamage === 1);
})();

// 9. 选牌预览与非法提示、连锁序列、流派共鸣
(function () {
  const s = E.createGame({ seed: 41 });
  s.players.player.hand = ['c15', 'c04', 'c14'];
  s.players.player.energy = 3; s.players.player.board = [];
  let pv = E.previewPlay(s, 'player', 1);
  check('预览第1张不触发连锁', pv.ok && pv.chainWillTrigger === false && pv.total.damageHero === 2);
  E.playCard(s, 'player', s.players.player.hand.indexOf('c15'));
  pv = E.previewPlay(s, 'player', s.players.player.hand.indexOf('c04'));
  check('预览第2张连锁打脸合计3', pv.chainWillTrigger === true && pv.total.damageHero === 3,
    pv.lines.join(' / '));
  const why = E.whyCantPlay(s, 'player', s.players.player.hand.indexOf('c14'));
  check('非法出牌大白话提示（费用不够）', !!why && why.includes('费用不够') && why.includes('8'), why);
  check('能出的牌无非法提示', E.whyCantPlay(s, 'player', s.players.player.hand.indexOf('c04')) === null);
  E.playCard(s, 'player', s.players.player.hand.indexOf('c04'));
  const seq = s.currentTurnPlays.map(x => x.order + ':' + x.card + ':' + (x.chainTriggered ? '连锁' : '首张')).join(' -> ');
  check('连锁顺序序列可视化数据', s.currentTurnPlays.length === 2
    && s.currentTurnPlays[0].chainTriggered === false && s.currentTurnPlays[1].chainTriggered === true, seq);
  // 同流派共鸣：麻辣+麻辣，敌英雄额外-1
  const s2 = E.createGame({ seed: 42 });
  s2.players.player.hand = ['c04', 'c04']; s2.players.player.energy = 10; s2.players.player.board = [];
  const ahp = s2.players.ai.hp;
  E.playCard(s2, 'player', 0); E.playCard(s2, 'player', 0);
  check('麻辣共鸣额外1点（首张2+次张2+连锁1+共鸣1=6）', ahp - s2.players.ai.hp === 6
    && s2.resonanceLog.length === 1, '实际伤害 ' + (ahp - s2.players.ai.hp));
  // 清甜预览护盾数字
  const s3 = E.createGame({ seed: 43 });
  s3.players.player.hand = ['c02']; s3.players.player.energy = 5;
  const pv3 = E.previewPlay(s3, 'player', 0);
  check('预览回复/护盾数字', pv3.total.heal === 2 && pv3.total.shield === 2);
})();

// 10. 每4回合夜市事件
(function () {
  const s = E.createGame({ seed: 51 });
  s.players.player.hand = []; s.players.ai.hand = [];
  s.players.player.board = []; s.players.ai.board = [];
  s.turn = 3;
  E.endTurn(s); // AI回合后进入玩家第4回合，应触发事件
  check('第4回合触发夜市事件', s.turn === 4 && s.eventLog.length === 1 && s.lastEvent.turn === 4,
    s.lastEvent ? s.lastEvent.name : '无');
  // 各事件真实效果逐个验
  const t = E.createGame({ seed: 52 });
  t.players.player.energy = 5; E.applyEvent(t, 'price_up');
  check('事件·涨价风波扣费用', t.players.player.energy === 4 && t.players.ai.pendingEnergyMod === -1);
  t.players.player.board = [{ uid: 9301, name: 'A', atk: 3, hp: 3, maxHp: 3, keywords: [], canAttack: true }];
  E.applyEvent(t, 'blackout');
  check('事件·停电熄灯全体-1攻', t.players.player.board[0].atk === 2);
  const h0 = t.players.player.hand.length, a0 = t.players.ai.hand.length;
  E.applyEvent(t, 'crowd');
  check('事件·人流高峰双方抽牌', t.players.player.hand.length === h0 + 1 && t.players.ai.hand.length === a0 + 1);
  t.players.player.energy = 2; E.applyEvent(t, 'promo');
  check('事件·夜市大促加费用', t.players.player.energy === 4 && t.players.ai.pendingEnergyMod === 1);
  t.players.player.shield = 5; const php = t.players.player.hp;
  E.applyEvent(t, 'spice');
  check('事件·辣味飘香护盾抵挡', t.players.player.hp === php && t.players.player.shield === 3);
  t.players.player.hp = 20; E.applyEvent(t, 'ice');
  check('事件·冰粉派送回复+护盾', t.players.player.hp === 23 && t.players.player.shield === 5);
})();

// 11. 残血大招
(function () {
  const s = E.createGame({ seed: 61 });
  check('满血大招未解锁', E.canUseUltimate(s) === false && E.useUltimate(s).ok === false);
  s.players.player.hp = 10;
  s.players.ai.board = [{ uid: 9401, name: '敌随从', atk: 2, hp: 2, maxHp: 2, keywords: [], canAttack: false }];
  s.players.ai.shield = 2; const ahp = s.players.ai.hp;
  check('血量≤10解锁大招', E.canUseUltimate(s) === true);
  const r = E.useUltimate(s);
  check('大招真实结算（打脸5护盾抵2、清场、回复护盾）', r.ok
    && s.players.ai.hp === ahp - 3 && s.players.ai.board.length === 0
    && s.players.player.hp === 14 && s.players.player.shield === 4);
  s.players.player.hp = 5;
  check('大招每局只能用一次', E.useUltimate(s).ok === false && E.canUseUltimate(s) === false);
})();

// 12. 战后三选一构筑
(function () {
  const choices = E.draftChoices(777);
  const factions = choices.map(id => E.CARD_BY_ID[id].faction);
  check('三选一为三流派各一张', choices.length === 3 && new Set(choices).size === 3
    && factions.includes('mala') && factions.includes('qingtian') && factions.includes('yanhuo'),
    choices.join(','));
  check('三选一同种子可复现', E.draftChoices(777).join() === choices.join());
  const deck = E.DEFAULT_DECK.slice();
  const r = E.applyDraftChoice(deck, choices[0]);
  check('选卡加入牌组且不改原牌组', r.ok && r.deck.length === 26 && deck.length === 25
    && r.deck[25] === choices[0]);
  check('非法卡不能加入牌组', E.applyDraftChoice(deck, 'nope').ok === false);
  const g = E.createGame({ seed: 71, playerDeck: r.deck });
  check('加卡后的牌组能开新局（26张）',
    g.players.player.deck.length + g.players.player.hand.length === 26);
})();

// 13. 短局节奏：三关平均回合数（支撑3-5分钟一局）
(function () {
  const avgs = [1, 2, 3].map(lv => {
    let sum = 0;
    for (let seed = 1; seed <= 100; seed++) sum += E.simulateGame(seed, null, lv).rounds;
    return sum / 100;
  });
  check('三关平均回合数≤12（短局节奏）', avgs.every(a => a <= 12),
    avgs.map(a => a.toFixed(2)).join(' / '));
})();

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
