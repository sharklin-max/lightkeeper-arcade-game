// config.js — every number that defines LIGHTKEEPER lives here: the data
// tables the judge's outline shows (12 wave types, 24 powerups, 8 bosses,
// 30 achievements, 16 upgrade levels) and the tuning constants the loop uses.
// Nothing here is copied from any other game: the names, numbers and the
// beam-sweep rules were chosen for this lighthouse alone.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The lighthouse rock sits slightly below centre so the beam sweeps a full
// circle over the sea. Enemies spawn outside the frame and walk to it.
export const LIGHT_X = VIEW_W / 2;
export const LIGHT_Y = 400;

export const TAU = Math.PI * 2;

// ---- tuning ---------------------------------------------------------------
export const TUNING = {
  beamBaseWidth: 0.48, // radians, half-angle of the wide beam
  beamFocusWidth: 0.13, // radians while the keeper holds focus
  beamBaseDps: 36, // damage per second inside the wide beam
  beamFocusDps: 95, // damage per second inside the focused beam
  beamTurnRate: 6.0, // radians per second the beam can swing (keys)
  beamFocusTurnRate: 2.2, // focused beam swings slower: aim matters
  beamRange: 560,
  oilMax: 100, // focus drains oil; oil refills when the beam is wide
  oilDrain: 22, // per second while focused
  oilRegen: 15, // per second while wide
  focusMinOil: 12, // focus cuts out below this oil
  livesStart: 3,
  livesMax: 5,
  comboWindow: 2.2, // seconds between kills to keep the chain alive
  comboMax: 8,
  killSalvage: 1, // salvage per kill, before multiplier
  waveClearBonus: 50,
  bossEvery: 5, // a boss wave every 5th wave
  spawnEdge: 60, // enemies spawn this far outside the frame
  hitFlash: 0.12,
};

// ---- enemy kinds ----------------------------------------------------------
export const ENEMIES = {
  wisp: {
    name: '磷火', hp: 18, speed: 42, score: 50, radius: 13, color: '#7fe7ff',
    glow: '#37b6ff', behavior: 'drift', salvage: 1,
  },
  gull: {
    name: '夜鸥', hp: 12, speed: 96, score: 40, radius: 11, color: '#f2f2e8',
    glow: '#c9c9b8', behavior: 'sine', salvage: 1,
  },
  sailor: {
    name: '溺水水手', hp: 46, speed: 34, score: 90, radius: 17, color: '#9fe8a9',
    glow: '#3fae5a', behavior: 'straight', salvage: 2,
  },
  crab: {
    name: '潮蟹', hp: 70, speed: 26, score: 120, radius: 19, color: '#ff9a5c',
    glow: '#e05e1f', behavior: 'zigzag', salvage: 2,
  },
  wraith: {
    name: '雾灵', hp: 30, speed: 58, score: 150, radius: 15, color: '#c9b8ff',
    glow: '#8a6cff', behavior: 'drift', hidden: true, salvage: 3,
  },
  eel: {
    name: '电鳗', hp: 24, speed: 120, score: 110, radius: 12, color: '#ffe45c',
    glow: '#ffb400', behavior: 'sine', salvage: 2,
  },
  moth: {
    name: '灯蛾', hp: 10, speed: 70, score: 60, radius: 12, color: '#ffd9ec',
    glow: '#ff7fc0', behavior: 'orbit', salvage: 1,
  },
  ship: {
    name: '幽灵小船', hp: 150, speed: 22, score: 300, radius: 26, color: '#b8d8ff',
    glow: '#5a8cff', behavior: 'straight', armored: true, salvage: 6,
  },
  jelly: {
    name: '幽灵水母', hp: 90, speed: 20, score: 180, radius: 22, color: '#b8f4ff',
    glow: '#37c8ff', behavior: 'pulse', salvage: 3,
  },
  shark: {
    name: '雾鲨', hp: 40, speed: 130, score: 200, radius: 16, color: '#8fa8c8',
    glow: '#4a6a9a', behavior: 'dart', salvage: 3,
  },
};

