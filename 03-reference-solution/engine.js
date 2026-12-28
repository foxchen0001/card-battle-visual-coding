/* 《梯坎夜市·小卖部对决》— 纯逻辑引擎（全部原创）
   浏览器与 Node 共用：浏览器挂 window.CardEngine，Node 走 module.exports。
   无第三方依赖。所有随机走种子 RNG，保证可复现、可定量验收。
   机制：三流派（麻辣/清甜/烟火气）+ 英雄护盾 + 三关阶梯（含 Boss 技能）
        + 敌方意图真实计算 + 选牌预览 + 连锁顺序序列 + 每 4 回合夜市事件
        + 残血大招 + 战后三选一构筑 + 嘲讽/急送/疲劳/连锁/流派共鸣。 */
(function (global) {
  'use strict';

  var FACTIONS = {
    mala:    { id:'mala',    name:'麻辣',   role:'进攻 / 连锁', color:'#d64533', soft:'#fde3dc',
               resonance:'敌方英雄受到 1 点伤害（护盾可抵）' },
    qingtian:{ id:'qingtian',name:'清甜',   role:'回复 / 护盾', color:'#1e9e8a', soft:'#dcf3ee',
               resonance:'你的英雄获得 2 点护盾' },
    yanhuo:  { id:'yanhuo',  name:'烟火气', role:'费用 / 过牌', color:'#e08a00', soft:'#fdeed3',
               resonance:'本回合费用 +1' }
  };

  // 原创卡池：山城梯坎夜市小卖部主题（每流派 6 张，共 18 张）
  var CARDS = [
    { id:'c01', faction:'qingtian', name:'守店煤球猫', cost:1, type:'minion', atk:1, hp:2, keywords:['taunt'], text:'嘲讽。守在柜台前，谁来先过它。', chain:{kind:'shield',amount:2} },
    { id:'c02', faction:'qingtian', name:'冰粉摊阿姨', cost:2, type:'minion', atk:2, hp:3, keywords:[], text:'上场：英雄回复2点并获得2点护盾。', onPlay:{kind:'healShield',heal:2,shield:2}, chain:{kind:'shield',amount:2} },
    { id:'c08', faction:'qingtian', name:'麻将馆老板', cost:4, type:'minion', atk:4, hp:5, keywords:['taunt'], text:'嘲讽。', chain:{kind:'healShield',heal:2,shield:3} },
    { id:'c12', faction:'qingtian', name:'防空洞凉面师傅', cost:6, type:'minion', atk:5, hp:8, keywords:['taunt'], text:'嘲讽。', chain:{kind:'healShield',heal:2,shield:4} },
    { id:'c16', faction:'qingtian', name:'竹椅阵', cost:3, type:'spell', text:'召唤两个1/3嘲讽竹椅。', effect:{kind:'summonMany',count:2,atk:1,hp:3,name:'竹椅',keywords:['taunt']}, chain:{kind:'shield',amount:3} },
    { id:'c18', faction:'qingtian', name:'修鞋匠老周', cost:3, type:'minion', atk:2, hp:4, keywords:[], text:'上场：我方随从+0/+2。', onPlay:{kind:'buffAll',atk:0,hp:2}, chain:{kind:'shield',amount:3} },
    { id:'c03', faction:'mala', name:'挑担棒棒军', cost:2, type:'minion', atk:3, hp:2, keywords:['charge'], text:'急送：上场即可攻击。', chain:{kind:'buffRandom',atk:1,hp:1} },
    { id:'c04', faction:'mala', name:'花椒油瓶', cost:1, type:'spell', text:'对敌方英雄造成2点伤害。', effect:{kind:'damageHero',amount:2}, chain:{kind:'damageHero',amount:1} },
    { id:'c06', faction:'mala', name:'梯坎滑板少年', cost:3, type:'minion', atk:3, hp:3, keywords:['charge'], text:'急送。', chain:{kind:'damageRandomEnemyMinion',amount:1} },
    { id:'c10', faction:'mala', name:'暴雨收摊令', cost:5, type:'spell', text:'对所有敌方随从造成3点伤害。', effect:{kind:'damageAllEnemyMinions',amount:3}, chain:{kind:'damageHero',amount:2} },
    { id:'c11', faction:'mala', name:'夜市烧烤王', cost:5, type:'minion', atk:6, hp:5, keywords:[], text:'上场：对敌方英雄造成2点。', onPlay:{kind:'damageHero',amount:2}, chain:{kind:'damageAllEnemyMinions',amount:1} },
    { id:'c17', faction:'mala', name:'雾都晨跑团', cost:4, type:'spell', text:'召唤三个2/1晨跑者。', effect:{kind:'summonMany',count:3,atk:2,hp:1,name:'晨跑者'}, chain:{kind:'damageHero',amount:1} },
    { id:'c05', faction:'yanhuo', name:'老荫茶大壶', cost:2, type:'spell', text:'抽2张牌。', effect:{kind:'draw',amount:2}, chain:{kind:'healHero',amount:2} },
    { id:'c07', faction:'yanhuo', name:'招牌霓虹灯', cost:3, type:'spell', text:'我方所有随从+1/+1。', effect:{kind:'buffAll',atk:1,hp:1}, chain:{kind:'draw',amount:1} },
    { id:'c09', faction:'yanhuo', name:'索道缆车员', cost:4, type:'minion', atk:5, hp:4, keywords:[], text:'上场：召唤一个2/2的缆车车厢。', onPlay:{kind:'summon',atk:2,hp:2,name:'缆车车厢'}, chain:{kind:'buffRandom',atk:2,hp:0} },
    { id:'c13', faction:'yanhuo', name:'嘉陵江夜航船长', cost:7, type:'minion', atk:8, hp:7, keywords:['charge'], text:'急送。', chain:{kind:'draw',amount:2} },
    { id:'c14', faction:'yanhuo', name:'整条梯坎的招牌', cost:8, type:'minion', atk:9, hp:9, keywords:['taunt'], text:'嘲讽。上场：抽2张。', onPlay:{kind:'draw',amount:2}, chain:{kind:'buffAll',atk:2,hp:2} },
    { id:'c15', faction:'yanhuo', name:'一分钱硬糖', cost:0, type:'spell', text:'抽1张牌。', effect:{kind:'draw',amount:1}, chain:{kind:'healHero',amount:1} }
  ];
  var CARD_BY_ID = {};
  CARDS.forEach(function(c){ CARD_BY_ID[c.id]=c; });

  var DEFAULT_DECK = ['c01','c01','c02','c02','c03','c03','c04','c04','c05','c06','c06','c07','c08','c09','c10','c11','c12','c13','c15','c15','c16','c17','c18','c14','c05'];

  var LEVELS = [
    { level:1, name:'挑担货郎', title:'第 1 关 · 挑担货郎', hp:24, difficulty:'easy',
      deckNote:'低费小牌为主，没有大招牌', bossSkill:null,
      deck:['c15','c15','c01','c01','c04','c04','c02','c02','c03','c03','c05','c05','c16','c16','c18','c18','c06','c06','c07','c07','c08','c09','c17','c10','c11'] },
    { level:2, name:'夜市摊主', title:'第 2 关 · 夜市摊主', hp:30, difficulty:'normal',
      deckNote:'标准牌组，三流派齐全', bossSkill:null, deck:DEFAULT_DECK.slice() },
    { level:3, name:'便利店经理', title:'第 3 关 · 便利店经理（Boss）', hp:36, difficulty:'hard',
      deckNote:'高费强牌拉满，攻势凶猛',
      bossSkill:{ name:'连锁店压价', text:'每回合开始：对你造成 1 点伤害（护盾可抵），并为自己获得 2 点护盾。' },
      deck:['c03','c03','c04','c04','c06','c06','c11','c11','c10','c10','c08','c08','c12','c12','c09','c09','c17','c17','c13','c14','c07','c05','c16','c02','c01'] }
  ];

  var EVENTS = [
    { id:'price_up', name:'涨价风波', text:'物价上涨：你本回合费用 -1，对手下回合费用 -1。' },
    { id:'blackout', name:'停电熄灯', text:'整条梯坎停电：双方所有随从攻击 -1（最低 0）。' },
    { id:'crowd',    name:'人流高峰', text:'夜市人流高峰：双方各抽 1 张牌。' },
    { id:'promo',    name:'夜市大促', text:'大促开张：你本回合费用 +2，对手下回合费用 +2。' },
    { id:'spice',    name:'辣味飘香', text:'辣椒面飘满整条街：双方英雄各受 2 点伤害（护盾可抵）。' },
    { id:'ice',      name:'冰粉派送', text:'街坊派送冰粉：双方英雄各回复 3 点并获得 2 点护盾。' }
  ];
  var EVENT_BY_ID = {};
  EVENTS.forEach(function(e){ EVENT_BY_ID[e.id]=e; });

  var ULTIMATE = { name:'整条梯坎亮灯', threshold:10,
    text:'对敌方英雄造成 5 点、敌方随从全体 2 点；你回复 4 点、获得 4 点护盾并抽 1 张。每局只能用一次。' };
  var SHIELD_CAP = 15;

  function mulberry32(seed){
    var a = seed >>> 0;
    return function(){
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var uidSeq = 1;
  function makePlayer(name, deckIds, hp){
    return { name:name, hp:hp, maxHp:hp, shield:0, energy:0, maxEnergy:0,
      pendingEnergyMod:0, deck: deckIds.slice(), hand:[], board:[],
      fatigue:0, cardsPlayedThisTurn:0, lastFactionThisTurn:null };
  }
  function levelOf(n){
    for (var i=0;i<LEVELS.length;i++) if (LEVELS[i].level===n) return LEVELS[i];
    return LEVELS[1];
  }
  function createGame(opts){
    opts = opts || {};
    var lvl = levelOf(opts.level == null ? 2 : opts.level);
    var rng = mulberry32(opts.seed == null ? 42 : opts.seed);
    var state = {
      rngState: opts.seed == null ? 42 : opts.seed, _rng: rng,
      turn: 0, active: 'player', winner: null,
      level: lvl.level, levelInfo: lvl,
      difficulty: opts.difficulty || lvl.difficulty,
      log: [], chainLog: [], energyLedger: [],
      currentTurnPlays: [], resonanceLog: [], eventLog: [], lastEvent: null,
      ultimateUsed: { player:false },
      players: {
        player: makePlayer('你', opts.playerDeck || DEFAULT_DECK, 30),
        ai: makePlayer(lvl.name, opts.aiDeck || lvl.deck, lvl.hp)
      }
    };
    ['player','ai'].forEach(function(side){ shuffle(state, state.players[side].deck); });
    drawCards(state,'player',3); drawCards(state,'ai',4);
    log(state, '对决开始：'+lvl.title+'（生命 '+lvl.hp+'，AI '+
      ({easy:'简单',normal:'普通',hard:'困难'})[state.difficulty]+'，'+lvl.deckNote+'）');
    if (lvl.bossSkill) log(state, 'Boss 技能「'+lvl.bossSkill.name+'」：'+lvl.bossSkill.text);
    startTurn(state,'player');
    return state;
  }
  function shuffle(state, arr){
    for (var i=arr.length-1;i>0;i--){
      var j = Math.floor(state._rng()*(i+1));
      var t=arr[i]; arr[i]=arr[j]; arr[j]=t;
    }
  }
  function other(side){ return side==='player' ? 'ai' : 'player'; }
  function log(state,msg){ state.log.push(msg); }

  /* 英雄伤害统一入口：护盾先抵，溢出才扣生命 */
  function damageHeroTarget(state, targetSide, amount, sourceName){
    var p = state.players[targetSide];
    var absorbed = Math.min(p.shield, amount);
    p.shield -= absorbed;
    var hpDamage = amount - absorbed;
    p.hp -= hpDamage;
    if (absorbed > 0) log(state, p.name+' 的护盾抵挡了 '+absorbed+' 点'+(hpDamage>0?'，生命再受 '+hpDamage+' 点':''));
    checkWinner(state);
    return { absorbed:absorbed, hpDamage:hpDamage };
  }
  function gainShield(state, side, amount, sourceName){
    var p = state.players[side], before = p.shield;
    p.shield = Math.min(SHIELD_CAP, p.shield + amount);
    log(state, (sourceName?sourceName+'：':'')+p.name+' 获得 '+(p.shield-before)+' 点护盾（现有 '+p.shield+'）');
    return p.shield - before;
  }
  function healHeroTarget(state, side, amount, sourceName){
    var p = state.players[side], before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    log(state, (sourceName?sourceName+'：':'')+p.name+' 回复 '+(p.hp-before)+' 点生命（现有 '+p.hp+'）');
    return p.hp - before;
  }
  function drawCards(state, side, n){
    var p = state.players[side];
    for (var i=0;i<n;i++){
      if (p.deck.length===0){
        p.fatigue += 1;
        log(state, p.name+' 牌库抽空，疲劳 '+p.fatigue+' 点');
        damageHeroTarget(state, side, p.fatigue, '疲劳');
      } else if (p.hand.length < 10){ p.hand.push(p.deck.pop()); }
      else { log(state, p.name+' 手牌已满，烧掉一张'); p.deck.pop(); }
    }
    checkWinner(state);
  }
  function startTurn(state, side){
    state.active = side;
    if (side==='player') state.turn += 1;
    var p = state.players[side];
    p.maxEnergy = Math.min(10, p.maxEnergy + 1);
    p.energy = Math.max(0, p.maxEnergy + p.pendingEnergyMod);
    if (p.pendingEnergyMod) log(state, p.name+' 本回合费用受事件影响 '+(p.pendingEnergyMod>0?'+':'')+p.pendingEnergyMod);
    p.pendingEnergyMod = 0;
    p.cardsPlayedThisTurn = 0;
    p.lastFactionThisTurn = null;
    state.currentTurnPlays = [];
    p.board.forEach(function(m){ m.canAttack = true; });
    if (state.turn > 1 || side==='ai') drawCards(state, side, 1);
    log(state, '— '+p.name+' 的回合（第 '+state.turn+' 回合，费用 '+p.energy+'/'+p.maxEnergy+'）—');
    if (side==='ai' && state.levelInfo.bossSkill && !state.winner) applyBossSkill(state);
    if (side==='player' && state.turn % 4 === 0 && !state.winner) triggerRandomEvent(state);
  }
  function applyBossSkill(state){
    var skill = state.levelInfo.bossSkill;
    if (!skill) return {ok:false,error:'no_boss_skill'};
    log(state, 'Boss 技能「'+skill.name+'」触发');
    damageHeroTarget(state, 'player', 1, skill.name);
    if (!state.winner) gainShield(state, 'ai', 2, skill.name);
    return {ok:true};
  }
  function applyEvent(state, eventId){
    var ev = EVENT_BY_ID[eventId];
    if (!ev) return {ok:false,error:'no_such_event'};
    state.lastEvent = { turn:state.turn, id:ev.id, name:ev.name, text:ev.text };
    state.eventLog.push(state.lastEvent);
    log(state, '夜市事件「'+ev.name+'」：'+ev.text);
    var pl = state.players.player, ai = state.players.ai;
    switch(ev.id){
      case 'price_up': pl.energy = Math.max(0, pl.energy - 1); ai.pendingEnergyMod -= 1; break;
      case 'blackout':
        ['player','ai'].forEach(function(s){ state.players[s].board.forEach(function(m){ m.atk = Math.max(0, m.atk - 1); }); });
        break;
      case 'crowd': drawCards(state,'player',1); drawCards(state,'ai',1); break;
      case 'promo': pl.energy += 2; ai.pendingEnergyMod += 2; break;
      case 'spice':
        damageHeroTarget(state,'player',2,ev.name);
        if (!state.winner) damageHeroTarget(state,'ai',2,ev.name);
        break;
      case 'ice':
        healHeroTarget(state,'player',3,ev.name); gainShield(state,'player',2,ev.name);
        healHeroTarget(state,'ai',3,ev.name); gainShield(state,'ai',2,ev.name);
        break;
    }
    cleanup(state); checkWinner(state);
    return {ok:true, event:ev};
  }
  function triggerRandomEvent(state){
    var ev = EVENTS[Math.floor(state._rng() * EVENTS.length)];
    return applyEvent(state, ev.id);
  }
  function legalPlays(state, side){
    var p = state.players[side], out = [];
    if (state.winner) return out;
    p.hand.forEach(function(id, idx){
      var c = CARD_BY_ID[id];
      if (c.cost > p.energy) return;
      if (c.type==='minion' && p.board.length >= 5) return;
      out.push({ handIndex: idx, cardId: id, cost: c.cost });
    });
    return out;
  }
  function whyCantPlay(state, side, handIndex){
    if (state.winner) return '对局已经结束了，点「开始新对局」再来一局。';
    if (state.active !== side) return '现在是对手的回合，等它打完轮到你再出牌。';
    var p = state.players[side], id = p.hand[handIndex];
    if (!id) return '这张牌已经不在手牌里了。';
    var c = CARD_BY_ID[id];
    if (c.cost > p.energy) return '费用不够：「'+c.name+'」要 '+c.cost+' 点费用，你现在只有 '+p.energy+' 点。等下回合费用涨上来，或先出便宜的牌。';
    if (c.type==='minion' && p.board.length >= 5) return '场上已经站满 5 个随从了，先让随从攻击或等有空位再上「'+c.name+'」。';
    return null;
  }
  function summon(state, side, name, atk, hp, keywords, faction){
    var p = state.players[side];
    if (p.board.length >= 5) return null;
    var m = { uid: uidSeq++, name:name, atk:atk, hp:hp, maxHp:hp, faction:faction||null,
      keywords:(keywords||[]).slice(), canAttack:(keywords||[]).indexOf('charge')>=0 };
    p.board.push(m);
    return m;
  }
  function resolveEffect(state, side, eff, sourceName, faction){
    if (!eff || state.winner) return;
    var p = state.players[side], foeSide = other(side), foe = state.players[foeSide];
    switch(eff.kind){
      case 'damageHero':
        log(state, sourceName+' 对敌方英雄造成 '+eff.amount+' 点');
        damageHeroTarget(state, foeSide, eff.amount, sourceName); break;
      case 'healHero': healHeroTarget(state, side, eff.amount, sourceName); break;
      case 'shield': gainShield(state, side, eff.amount, sourceName); break;
      case 'healShield':
        healHeroTarget(state, side, eff.heal, sourceName);
        gainShield(state, side, eff.shield, sourceName); break;
      case 'draw': drawCards(state, side, eff.amount); log(state, sourceName+' 抽 '+eff.amount+' 张牌'); break;
      case 'buffAll': p.board.forEach(function(m){ m.atk+=eff.atk; m.hp+=eff.hp; m.maxHp+=eff.hp; }); log(state, sourceName+' 使我方随从 +'+eff.atk+'/+' +eff.hp); break;
      case 'buffRandom':
        if (p.board.length){ var m=p.board[Math.floor(state._rng()*p.board.length)]; m.atk+=eff.atk; m.hp+=eff.hp; m.maxHp+=eff.hp; log(state, sourceName+' 使 '+m.name+' +'+eff.atk+'/+' +eff.hp); }
        break;
      case 'damageAllEnemyMinions':
        foe.board.forEach(function(mm){ mm.hp -= eff.amount; }); log(state, sourceName+' 对所有敌方随从造成 '+eff.amount+' 点'); break;
      case 'damageRandomEnemyMinion':
        if (foe.board.length){ var t=foe.board[Math.floor(state._rng()*foe.board.length)]; t.hp-=eff.amount; log(state, sourceName+' 对 '+t.name+' 造成 '+eff.amount+' 点'); }
        break;
      case 'summon': summon(state, side, eff.name, eff.atk, eff.hp, eff.keywords, faction); log(state, sourceName+' 召唤 '+eff.name); break;
      case 'summonMany':
        for (var i=0;i<eff.count;i++) summon(state, side, eff.name, eff.atk, eff.hp, eff.keywords, faction);
        log(state, sourceName+' 召唤 '+eff.count+' 个 '+eff.name); break;
    }
    cleanup(state); checkWinner(state);
  }
  function describeEffect(eff){
    if (!eff) return '无';
    switch(eff.kind){
      case 'damageHero': return '敌方英雄 -'+eff.amount;
      case 'healHero': return '英雄回复 '+eff.amount;
      case 'shield': return '英雄护盾 +'+eff.amount;
      case 'healShield': return '英雄回复 '+eff.heal+'、护盾 +'+eff.shield;
      case 'draw': return '抽 '+eff.amount+' 张牌';
      case 'buffAll': return '我方随从全体 +'+eff.atk+'/+' +eff.hp;
      case 'buffRandom': return '随机我方随从 +'+eff.atk+'/+' +eff.hp;
      case 'damageAllEnemyMinions': return '敌方随从全体 -'+eff.amount;
      case 'damageRandomEnemyMinion': return '随机敌方随从 -'+eff.amount;
      case 'summon': return '召唤 '+eff.atk+'/'+eff.hp+' '+eff.name;
      case 'summonMany': return '召唤 '+eff.count+' 个 '+eff.atk+'/'+eff.hp+' '+eff.name;
      default: return eff.kind;
    }
  }
  function effectMetrics(eff){
    var m = { damageHero:0, heal:0, shield:0, draw:0, aoe:0, summonCount:0, buffAll:null };
    if (!eff) return m;
    switch(eff.kind){
      case 'damageHero': m.damageHero += eff.amount; break;
      case 'healHero': m.heal += eff.amount; break;
      case 'shield': m.shield += eff.amount; break;
      case 'healShield': m.heal += eff.heal; m.shield += eff.shield; break;
      case 'draw': m.draw += eff.amount; break;
      case 'damageAllEnemyMinions': m.aoe += eff.amount; break;
      case 'summon': m.summonCount += 1; break;
      case 'summonMany': m.summonCount += eff.count; break;
      case 'buffAll': m.buffAll = '+'+eff.atk+'/+' +eff.hp; break;
    }
    return m;
  }
  function addMetrics(a,b){
    return { damageHero:a.damageHero+b.damageHero, heal:a.heal+b.heal, shield:a.shield+b.shield,
      draw:a.draw+b.draw, aoe:a.aoe+b.aoe, summonCount:a.summonCount+b.summonCount,
      buffAll:b.buffAll||a.buffAll };
  }
  function previewPlay(state, side, handIndex){
    var reason = whyCantPlay(state, side, handIndex);
    var p = state.players[side], id = p.hand[handIndex];
    if (!id) return { ok:false, reason:reason };
    var c = CARD_BY_ID[id];
    var mainEff = c.type==='minion' ? c.onPlay : c.effect;
    var main = effectMetrics(mainEff);
    var chainWillTrigger = p.cardsPlayedThisTurn >= 1 && !!c.chain;
    var chain = chainWillTrigger ? effectMetrics(c.chain) : effectMetrics(null);
    var resonance = (p.cardsPlayedThisTurn >= 1 && p.lastFactionThisTurn === c.faction)
      ? FACTIONS[c.faction] : null;
    var total = addMetrics(main, chain);
    var lines = [];
    lines.push('费用 '+c.cost+' → 打出后剩 '+(p.energy - c.cost)+' 点');
    if (c.type==='minion') lines.push('上场 '+c.atk+'/'+c.hp+(c.keywords.indexOf('charge')>=0?'（急送，可立即攻击）':'（本回合不能攻击）'));
    if (mainEff) lines.push('效果：'+describeEffect(mainEff));
    if (chainWillTrigger) lines.push('连锁触发（本回合第 '+(p.cardsPlayedThisTurn+1)+' 张）：'+describeEffect(c.chain));
    else lines.push('连锁未触发：这是本回合第 1 张，再打一张起才触发连锁（'+describeEffect(c.chain)+'）');
    if (resonance) lines.push('流派共鸣「'+resonance.name+'」：'+resonance.resonance);
    if (total.damageHero) lines.push('预计打脸伤害合计 '+total.damageHero+' 点（对方护盾 '+state.players[other(side)].shield+' 点先抵）');
    if (total.heal) lines.push('预计回复 '+total.heal+' 点');
    if (total.shield) lines.push('预计护盾 +'+total.shield);
    if (total.draw) lines.push('预计抽牌 '+total.draw+' 张');
    return { ok:!reason, reason:reason, card:c, cost:c.cost, energyAfter:p.energy-c.cost,
      main:main, chain:chain, total:total, chainWillTrigger:chainWillTrigger,
      resonance:resonance ? resonance.id : null, lines:lines };
  }
  function cleanup(state){
    ['player','ai'].forEach(function(side){
      var p = state.players[side];
      p.board.filter(function(m){return m.hp<=0;}).forEach(function(m){ log(state, m.name+' 被消灭'); });
      p.board = p.board.filter(function(m){ return m.hp > 0; });
    });
  }
  function checkWinner(state){
    if (state.winner) return;
    var a=state.players.player.hp, b=state.players.ai.hp;
    if (a<=0 && b<=0) state.winner='draw';
    else if (b<=0) state.winner='player';
    else if (a<=0) state.winner='ai';
    if (state.winner) log(state, '对局结束：'+(state.winner==='player'?'你赢了':state.winner==='ai'?state.players.ai.name+' 赢了':'平局'));
  }
  function playCard(state, side, handIndex){
    var reason = whyCantPlay(state, side, handIndex);
    if (reason){
      var code = state.winner ? 'game_over' : state.active!==side ? 'not_your_turn'
        : !state.players[side].hand[handIndex] ? 'no_such_card'
        : CARD_BY_ID[state.players[side].hand[handIndex]].cost > state.players[side].energy
          ? 'not_enough_energy' : 'board_full';
      return {ok:false, error:code, message:reason};
    }
    var p = state.players[side], id = p.hand[handIndex], c = CARD_BY_ID[id];
    var prevFaction = p.lastFactionThisTurn, before = p.energy;
    p.energy -= c.cost;
    p.hand.splice(handIndex,1);
    p.cardsPlayedThisTurn += 1;
    state.energyLedger.push({side:side, card:id, cost:c.cost, before:before, after:p.energy});
    var chainTriggered = p.cardsPlayedThisTurn >= 2 && !!c.chain;
    state.currentTurnPlays.push({ order:p.cardsPlayedThisTurn, side:side, card:id,
      name:c.name, faction:c.faction, chainTriggered:chainTriggered });
    log(state, p.name+' 打出「'+c.name+'」（'+FACTIONS[c.faction].name+'，费用 '+c.cost+'，本回合第 '+p.cardsPlayedThisTurn+' 张）');
    if (c.type==='minion'){
      summon(state, side, c.name, c.atk, c.hp, c.keywords, c.faction);
      if (c.onPlay) resolveEffect(state, side, c.onPlay, c.name, c.faction);
    } else { resolveEffect(state, side, c.effect, c.name, c.faction); }
    if (chainTriggered && !state.winner){
      var seq = state.chainLog.length + 1;
      state.chainLog.push({seq:seq, side:side, card:id, chainKind:c.chain.kind});
      log(state, '连锁触发（第'+seq+'环）：「'+c.name+'」'+describeEffect(c.chain));
      resolveEffect(state, side, c.chain, '连锁·'+c.name, c.faction);
    }
    if (p.cardsPlayedThisTurn >= 2 && prevFaction === c.faction && !state.winner){
      state.resonanceLog.push({side:side, faction:c.faction, card:id, turn:state.turn});
      log(state, '流派共鸣「'+FACTIONS[c.faction].name+'」：'+FACTIONS[c.faction].resonance);
      if (c.faction==='mala') damageHeroTarget(state, other(side), 1, '麻辣共鸣');
      else if (c.faction==='qingtian') gainShield(state, side, 2, '清甜共鸣');
      else if (c.faction==='yanhuo'){ p.energy += 1; log(state, p.name+' 本回合费用 +1（现有 '+p.energy+'）'); }
    }
    p.lastFactionThisTurn = c.faction;
    cleanup(state); checkWinner(state);
    return {ok:true, card:id, chainTriggered:chainTriggered};
  }
  function legalAttacks(state, side){
    var p=state.players[side], foe=state.players[other(side)], out=[];
    if (state.winner || state.active!==side) return out;
    var taunts = foe.board.filter(function(m){return m.keywords.indexOf('taunt')>=0;});
    p.board.forEach(function(m){
      if (!m.canAttack || m.atk<=0) return;
      if (taunts.length) taunts.forEach(function(t){ out.push({attackerUid:m.uid, targetUid:t.uid}); });
      else {
        out.push({attackerUid:m.uid, targetUid:null});
        foe.board.forEach(function(t){ out.push({attackerUid:m.uid, targetUid:t.uid}); });
      }
    });
    return out;
  }
  function attack(state, side, attackerUid, targetUid){
    if (state.winner) return {ok:false,error:'game_over',message:'对局已经结束了。'};
    if (state.active!==side) return {ok:false,error:'not_your_turn',message:'现在不是你的回合。'};
    var legal = legalAttacks(state, side).some(function(a){return a.attackerUid===attackerUid && a.targetUid===targetUid;});
    if (!legal){
      var foe = state.players[other(side)];
      var hasTaunt = foe.board.some(function(m){return m.keywords.indexOf('taunt')>=0;});
      return {ok:false,error:'illegal_attack',
        message: hasTaunt && targetUid==null
          ? '对方有「嘲讽」随从挡在前面，必须先把它打掉，才能攻击英雄。'
          : '这个随从现在不能这样攻击（可能刚上场、已经攻击过，或目标不合法）。'};
    }
    var p=state.players[side], foe2=state.players[other(side)];
    var atk = p.board.filter(function(m){return m.uid===attackerUid;})[0];
    atk.canAttack = false;
    if (targetUid==null){
      log(state, atk.name+' 攻击敌方英雄，造成 '+atk.atk+' 点');
      damageHeroTarget(state, other(side), atk.atk, atk.name);
    } else {
      var def = foe2.board.filter(function(m){return m.uid===targetUid;})[0];
      def.hp -= atk.atk; atk.hp -= def.atk;
      log(state, atk.name+' 攻击 '+def.name+'（'+atk.atk+' 对 '+def.atk+'）');
    }
    cleanup(state); checkWinner(state);
    return {ok:true};
  }
  /* 敌方意图：按当前场面 + 对手实际手牌真实计算（不命名手牌），场面不变前提下的预计值 */
  function computeIntent(state){
    var ai = state.players.ai, pl = state.players.player;
    var nextEnergy = Math.max(0, Math.min(10, ai.maxEnergy + 1) + ai.pendingEnergyMod);
    var taunts = pl.board.filter(function(m){return m.keywords.indexOf('taunt')>=0;});
    var tauntHp = taunts.reduce(function(s,m){return s+m.hp;},0);
    var boardAtk = ai.board.reduce(function(s,m){return s+Math.max(0,m.atk);},0);
    var budget = nextEnergy, picks = [];
    var sorted = ai.hand.map(function(id){return CARD_BY_ID[id];})
      .sort(function(a,b){return cardValue(b)-cardValue(a);});
    var boardSlots = 5 - ai.board.length;
    sorted.forEach(function(c){
      if (c.cost > budget) return;
      if (c.type==='minion' && boardSlots<=0) return;
      budget -= c.cost; picks.push(c);
      if (c.type==='minion') boardSlots--;
      if (c.effect && c.effect.kind==='summonMany') boardSlots -= c.effect.count;
      if (c.onPlay && c.onPlay.kind==='summon') boardSlots--;
    });
    var directDamage = 0, chargeAtk = 0;
    picks.forEach(function(c, i){
      var eff = c.type==='minion' ? c.onPlay : c.effect;
      if (eff && eff.kind==='damageHero') directDamage += eff.amount;
      if (i>=1 && c.chain && c.chain.kind==='damageHero') directDamage += c.chain.amount;
      if (c.type==='minion' && c.keywords.indexOf('charge')>=0) chargeAtk += c.atk;
    });
    var bossDamage = state.levelInfo.bossSkill ? 1 : 0;
    var faceDamage = (taunts.length ? 0 : boardAtk + chargeAtk) + directDamage + bossDamage;
    var tendency;
    if (!picks.length) tendency = boardAtk>0 ? '靠场上随从进攻' : '大概率攒牌等待';
    else {
      var minions = picks.filter(function(c){return c.type==='minion';}).length;
      var dmg = picks.filter(function(c){
        var e=c.type==='minion'?c.onPlay:c.effect; return e && e.kind==='damageHero'; }).length;
      var drawHeal = picks.filter(function(c){
        var e=c.type==='minion'?c.onPlay:c.effect;
        return e && (e.kind==='draw'||e.kind==='healHero'||e.kind==='healShield'||e.kind==='shield'); }).length;
      if (dmg>=1 && faceDamage>=6) tendency='直伤抢血';
      else if (minions>=2) tendency='铺场压制';
      else if (drawHeal>=1 && minions===0) tendency='过牌回复';
      else tendency='出牌展开';
    }
    var lethalThreat = faceDamage >= pl.hp + pl.shield && faceDamage>0;
    var text = '下回合预计打脸 '+faceDamage+' 点'
      + '（场上攻击 '+(taunts.length?0:boardAtk)
      + (chargeAtk&&!taunts.length?' + 急送 '+chargeAtk:'')
      + (directDamage?' + 直伤 '+directDamage:'')
      + (bossDamage?' + Boss技能 '+bossDamage:'')+'）'
      + '；出牌倾向：'+tendency+'（下回合费用 '+nextEnergy+'，预计能出 '+picks.length+' 张）'
      + (taunts.length?'；你的嘲讽（共 '+tauntHp+' 血）挡住了随从打脸':'')
      + (lethalThreat?'；警告：按当前场面下回合可能被斩杀，先清场/加护盾！':'');
    return { faceDamage:faceDamage, boardAtk:boardAtk, chargeAtk:chargeAtk,
      directDamage:directDamage, bossDamage:bossDamage, nextEnergy:nextEnergy,
      playableCount:picks.length, tendency:tendency, tauntBlocked:taunts.length>0,
      tauntHp:tauntHp, lethalThreat:lethalThreat, text:text };
  }
  function canUseUltimate(state){
    return !state.winner && state.active==='player' && !state.ultimateUsed.player
      && state.players.player.hp <= ULTIMATE.threshold;
  }
  function useUltimate(state){
    if (state.winner) return {ok:false,error:'game_over',message:'对局已经结束了。'};
    if (state.ultimateUsed.player) return {ok:false,error:'ultimate_used',message:'大招每局只能用一次，这局已经用过了。'};
    if (state.players.player.hp > ULTIMATE.threshold)
      return {ok:false,error:'ultimate_locked',message:'生命降到 '+ULTIMATE.threshold+' 点或以下才能解锁大招，你现在还有 '+state.players.player.hp+' 点。'};
    if (state.active!=='player') return {ok:false,error:'not_your_turn',message:'现在不是你的回合。'};
    state.ultimateUsed.player = true;
    log(state, '大招「'+ULTIMATE.name+'」：'+ULTIMATE.text);
    state.players.ai.board.forEach(function(m){ m.hp -= 2; });
    cleanup(state);
    damageHeroTarget(state,'ai',5,ULTIMATE.name);
    if (!state.winner){
      healHeroTarget(state,'player',4,ULTIMATE.name);
      gainShield(state,'player',4,ULTIMATE.name);
      drawCards(state,'player',1);
    }
    cleanup(state); checkWinner(state);
    return {ok:true};
  }
  function draftChoices(seed){
    var rng = mulberry32(seed == null ? 1 : seed);
    return ['mala','qingtian','yanhuo'].map(function(f){
      var pool = CARDS.filter(function(c){return c.faction===f;});
      return pool[Math.floor(rng()*pool.length)].id;
    });
  }
  function applyDraftChoice(deckIds, cardId){
    if (!CARD_BY_ID[cardId]) return {ok:false,error:'no_such_card',message:'这张卡不在卡池里。'};
    return {ok:true, deck: deckIds.concat([cardId])};
  }
  function cardValue(c){ return c.type==='minion' ? (c.atk*1.2 + c.hp + (c.keywords.indexOf('taunt')>=0?1:0)) : c.cost*1.6 + 1; }
  function aiTakeTurn(state){
    var side='ai', diff=state.difficulty, guard=0, illegal=0;
    while (!state.winner && guard++ < 30){
      var plays = legalPlays(state, side);
      if (!plays.length) break;
      var pick;
      if (diff==='easy' && state._rng() < 0.5) pick = plays[Math.floor(state._rng()*plays.length)];
      else pick = plays.slice().sort(function(a,b){ return cardValue(CARD_BY_ID[b.cardId])-cardValue(CARD_BY_ID[a.cardId]); })[0];
      var r = playCard(state, side, pick.handIndex);
      if (!r.ok){ illegal++; break; }
    }
    guard=0;
    while (!state.winner && guard++ < 20){
      var atks = legalAttacks(state, side);
      if (!atks.length) break;
      var foe = state.players.player, choice = null;
      if (diff==='easy'){ choice = atks[Math.floor(state._rng()*atks.length)]; }
      else {
        var face = atks.filter(function(a){return a.targetUid==null;});
        var lethal = face.filter(function(a){
          var m=state.players.ai.board.filter(function(x){return x.uid===a.attackerUid;})[0];
          return m && m.atk >= foe.hp + foe.shield;
        })[0];
        if (lethal) choice = lethal;
        else if (diff==='hard'){
          var trades = atks.filter(function(a){
            if (a.targetUid==null) return false;
            var m=state.players.ai.board.filter(function(x){return x.uid===a.attackerUid;})[0];
            var t=foe.board.filter(function(x){return x.uid===a.targetUid;})[0];
            return m && t && m.atk>=t.hp && t.atk < m.hp;
          });
          choice = trades[0] || face[0] || atks[0];
        } else choice = face[0] || atks[0];
      }
      var r2 = attack(state, side, choice.attackerUid, choice.targetUid);
      if (!r2.ok){ illegal++; break; }
    }
    return {illegal: illegal};
  }
  function endTurn(state){
    if (state.winner) return {ok:false,error:'game_over'};
    if (state.active==='player'){
      startTurn(state,'ai');
      var r = aiTakeTurn(state);
      if (!state.winner) startTurn(state,'player');
      return {ok:true, aiIllegal:r.illegal};
    }
    startTurn(state,'player');
    return {ok:true};
  }
  function simulateGame(seed, difficulty, level){
    var s = createGame({seed:seed, difficulty:difficulty||undefined, level:level});
    var illegalTotal = 0, rounds = 0;
    while (!s.winner && rounds++ < 60){
      if (canUseUltimate(s)) useUltimate(s);
      var guard=0;
      while (!s.winner && guard++<30){
        var plays = legalPlays(s,'player'); if(!plays.length) break;
        var pick = plays.slice().sort(function(a,b){return cardValue(CARD_BY_ID[b.cardId])-cardValue(CARD_BY_ID[a.cardId]);})[0];
        if(!playCard(s,'player',pick.handIndex).ok){ illegalTotal++; break; }
      }
      guard=0;
      while (!s.winner && guard++<20){
        var atks = legalAttacks(s,'player'); if(!atks.length) break;
        var face = atks.filter(function(a){return a.targetUid==null;})[0];
        var ch = face || atks[0];
        if(!attack(s,'player',ch.attackerUid,ch.targetUid).ok){ illegalTotal++; break; }
      }
      if (s.winner) break;
      var r = endTurn(s);
      illegalTotal += (r.aiIllegal||0);
    }
    return { winner: s.winner || 'draw', rounds: rounds, illegal: illegalTotal,
      chainCount: s.chainLog.length, eventCount: s.eventLog.length,
      resonanceCount: s.resonanceLog.length, energyLedger: s.energyLedger };
  }
  var api = { CARDS:CARDS, CARD_BY_ID:CARD_BY_ID, DEFAULT_DECK:DEFAULT_DECK,
    FACTIONS:FACTIONS, LEVELS:LEVELS, EVENTS:EVENTS, ULTIMATE:ULTIMATE, SHIELD_CAP:SHIELD_CAP,
    createGame:createGame, legalPlays:legalPlays, playCard:playCard,
    legalAttacks:legalAttacks, attack:attack, endTurn:endTurn,
    aiTakeTurn:aiTakeTurn, simulateGame:simulateGame,
    whyCantPlay:whyCantPlay, previewPlay:previewPlay, computeIntent:computeIntent,
    canUseUltimate:canUseUltimate, useUltimate:useUltimate,
    draftChoices:draftChoices, applyDraftChoice:applyDraftChoice,
    applyEvent:applyEvent, applyBossSkill:applyBossSkill,
    describeEffect:describeEffect, damageHeroTarget:damageHeroTarget, cardValue:cardValue };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.CardEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
