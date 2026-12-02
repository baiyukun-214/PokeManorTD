import type { BuildingId, DisplayMeta, SkinBundleId, Tier } from './types';

const PROTO_UNITS: Readonly<Record<string, readonly [string, string, string]>> = {
  charmander: ['小火龙', '火恐龙', '喷火龙'],
  vulpix: ['六尾', '九尾', '圣焰九尾'],
  growlithe: ['卡蒂狗', '风速狗', '苍炎风速狗'],
  pikachu: ['皮卡丘', '雷丘', '极巨雷丘'],
  magnemite: ['小磁怪', '三合一磁怪', '自爆磁怪'],
  mareep: ['咩利羊', '茸茸羊', '电龙'],
  bulbasaur: ['妙蛙种子', '妙蛙草', '妙蛙花'],
  ekans: ['阿柏蛇', '阿柏怪', '暗影蛟'],
  oddish: ['走路草', '臭臭花', '霸王花'],
  squirtle: ['杰尼龟', '卡咪龟', '水箭龟'],
  lapras: ['拉普拉斯', '极冰拉普拉斯', '沧海乘龙'],
  spheal: ['海豹球', '海魔狮', '帝牙海狮'],
  slime_leaf: ['绿毛虫', '绿毛虫', '绿毛虫'],
  bat_shadow: ['超音蝠', '大嘴蝠', '叉字蝠'],
  golem_rock: ['小拳石', '隆隆石', '隆隆岩'],
  imp_ember: ['戴鲁比', '黑鲁加', '黑鲁加'],
  boss_viper: ['暗影阿柏怪', '暗影阿柏怪', '暗影阿柏怪'],
  boss_drake: ['狂暴化石翼龙', '狂暴化石翼龙', '狂暴化石翼龙'],
};

const ORIGINAL_UNITS: Readonly<Record<string, readonly [string, string, string]>> = {
  charmander: ['火星獭', '熔尾豺', '炽焰麒麟'],
  vulpix: ['赤焰狐', '灵尾火狐', '九阳天狐'],
  growlithe: ['炎爪犬', '赤鬃狮', '焚天猊'],
  pikachu: ['静电鼠', '鸣雷兽', '苍穹雷鹰'],
  magnemite: ['浮磁灵', '三相磁核', '天枢雷仪'],
  mareep: ['云絮羊', '雷角羚', '九霄电龙'],
  bulbasaur: ['芽芽团', '藤蔓狐', '苍翠树灵'],
  ekans: ['青竹灵', '蚀毒蟒', '玄冥碧蛇'],
  oddish: ['露珠芽', '幽香花灵', '百草花仙'],
  squirtle: ['泡泡贝', '潮汐鼬', '沧澜龟尊'],
  lapras: ['玄水鲸', '冰澜龙龟', '沧溟乘龙'],
  spheal: ['霜球豹', '寒牙狮', '极光海王'],
  slime_leaf: ['迷雾叶怪', '迷雾叶怪', '迷雾叶怪'],
  bat_shadow: ['暗翼妖', '夜影魔蝠', '夜影魔蝠'],
  golem_rock: ['玄岩傀儡', '玄岩傀儡', '玄岩傀儡'],
  imp_ember: ['火棘小鬼', '火棘魔将', '火棘魔将'],
  boss_viper: ['毒瘴妖王', '毒瘴妖王', '毒瘴妖王'],
  boss_drake: ['赤炎龙皇', '赤炎龙皇', '赤炎龙皇'],
};

const PROTO_BUILDINGS: Readonly<Record<BuildingId, readonly [string, string, string]>> = {
  center: ['帐篷营地', '精灵中心', '璀璨精灵圣殿'],
  farm: ['荒地果苗', '树果庄园', '世界树果园'],
  mine: ['露天晶矿', '轨道矿井', '晶脉深井'],
  workshop: ['木造作坊', '齿轮工坊', '大师炼造阁'],
  dojo: ['木桩空地', '武道擂台', '御龙演武场'],
  altar: ['碎石祭台', '符文祭坛', '星辰观星殿'],
};

const ORIGINAL_BUILDINGS: Readonly<Record<BuildingId, readonly [string, string, string]>> = {
  center: ['破旧草庐', '聚灵仙府', '造化天宫'],
  farm: ['开垦灵田', '百草药圃', '蓬莱仙园'],
  mine: ['采石坑道', '灵石矿脉', '玄晶秘窟'],
  workshop: ['炼器火炉', '水车天工坊', '造化炼宝阁'],
  dojo: ['演武石坪', '剑心试炼台', '凌霄战神殿'],
  altar: ['古朴阵盘', '八卦星台', '太虚观星台'],
};