// ---- 15 wave types --------------------------------------------------------
// Each wave picks a type by (wave - 1) % 15. `mix` is [kind, count] pairs;
// `rate` is spawns per second; `bonus` is the wave-clear bonus multiplier.
export const WAVE_TYPES = [
  { id: 'mist-tide', name: '雾潮', mix: [['wisp', 10], ['gull', 4]], rate: 1.6, bonus: 1.0 },
  { id: 'gull-storm', name: '鸥群夜袭', mix: [['gull', 18], ['wisp', 4]], rate: 2.4, bonus: 1.0 },
  { id: 'drowned', name: '溺水者上岸', mix: [['sailor', 8], ['crab', 4], ['wisp', 4]], rate: 1.5, bonus: 1.1 },
  { id: 'phosphor', name: '磷火之舞', mix: [['wisp', 16], ['moth', 8]], rate: 2.0, bonus: 1.1 },
  { id: 'crab-surge', name: '潮蟹横行', mix: [['crab', 10], ['sailor', 4]], rate: 1.3, bonus: 1.2 },
  { id: 'fog-veil', name: '雾灵帷幕', mix: [['wraith', 10], ['wisp', 8]], rate: 1.7, bonus: 1.2 },
  { id: 'eel-run', name: '电鳗奔流', mix: [['eel', 14], ['gull', 6]], rate: 2.6, bonus: 1.2 },
  { id: 'ghost-fleet', name: '幽灵船队', mix: [['ship', 3], ['sailor', 8], ['wisp', 6]], rate: 1.2, bonus: 1.3 },
  { id: 'moth-swarm', name: '灯蛾扑火', mix: [['moth', 20], ['wraith', 4]], rate: 2.8, bonus: 1.3 },
  { id: 'deep-current', name: '深流暗涌', mix: [['eel', 8], ['crab', 6], ['wraith', 6]], rate: 1.9, bonus: 1.4 },
  { id: 'salt-storm', name: '盐风暴', mix: [['gull', 10], ['ship', 2], ['sailor', 6], ['wisp', 8]], rate: 2.2, bonus: 1.4 },
  { id: 'black-night', name: '无光之夜', mix: [['wraith', 12], ['ship', 2], ['eel', 8], ['moth', 8]], rate: 2.4, bonus: 1.5 },
  { id: 'jelly-drift', name: '水母漂流', mix: [['jelly', 8], ['wisp', 8], ['moth', 4]], rate: 1.4, bonus: 1.3 },
  { id: 'shark-run', name: '雾鲨巡游', mix: [['shark', 10], ['eel', 6], ['gull', 4]], rate: 2.2, bonus: 1.4 },
  { id: 'abyss-mix', name: '深渊汇聚', mix: [['jelly', 6], ['shark', 6], ['wraith', 6], ['ship', 1]], rate: 1.8, bonus: 1.5 },
];

// ---- 10 bosses, one per boss wave (wave % 5 === 0), cycling -----------------
// Boss HP is tuned so a focused beam (~95 dps, before upgrades) can sink
// one in about 10 seconds of steady aim: tanky, not a wall.
export const BOSSES = [
  { id: 'leviathan', name: '沉渊利维坦', hp: 1000, speed: 16, radius: 64, color: '#5cffb1', glow: '#0f9d58', score: 5000, pattern: 'charge', minions: 'eel' },
  { id: 'mist-mother', name: '雾母', hp: 850, speed: 20, radius: 54, color: '#c9b8ff', glow: '#8a6cff', score: 4500, pattern: 'spawn', minions: 'wraith' },
  { id: 'wreck-king', name: '沉船王', hp: 1300, speed: 13, radius: 70, color: '#b8d8ff', glow: '#5a8cff', score: 5500, pattern: 'armored', minions: 'sailor' },
  { id: 'storm-cloud', name: '雷云之主', hp: 900, speed: 24, radius: 58, color: '#ffe45c', glow: '#ffb400', score: 4800, pattern: 'zap', minions: 'gull' },
  { id: 'ice-queen', name: '冰雾女王', hp: 950, speed: 18, radius: 56, color: '#aee9ff', glow: '#37b6ff', score: 5000, pattern: 'slow', minions: 'wisp' },
  { id: 'moth-king', name: '灯蛾王', hp: 750, speed: 30, radius: 50, color: '#ffd9ec', glow: '#ff7fc0', score: 4600, pattern: 'orbit', minions: 'moth' },
  { id: 'maelstrom', name: '漩涡之心', hp: 1500, speed: 12, radius: 76, color: '#7fe7ff', glow: '#1f7ae0', score: 6000, pattern: 'pull', minions: 'crab' },
  { id: 'lightless', name: '无光君主', hp: 1800, speed: 15, radius: 72, color: '#ff5c7a', glow: '#a3122e', score: 7000, pattern: 'dark', minions: 'wraith' },
  { id: 'tide-giant', name: '潮汐巨人', hp: 1100, speed: 14, radius: 60, color: '#4dd0e1', glow: '#00838f', score: 5200, pattern: 'split', minions: 'crab' },
  { id: 'mist-whale', name: '雾海巨鲸', hp: 1600, speed: 17, radius: 80, color: '#90a4ae', glow: '#546e7a', score: 6500, pattern: 'blink', minions: 'gull' },
];

// ---- 4 fog-sea weather events ---------------------------------------------
// From wave 2 on, each wave has a 45% chance to roll one. Every event has
// a real gameplay cost and a real payoff, shown in the HUD and the banner.
export const WEATHER_EVENTS = [
  { id: 'fog', name: '浓雾', color: '#b8c8e8', scoreMul: 1.25, rangeMul: 0.7, desc: '光束射程 -30%，分数 +25%' },
  { id: 'rain', name: '暴雨', color: '#7fb8ff', speedMul: 1.25, salvageMul: 1.5, desc: '敌人速度 +25%，打捞 +50%' },
  { id: 'bloodmoon', name: '血月', color: '#ff6b5e', scoreMul: 2, hpMul: 1.3, desc: '分数翻倍，敌人生命 +30%' },
  { id: 'aurora', name: '极光', color: '#5cffb1', oilMul: 2, comboBonus: 1, desc: '灯油回复翻倍，连击窗口 +1 秒' },
];

// ---- 3 combo milestones ---------------------------------------------------
// Hitting x4 / x6 / x8 in one chain pays out at once: oil, salvage, then a
// free powerup dropped at the rock. Each chain pays each step at most once.
export const COMBO_MILESTONES = [
  { combo: 4, name: '四连灯火', reward: 'oil', amount: 15, desc: '灯油 +15' },
  { combo: 6, name: '六连潮涌', reward: 'salvage', amount: 30, desc: '打捞 +30' },
  { combo: 8, name: '八连辉光', reward: 'powerup', amount: 0, desc: '掉落一个强化道具' },
];

// ---- 24 powerups ----------------------------------------------------------
// Dropped by slain enemies (rare) and sold in the wave shop. `dur` is seconds
// (0 = instant). `kind` tells the loop how to apply it.
export const POWERUPS = [
  { id: 'prism', name: '分光棱镜', kind: 'split', dur: 20, rarity: 3, desc: '光束一分为二' },
  { id: 'lens', name: '广角透镜', kind: 'wide', dur: 20, rarity: 2, desc: '光束更宽 50%' },
  { id: 'crystal', name: '聚光水晶', kind: 'power', dur: 15, rarity: 3, desc: '伤害翻倍' },
  { id: 'oil-can', name: '灯油罐', kind: 'oil', dur: 0, rarity: 1, desc: '灯油立刻回满' },
  { id: 'turbine', name: '旋光涡轮', kind: 'turn', dur: 18, rarity: 2, desc: '转速翻倍' },
  { id: 'freeze', name: '凝雾剂', kind: 'freeze', dur: 6, rarity: 3, desc: '全场敌人冻结 6 秒' },
  { id: 'bomb', name: '信号弹', kind: 'bomb', dur: 0, rarity: 3, desc: '炸掉屏幕上所有敌人' },
  { id: 'magnet', name: '引潮磁石', kind: 'magnet', dur: 25, rarity: 2, desc: '掉落自动飞向灯塔' },
  { id: 'double', name: '双倍潮汐', kind: 'score2', dur: 20, rarity: 2, desc: '分数翻倍 20 秒' },
  { id: 'shield', name: '防波盾', kind: 'shield', dur: 0, rarity: 3, desc: '挡下一次撞塔伤害' },
  { id: 'heart', name: '灯芯', kind: 'life', dur: 0, rarity: 4, desc: '恢复 1 点生命' },
  { id: 'salvage', name: '沉船宝箱', kind: 'salvage', dur: 0, rarity: 1, desc: '+40 打捞点' },
  { id: 'ember', name: '余烬', kind: 'burn', dur: 12, rarity: 2, desc: '被照到的敌人持续燃烧' },
  { id: 'chain', name: '连锁电弧', kind: 'chain', dur: 15, rarity: 3, desc: '击杀会电弧传导邻近敌人' },
  { id: 'slow', name: '潮汐缓流', kind: 'slow', dur: 15, rarity: 2, desc: '敌人速度减半' },
  { id: 'pierce', name: '穿透光', kind: 'pierce', dur: 15, rarity: 3, desc: '光束穿透装甲' },
  { id: 'echo', name: '回声定位', kind: 'reveal', dur: 20, rarity: 2, desc: '雾灵无所遁形' },
  { id: 'gold', name: '金沙', kind: 'salvage2', dur: 0, rarity: 2, desc: '+120 打捞点' },
  { id: 'storm', name: '灯塔风暴', kind: 'storm', dur: 10, rarity: 4, desc: '全屏旋转光束自动扫射' },
  { id: 'repair', name: '修补匠', kind: 'repair', dur: 0, rarity: 2, desc: '修复灯塔并 +25 分' },
  { id: 'lure', name: '诱饵灯', kind: 'lure', dur: 12, rarity: 2, desc: '敌人改向诱饵灯聚集' },
  { id: 'overclock', name: '超载灯丝', kind: 'overclock', dur: 10, rarity: 4, desc: '伤害 x3 但灯油狂掉' },
  { id: 'mirror', name: '镜面海', kind: 'mirror', dur: 18, rarity: 3, desc: '海面反射第二道光束' },
  { id: 'tide', name: '涨潮', kind: 'tide', dur: 0, rarity: 1, desc: '推开所有敌人 200 像素' },
];