const PROTO_RANKS = ['新人训练家', '道馆挑战者', '精英训练家', '联盟天王', '冠军大师'];
const ORIGINAL_RANKS = ['炼气初期', '筑基宗主', '金丹真人', '元婴老祖', '渡劫飞升'];

export function resolveUnitDisplay(defId: string, tier: Tier, skin: SkinBundleId): DisplayMeta {
  const table = skin === 'proto-pokemon' ? PROTO_UNITS : ORIGINAL_UNITS;
  const names = table[defId] ?? [defId, defId, defId];
  const idx = Math.max(0, Math.min(2, tier - 1));
  return {
    name: names[idx],
    subtitle: `${tier}阶形态`,
    iconKey: `${skin}/units/${defId}_t${tier}`,
    spineKey: `${skin}/spine/${defId}_t${tier}`,
  };
}

export function resolveBuildingDisplay(id: BuildingId, level: number, skin: SkinBundleId): DisplayMeta {
  const table = skin === 'proto-pokemon' ? PROTO_BUILDINGS : ORIGINAL_BUILDINGS;
  const names = table[id];
  const idx = Math.max(0, Math.min(2, (level || 1) - 1));
  return {
    name: names[idx],
    subtitle: level > 0 ? `Lv.${level}` : '待修复建造',
    iconKey: `${skin}/buildings/${id}_lv${Math.max(1, level)}`,
    spineKey: `${skin}/buildings/spine_${id}`,
  };
}

export function resolveRankTitle(rank: number, skin: SkinBundleId): string {
  const list = skin === 'proto-pokemon' ? PROTO_RANKS : ORIGINAL_RANKS;
  return list[Math.max(0, Math.min(list.length - 1, rank - 1))];
}

/** 携带物显示名（原代码缺失；命名见 ART_BRIEF §5.3） */
const RELIC_NAMES: Readonly<Record<SkinBundleId, Readonly<Record<string, string>>>> = {
  'proto-pokemon': {
    charcoal: '木炭', 'fire-stone': '火之石', magnet: '磁铁', 'scope-lens': '焦点镜',
    'miracle-seed': '奇迹种子', 'toxic-orb': '剧毒宝珠', 'mystic-water': '神秘水滴', leftovers: '剩饭',
    'lucky-egg': '幸运蛋', 'quick-claw': '先制之爪', 'focus-band': '气势头带', 'shell-bell': '贝壳铃铛',
  },
  'original-xianfu': {
    charcoal: '离火炭', 'fire-stone': '朱焰石', magnet: '引雷磁石', 'scope-lens': '锐目天镜',
    'miracle-seed': '青木灵种', 'toxic-orb': '蚀毒珠', 'mystic-water': '沧澜水滴', leftovers: '养元丹',
    'lucky-egg': '福缘蛋', 'quick-claw': '疾风爪', 'focus-band': '凝神带', 'shell-bell': '回魂铃',
  },
};

/** 携带物图标：<skin>/relics/<defId>（静态，无 Spine，spineKey 为空串） */
export function resolveRelicDisplay(defId: string, skin: SkinBundleId): DisplayMeta {
  return {
    name: RELIC_NAMES[skin][defId] ?? defId,
    subtitle: '携带物',
    iconKey: `${skin}/relics/${defId}`,
    spineKey: '',
  };
}

/** 训练家（原创皮：庄园主人·修士）：沿用 units / spine 命名空间，零改动接入 */
export function resolveTrainerDisplay(skin: SkinBundleId): DisplayMeta {
  return {
    name: skin === 'proto-pokemon' ? '训练家' : '庄园主人',
    subtitle: '主角',
    iconKey: `${skin}/units/trainer_t1`,
    spineKey: `${skin}/spine/trainer_t1`,
  };
}

/** 段位徽章：<skin>/ranks/rank_<1..5> */
export function resolveRankEmblem(rank: number, skin: SkinBundleId): DisplayMeta {
  const r = Math.max(1, Math.min(PROTO_RANKS.length, rank));
  return { name: resolveRankTitle(r, skin), subtitle: `段位 ${r}`, iconKey: `${skin}/ranks/rank_${r}`, spineKey: '' };
}

/** 天赋卡面：皮肤无关，common/talents/<talentId> */
export function resolveTalentDisplay(talentId: string): DisplayMeta {
  return { name: talentId, subtitle: '神通', iconKey: `common/talents/${talentId}`, spineKey: '' };
}