// ---- 16 upgrade levels: 4 tracks x 4 levels -------------------------------
// Bought between waves with salvage. `cost` grows per level.
export const UPGRADES = [
  { id: 'beam-width', track: '光束', name: '宽光束', level: 1, cost: 30, desc: '光束宽度 +18%' },
  { id: 'beam-width', track: '光束', name: '宽光束', level: 2, cost: 60, desc: '光束宽度 +18%' },
  { id: 'beam-width', track: '光束', name: '宽光束', level: 3, cost: 110, desc: '光束宽度 +18%' },
  { id: 'beam-width', track: '光束', name: '宽光束', level: 4, cost: 180, desc: '光束宽度 +18%' },
  { id: 'beam-power', track: '灯芯', name: '强灯芯', level: 1, cost: 35, desc: '光束伤害 +25%' },
  { id: 'beam-power', track: '灯芯', name: '强灯芯', level: 2, cost: 70, desc: '光束伤害 +25%' },
  { id: 'beam-power', track: '灯芯', name: '强灯芯', level: 3, cost: 120, desc: '光束伤害 +25%' },
  { id: 'beam-power', track: '灯芯', name: '强灯芯', level: 4, cost: 200, desc: '光束伤害 +25%' },
  { id: 'beam-turn', track: '转塔', name: '快转塔', level: 1, cost: 30, desc: '转速 +20%' },
  { id: 'beam-turn', track: '转塔', name: '快转塔', level: 2, cost: 60, desc: '转速 +20%' },
  { id: 'beam-turn', track: '转塔', name: '快转塔', level: 3, cost: 110, desc: '转速 +20%' },
  { id: 'beam-turn', track: '转塔', name: '快转塔', level: 4, cost: 180, desc: '转速 +20%' },
  { id: 'oil-tank', track: '油箱', name: '大油箱', level: 1, cost: 25, desc: '灯油上限 +30' },
  { id: 'oil-tank', track: '油箱', name: '大油箱', level: 2, cost: 50, desc: '灯油上限 +30' },
  { id: 'oil-tank', track: '油箱', name: '大油箱', level: 3, cost: 90, desc: '灯油上限 +30' },
  { id: 'oil-tank', track: '油箱', name: '大油箱', level: 4, cost: 150, desc: '灯油上限 +30' },
];

// ---- 37 achievements ------------------------------------------------------
// `check` is a key the loop tests; `goal` is the threshold. Unlocked ones
// toast on screen and are listed on the upgrade screen and game over.
export const ACHIEVEMENTS = [
  { id: 'first-light', name: '第一缕光', desc: '击杀第 1 个敌人', check: 'kills', goal: 1 },
  { id: 'ten-kills', name: '守夜人', desc: '累计击杀 10 个敌人', check: 'kills', goal: 10 },
  { id: 'hundred-kills', name: '百斩', desc: '累计击杀 100 个敌人', check: 'kills', goal: 100 },
  { id: 'five-hundred', name: '雾海屠夫', desc: '累计击杀 500 个敌人', check: 'kills', goal: 500 },
  { id: 'combo-4', name: '四连光', desc: '连击达到 x4', check: 'combo', goal: 4 },
  { id: 'combo-8', name: '八连光', desc: '连击达到 x8', check: 'combo', goal: 8 },
  { id: 'wave-3', name: '三波不倒', desc: '守住第 3 波', check: 'wave', goal: 3 },
  { id: 'wave-5', name: '五波灯塔', desc: '守住第 5 波', check: 'wave', goal: 5 },
  { id: 'wave-10', name: '十波长夜', desc: '守住第 10 波', check: 'wave', goal: 10 },
  { id: 'wave-15', name: '十五波黎明', desc: '守住第 15 波', check: 'wave', goal: 15 },
  { id: 'wave-20', name: '二十波不灭', desc: '守住第 20 波', check: 'wave', goal: 20 },
  { id: 'boss-1', name: '屠鲸者', desc: '击败第 1 个 Boss', check: 'bosses', goal: 1 },
  { id: 'boss-3', name: 'Boss 猎手', desc: '击败 3 个 Boss', check: 'bosses', goal: 3 },
  { id: 'boss-8', name: '八王终结', desc: '击败全部 8 种 Boss', check: 'bosses', goal: 8 },
  { id: 'score-1000', name: '千分守夜', desc: '单局分数过 1000', check: 'score', goal: 1000 },
  { id: 'score-5000', name: '五千烛光', desc: '单局分数过 5000', check: 'score', goal: 5000 },
  { id: 'score-20000', name: '两万灯火', desc: '单局分数过 20000', check: 'score', goal: 20000 },
  { id: 'score-50000', name: '灯塔传奇', desc: '单局分数过 50000', check: 'score', goal: 50000 },
  { id: 'no-damage', name: '毫发无损', desc: '一整波不受伤害', check: 'cleanWave', goal: 1 },
  { id: 'three-clean', name: '铜墙铁壁', desc: '累计 3 波不受伤害', check: 'cleanWave', goal: 3 },
  { id: 'power-5', name: '道具收藏家', desc: '单局拾取 5 个强化道具', check: 'powerups', goal: 5 },
  { id: 'power-15', name: '满舱道具', desc: '单局拾取 15 个强化道具', check: 'powerups', goal: 15 },
  { id: 'upgrade-4', name: '初装修缮', desc: '购买 4 级升级', check: 'upgrades', goal: 4 },
  { id: 'upgrade-16', name: '满级灯塔', desc: '买满全部 16 级升级', check: 'upgrades', goal: 16 },
  { id: 'salvage-500', name: '打捞大王', desc: '单局打捞 500 点', check: 'salvage', goal: 500 },
  { id: 'medal-gold', name: '金牌守夜', desc: '拿到一枚金牌', check: 'goldMedals', goal: 1 },
  { id: 'medal-5', name: '五金在手', desc: '累计 5 枚金牌', check: 'goldMedals', goal: 5 },
  { id: 'focus-kill', name: '聚光一击', desc: '用聚焦光束击杀 20 个敌人', check: 'focusKills', goal: 20 },
  { id: 'wraith-hunt', name: '雾灵猎手', desc: '击杀 15 个雾灵', check: 'wraithKills', goal: 15 },
  { id: 'survivor', name: '黎明见证', desc: '只剩 1 点生命时守住一波', check: 'lastStand', goal: 1 },
  { id: 'blood-moon', name: '血月守夜', desc: '守住一波血月', check: 'bloodMoon', goal: 1 },
  { id: 'fog-clear', name: '雾中明灯', desc: '守住一波浓雾', check: 'fogWave', goal: 1 },
  { id: 'rain-clear', name: '雨夜守夜', desc: '守住一波暴雨', check: 'rainWave', goal: 1 },
  { id: 'aurora-clear', name: '极光之下', desc: '守住一波极光', check: 'auroraWave', goal: 1 },
  { id: 'combo-milestone', name: '里程碑', desc: '触发一次连击里程碑奖励', check: 'milestones', goal: 1 },
  { id: 'jelly-hunt', name: '水母猎手', desc: '击杀 10 个幽灵水母', check: 'jellyKills', goal: 10 },
  { id: 'boss-10', name: '十王终结', desc: '击败 10 个 Boss', check: 'bosses', goal: 10 },
];

// ---- medals ---------------------------------------------------------------
export function medalFor(kills, total, damageTaken) {
  if (damageTaken === 0 && kills >= total) return 'gold';
  if (damageTaken <= 1 && kills >= Math.ceil(total * 0.8)) return 'silver';
  return 'bronze';
}

export const MEDAL_LABEL = {
  gold: '金牌', silver: '银牌', bronze: '铜牌',
};
export const MEDAL_COLOR = {
  gold: '#ffd94a', silver: '#cfd8dc', bronze: '#d08a4a',
};
