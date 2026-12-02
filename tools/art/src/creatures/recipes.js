// 物种配方：键 = <defId>_t<n>（与清单 key 末段一致）。
// 三阶共享主色系 + 家族纹样，气质递进（可爱 → 灵动 → 威严），三阶加 aura/halo/crown/wings。
const FIRE1 = { main: '#ff9f5a', accent: '#ff6a3d', belly: '#fff0d6', inner: '#ffc9a8', iris: '#ffb347' };
const FIRE2 = { main: '#f07a3a', accent: '#ff4d2e', belly: '#ffe6c8', inner: '#ffb59a', iris: '#ff9a3d' };
const FIRE3 = { main: '#e8552a', accent: '#ffcf3f', belly: '#ffe9b8', inner: '#ffb59a', iris: '#ffd23f', wing: '#ffb347' };
const ELEC = { main: '#ffe066', accent: '#ff7a3d', belly: '#fff6c8', inner: '#ffb59a', iris: '#ff9a3d' };
const GRASS = { main: '#9be08a', accent: '#5cc96b', belly: '#eaffdc', inner: '#c5f0c0', iris: '#3fa88c', leaf: '#5cc96b' };
const WATER = { main: '#7fd1ff', accent: '#4fa8ff', belly: '#ffffff', inner: '#c5e8ff', iris: '#2f6fd6' };
const ICE = { main: '#a8e8ff', accent: '#4fa8ff', belly: '#ffffff', inner: '#c5e8ff', iris: '#2f6fd6' };
const FLAME = { kind: 'flame', color: '#ffd23f' };
const SPARK = { kind: 'spark', color: '#ff7a3d' };

export function buildRecipes() {
  const R = {};

  // ───── 焰火爆燃流 ─────
  R.charmander_t1 = { plan: 'quadruped', bodyW: 50, bodyH: 44, bodyY: 28, headR: 32, neckX: 0.2, neckY: 0.4, legW: 10, palette: FIRE1, ear: { type: 'round', s: 13 }, tail: { type: 'flame', s: 20 }, mark: FLAME };
  R.charmander_t2 = { plan: 'quadruped', bodyW: 64, bodyH: 48, bodyY: 34, headR: 30, neckX: 0.24, legW: 10, palette: FIRE2, ear: { type: 'pointy', s: 17 }, tail: { type: 'flame', s: 28 }, ruff: '#ffe4c4', mark: FLAME, bodyPattern: 'stripes', patternColor: 'rgba(170,55,20,0.4)' };
  R.charmander_t3 = { plan: 'quadruped', bodyW: 80, bodyH: 60, bodyY: 42, headR: 34, neckX: 0.2, legW: 13, palette: FIRE3, ear: { type: 'horn', s: 18, color: '#f6e3b0' }, tail: { type: 'flame', s: 36 }, ruff: '#ffd98a', mark: FLAME, bodyPattern: 'scales', patternColor: 'rgba(255,225,130,0.5)', extras: ['wings', 'aura'], wingS: 44, wingColor: '#ffb347', auraColor: '#ff7a3d' };

  R.vulpix_t1 = { plan: 'quadruped', bodyW: 50, bodyH: 44, bodyY: 28, headR: 32, neckX: 0.2, legW: 10, palette: { main: '#ff8a5a', accent: '#ff4d2e', belly: '#fff0d6', inner: '#ffc9a8', iris: '#ffb347' }, ear: { type: 'pointy', s: 18 }, tail: { type: 'foxy', s: 24 }, mark: FLAME };
  R.vulpix_t2 = { plan: 'quadruped', bodyW: 62, bodyH: 48, bodyY: 34, headR: 30, neckX: 0.24, legW: 10, palette: { main: '#f0703a', accent: '#ffd23f', belly: '#ffe6c8', inner: '#ffb59a', iris: '#ff9a3d', tip: '#ffd23f' }, ear: { type: 'pointy', s: 21 }, tail: { type: 'foxy', s: 34 }, ruff: '#ffe4c4', mark: FLAME };
  R.vulpix_t3 = { plan: 'quadruped', bodyW: 76, bodyH: 58, bodyY: 40, headR: 33, neckX: 0.2, legW: 13, palette: { main: '#e8552a', accent: '#ffd23f', belly: '#fff0d6', inner: '#ffb59a', iris: '#ffd23f', tip: '#ffd23f' }, ear: { type: 'pointy', s: 23 }, tail: { type: 'foxy', s: 32, fan: [-0.62, -0.32, 0, 0.32, 0.62] }, ruff: '#ffd98a', mark: FLAME, bodyPattern: 'stripes', patternColor: 'rgba(255,210,63,0.5)', extras: ['halo', 'aura'], haloColor: '#ffcf3f', auraColor: '#ff7a3d' };

  R.growlithe_t1 = { plan: 'quadruped', bodyW: 54, bodyH: 46, bodyY: 30, headR: 32, neckX: 0.22, legW: 10, palette: FIRE1, ear: { type: 'pointy', s: 16 }, tail: { type: 'puff', s: 16 }, mark: FLAME, bodyPattern: 'stripes', patternColor: 'rgba(230,90,40,0.5)' };
  R.growlithe_t2 = { plan: 'quadruped', bodyW: 70, bodyH: 54, bodyY: 36, headR: 31, neckX: 0.22, legW: 11, palette: { main: '#f08a3a', accent: '#ffb347', belly: '#ffe6c8', inner: '#ffb59a', iris: '#ff9a3d', tip: '#ffb347' }, ear: { type: 'round', s: 12 }, tail: { type: 'thin', s: 28, wide: 0.2, tuft: 0.38 }, ruff: '#ffb347', mark: FLAME, bodyPattern: 'spots', patternColor: 'rgba(200,90,30,0.35)' };
  R.growlithe_t3 = { plan: 'quadruped', bodyW: 84, bodyH: 64, bodyY: 44, headR: 34, neckX: 0.2, legW: 14, palette: { main: '#e0552a', accent: '#ffcf3f', belly: '#ffe9b8', inner: '#ffb59a', iris: '#ffd23f', wing: '#ffb347', tip: '#ffcf3f' }, ear: { type: 'horn', s: 19, color: '#f6e3b0' }, tail: { type: 'flame', s: 36 }, ruff: '#ffd98a', mark: FLAME, bodyPattern: 'scales', patternColor: 'rgba(255,225,130,0.5)', extras: ['wings', 'aura'], wingType: 'feather', wingS: 46, wingColor: '#ffb347', auraColor: '#ff7a3d' };

  // ───── 苍穹雷链流 ─────
  R.pikachu_t1 = { plan: 'quadruped', bodyW: 50, bodyH: 44, bodyY: 28, headR: 32, neckX: 0.2, legW: 10, palette: ELEC, ear: { type: 'long', s: 20 }, tail: { type: 'bolt', s: 22, color: '#ff7a3d' }, mark: SPARK, bodyPattern: 'stripes', patternColor: 'rgba(190,100,20,0.45)' };
  R.pikachu_t2 = { plan: 'quadruped', bodyW: 66, bodyH: 50, bodyY: 34, headR: 31, neckX: 0.24, legW: 10, palette: { main: '#ffd23f', accent: '#ff7a3d', belly: '#fff6c8', inner: '#ffb59a', iris: '#ff5a3d' }, ear: { type: 'pointy', s: 21 }, tail: { type: 'bolt', s: 32, color: '#ffd23f' }, ruff: '#fff6c8', mark: { kind: 'spark', color: '#ff5a3d' }, bodyPattern: 'stripes', patternColor: 'rgba(190,90,20,0.5)', extras: ['whiskers'] };
  R.pikachu_t3 = { plan: 'bird', r: 34, palette: { main: '#cfe8ff', accent: '#4fa8ff', belly: '#ffffff', wing: '#9fd0ff', feet: '#ffb347', iris: '#4fa8ff' }, wingType: 'feather', wingS: 42, ear: { type: 'tuft', s: 15 }, tail: { type: 'fin', s: 26, color: '#4fa8ff' }, beak: '#ffb347', mark: { kind: 'spark', color: '#ffd23f' }, extras: ['halo', 'aura'], haloColor: '#ffd23f', auraColor: '#ffd23f' };

  R.magnemite_t1 = { plan: 'device', r: 26, palette: { main: '#b8c4d6', accent: '#e04a4a', metal: '#c9d3e0', glow: '#ffd23f', iris: '#ff9a3d' }, magnets: { s: 24 }, sparks: true };
  R.magnemite_t2 = { plan: 'device', r: 30, palette: { main: '#8fa3c4', accent: '#e04a4a', metal: '#ffd23f', glow: '#ffd23f', iris: '#ff9a3d' }, magnets: { s: 28 }, sparks: true, orbs: ['#ffd23f', '#4fa8ff', '#e04a4a'], extras: ['aura'], auraColor: '#ffd23f' };
  R.magnemite_t3 = { plan: 'device', r: 36, palette: { main: '#6b7a9a', accent: '#c9962e', metal: '#f2c864', glow: '#ffd23f', iris: '#ffd23f' }, magnets: { s: 32 }, sparks: true, orbs: ['#ffd23f', '#4fa8ff', '#ffd23f', '#4fa8ff'], cyclops: true, extras: ['aura', 'halo'], auraColor: '#ffd23f' };

  R.mareep_t1 = { plan: 'quadruped', bodyW: 56, bodyH: 50, bodyY: 30, headR: 32, neckX: 0.2, legW: 9, palette: { main: '#f4f6ff', accent: '#ffd23f', belly: '#ffffff', inner: '#ffc9c9', iris: '#7a6bff' }, ear: { type: 'round', s: 11 }, tail: { type: 'puff', s: 18 }, ruff: '#ffffff', mark: { kind: 'spark', color: '#ffd23f' } };
  R.mareep_t2 = { plan: 'quadruped', bodyW: 66, bodyH: 52, bodyY: 36, headR: 30, neckX: 0.24, legW: 10, palette: { main: '#dfe6ff', accent: '#ffd23f', belly: '#ffffff', inner: '#ffc9c9', iris: '#7a6bff', tip: '#ffd23f' }, ear: { type: 'horn', s: 16, color: '#ffd23f' }, tail: { type: 'thin', s: 24, wide: 0.2, tuft: 0.3 }, ruff: '#ffffff', mark: { kind: 'spark', color: '#ffd23f' }, bodyPattern: 'spots', patternColor: 'rgba(120,110,255,0.35)' };
  R.mareep_t3 = { plan: 'quadruped', bodyW: 84, bodyH: 62, bodyY: 44, headR: 34, neckX: 0.2, legW: 13, palette: { main: '#7a8bff', accent: '#ffd23f', belly: '#e8ecff', inner: '#c5d0ff', iris: '#ffd23f', wing: '#9fb0ff', tip: '#ffd23f' }, ear: { type: 'horn', s: 22, color: '#ffd23f' }, tail: { type: 'thin', s: 42, wide: 0.26, tuft: 0.3 }, ruff: '#c5d0ff', mark: { kind: 'spark', color: '#ffd23f' }, bodyPattern: 'scales', patternColor: 'rgba(255,225,130,0.55)', extras: ['wings', 'aura', 'whiskers'], wingType: 'membrane', wingS: 48, wingColor: '#9fb0ff', auraColor: '#ffd23f' };

  // ───── 森灵剧毒流 ─────
  R.bulbasaur_t1 = { plan: 'blob', r: 34, palette: GRASS, sprout: { leaves: [[-0.7, 16], [0.7, 16]] }, spots: true, spotsColor: 'rgba(60,140,60,0.45)' };
  R.bulbasaur_t2 = { plan: 'quadruped', bodyW: 62, bodyH: 48, bodyY: 34, headR: 31, neckX: 0.24, legW: 10, palette: GRASS, ear: { type: 'leaf', s: 20 }, tail: { type: 'thin', s: 30, wide: 0.22, tuft: 0.36 }, bodyPattern: 'spots', patternColor: 'rgba(60,140,60,0.4)', mark: { kind: 'leaf', color: '#3fa88c' } };
  R.bulbasaur_t3 = { plan: 'biped', headR: 25, hipY: 36, torsoW: 36, torsoH: 36, palette: { top: '#6cc97a', inner: '#c5f0c0', bottom: '#8a5a3a', boots: '#6b4226', skin: '#9be08a', hair: '#3fa88c', cape: '#5cc96b', trim: '#8a5a3a', buckle: '#f2c864', iris: '#3fa88c' }, hat: { type: 'leaf', color: '#5cc96b' }, hair: { style: 'short' }, collar: '#c5f0c0', item: { type: 'staff', color: '#8a5a3a', topper: 'orb', orb: '#5cc96b', len: 100 }, extras: ['aura'], auraColor: '#5cc96b' };

  R.ekans_t1 = { plan: 'serpent', coilR: 26, height: 56, palette: { main: '#7fd98a', accent: '#3fa88c', belly: '#e8ffd8', iris: '#3fa88c' }, bodyPattern: 'stripes', patternColor: 'rgba(40,120,70,0.45)' };
  R.ekans_t2 = { plan: 'serpent', coilR: 32, height: 70, palette: { main: '#b564d6', accent: '#7a2ab0', belly: '#f0dcff', iris: '#ff5a7a' }, horn: { type: 'fin', s: 12, color: '#b564d6' }, fangs: true, bodyPattern: 'spots', patternColor: 'rgba(90,30,130,0.45)' };
  R.ekans_t3 = { plan: 'serpent', coilR: 38, height: 84, palette: { main: '#2f6b7a', accent: '#5cc96b', belly: '#c5f0e3', iris: '#ffd23f' }, horn: { type: 'horn', s: 15, color: '#f6e3b0' }, fangs: true, bodyPattern: 'scales', patternColor: 'rgba(150,240,200,0.4)', extras: ['aura', 'crown'], auraColor: '#5cc96b', crownColor: '#7fd1b9', crownGem: '#5cc96b' };

  R.oddish_t1 = { plan: 'blob', r: 32, palette: { main: '#8fd98a', accent: '#ffa8d8', belly: '#eaffdc', iris: '#c77dff', leaf: '#5cc96b' }, sprout: { leaves: [[-0.9, 15], [0.9, 15]], bud: '#ffa8d8' }, bubbles: true };
  R.oddish_t2 = { plan: 'biped', headR: 25, hipY: 36, torsoW: 34, torsoH: 34, palette: { top: '#ffa8d8', inner: '#ffe6f4', bottom: '#5cc96b', boots: '#3fa88c', skin: '#ffd9e8', hair: '#c77dff', cape: '#ffa8d8', trim: '#3fa88c', buckle: '#f2c864', iris: '#c77dff' }, hat: { type: 'petals', color: '#ffa8d8' }, hair: { style: 'none' }, extras: ['aura'], auraColor: '#ffa8d8', item: { type: 'staff', color: '#8a5a3a', topper: 'orb', orb: '#ffa8d8', len: 96 } };
  R.oddish_t3 = { plan: 'biped', headR: 26, hipY: 38, torsoW: 36, torsoH: 36, palette: { top: '#ffa8d8', inner: '#ffe6f4', bottom: '#6cc97a', boots: '#3fa88c', skin: '#ffd9e8', hair: '#c77dff', cape: '#7bd36a', trim: '#3fa88c', buckle: '#f2c864', iris: '#c77dff' }, hat: { type: 'petals', color: '#ff8ac8' }, hair: { style: 'none' }, collar: '#ffe6f4', extras: ['aura', 'halo'], auraColor: '#ffa8d8', haloColor: '#ffa8d8', item: { type: 'staff', color: '#8a5a3a', topper: 'sprout', len: 104 } };

  // ───── 汐冰控场流 ─────
  R.squirtle_t1 = { plan: 'blob', r: 34, palette: WATER, shell: '#4fa8ff', bubbles: true };
  R.squirtle_t2 = { plan: 'quadruped', bodyW: 62, bodyH: 48, bodyY: 34, headR: 31, neckX: 0.24, legW: 10, palette: WATER, ear: { type: 'round', s: 12 }, tail: { type: 'thin', s: 24, wide: 0.3, tuft: 0.2 }, ruff: '#e8f6ff', mark: { kind: 'droplet', color: '#4fa8ff' } };
  R.squirtle_t3 = { plan: 'aquatic', rw: 46, rh: 34, palette: { main: '#4fa8ff', accent: '#7fd1ff', belly: '#ffffff', iris: '#2f6fd6' }, shell: { color: '#3fa88c', r: 30 }, horn: { type: 'horn', s: 16, color: '#f6e3b0' }, extras: ['whiskers', 'aura', 'crown'], auraColor: '#4fb8ff', crownColor: '#7fd1b9', crownGem: '#4fa8ff', bodyPattern: 'scales', patternColor: 'rgba(255,255,255,0.35)' };

  R.lapras_t1 = { plan: 'aquatic', rw: 44, rh: 30, palette: { main: '#4a6bff', accent: '#7fd1ff', belly: '#dfe8ff', iris: '#ffd23f' }, horn: { type: 'fin', s: 10, color: '#7fd1ff' }, mark: { kind: 'droplet', color: '#7fd1ff' } };
  R.lapras_t2 = { plan: 'aquatic', rw: 48, rh: 34, palette: { main: '#6b8fff', accent: '#a8e8ff', belly: '#eaf6ff', iris: '#2f6fd6' }, shell: { color: '#a8e8ff', r: 32 }, horn: { type: 'horn', s: 18, color: '#f6e3b0' }, extras: ['whiskers', 'aura'], auraColor: '#a8e8ff', bodyPattern: 'scales', patternColor: 'rgba(255,255,255,0.3)' };
  R.lapras_t3 = { plan: 'quadruped', bodyW: 84, bodyH: 62, bodyY: 44, headR: 34, neckX: 0.2, legW: 13, palette: { main: '#4a6bff', accent: '#a8e8ff', belly: '#dfe8ff', inner: '#c5d8ff', iris: '#ffd23f', wing: '#7fd1ff', tip: '#7fd1ff' }, ear: { type: 'horn', s: 22, color: '#f6e3b0' }, tail: { type: 'thin', s: 44, wide: 0.26, tuft: 0.3 }, ruff: '#c5d8ff', mark: { kind: 'droplet', color: '#a8e8ff' }, bodyPattern: 'scales', patternColor: 'rgba(255,255,255,0.35)', extras: ['wings', 'aura', 'whiskers', 'crown'], wingType: 'membrane', wingS: 50, wingColor: '#7fd1ff', auraColor: '#4fb8ff', crownColor: '#7fd1b9' };

  R.spheal_t1 = { plan: 'blob', r: 34, squash: 0.86, palette: ICE, spots: true, spotsColor: 'rgba(60,120,200,0.45)' };
  R.spheal_t2 = { plan: 'quadruped', bodyW: 66, bodyH: 52, bodyY: 36, headR: 31, neckX: 0.22, legW: 11, palette: ICE, ear: { type: 'round', s: 12 }, tail: { type: 'thin', s: 26, wide: 0.22, tuft: 0.32 }, ruff: '#ffffff', fangs: true, mark: { kind: 'snow', color: '#4fa8ff' } };
  R.spheal_t3 = { plan: 'quadruped', bodyW: 84, bodyH: 62, bodyY: 44, headR: 34, neckX: 0.2, legW: 13, palette: { main: '#7fd1ff', accent: '#c5f0e3', belly: '#ffffff', inner: '#c5e8ff', iris: '#2f6fd6', wing: '#a8e8ff' }, ear: { type: 'horn', s: 20, color: '#f6e3b0' }, tail: { type: 'fin', s: 30, color: '#a8e8ff' }, ruff: '#e0f8ff', mark: { kind: 'snow', color: '#ffffff' }, bodyPattern: 'scales', patternColor: 'rgba(255,255,255,0.4)', extras: ['wings', 'aura'], wingType: 'feather', wingS: 46, wingColor: '#a8e8ff', auraColor: '#a8e8ff' };

  // ───── 敌怪 / Boss ─────
  R.slime_leaf_t1 = { plan: 'blob', r: 34, palette: { main: '#8fd98a', accent: '#5cc96b', belly: '#eaffdc', iris: '#c77dff', leaf: '#5cc96b' }, mist: '#eaf5e0', sprout: { leaves: [[-0.8, 15], [0.8, 15]] }, fangs: true };
  R.bat_shadow_t1 = { plan: 'bird', r: 32, palette: { main: '#6b5b7b', accent: '#b564d6', belly: '#c5b8d8', wing: '#b564d6', feet: '#6b5b7b', iris: '#ff5a7a' }, wingType: 'membrane', wingS: 36, ear: { type: 'pointy', s: 16, color: '#6b5b7b' }, tail: { type: 'fin', s: 14, color: '#b564d6' }, fangs: true };
  R.golem_rock_t1 = { plan: 'golem', bodyW: 64, bodyH: 54, palette: { main: '#8a8478', accent: '#c9a66b' }, moss: '#5cc96b', crystals: '#d9a96b', eyeColor: '#ffd23f' };
  R.imp_ember_t1 = { plan: 'biped', headR: 22, hipY: 30, torsoW: 30, torsoH: 30, palette: { top: '#e8552a', inner: '#ffb347', bottom: '#6b3a2a', boots: '#3a2a22', skin: '#ff7a3d', hair: '#ffcf3f', cape: '#e8552a', trim: '#ffcf3f', buckle: '#ffd23f', iris: '#ffd23f' }, hat: { type: 'horns', color: '#f6e3b0' }, hair: { style: 'none' }, fangs: true, item: { type: 'torch', color: '#6b4226' } };
  R.boss_viper_t1 = { plan: 'serpent', coilR: 40, height: 100, headW: 34, headH: 24, palette: { main: '#7a2ab0', accent: '#b564d6', belly: '#e8c6ff', iris: '#ffd23f' }, horn: { type: 'horn', s: 18, color: '#f6e3b0' }, fangs: true, extras: ['aura', 'crown'], auraColor: '#b564d6', crownColor: '#c9962e', crownGem: '#b564d6', bodyPattern: 'spots', patternColor: 'rgba(60,10,90,0.4)' };
  R.boss_drake_t1 = { plan: 'quadruped', bodyW: 96, bodyH: 70, bodyY: 48, headR: 36, neckX: 0.2, legW: 15, palette: { main: '#e0432a', accent: '#ffcf3f', belly: '#ffe9b8', inner: '#ffb59a', iris: '#ffd23f', wing: '#ff7a3d' }, ear: { type: 'horn', s: 24, color: '#f6e3b0' }, tail: { type: 'flame', s: 48 }, ruff: '#ffd98a', mark: FLAME, bodyPattern: 'scales', patternColor: 'rgba(255,225,130,0.5)', extras: ['wings', 'aura', 'whiskers', 'crown'], wingType: 'membrane', wingS: 58, wingColor: '#ff7a3d', auraColor: '#ff7a3d', crownColor: '#f2c864', fangs: true };

  // ───── 训练家（原创皮：庄园主人·修士） ─────
  R.trainer_t1 = {
    plan: 'biped', headR: 25, hipY: 36, torsoW: 36, torsoH: 36,
    palette: { top: '#8fbf9a', inner: '#f5ead0', bottom: '#5b4a3f', boots: '#8a5a3a', skin: '#ffd9b8', hair: '#4f3324', cape: '#7fae8a', trim: '#8a5a3a', buckle: '#d9a96b', iris: '#6b8f5a' },
    hair: { style: 'short', bun: true, tie: '#f2c864' }, hat: { type: 'none' }, collar: '#f1e6cf',
    item: { type: 'staff', color: '#8a5a3a', topper: 'sprout', len: 100 }, blush: true,
  };
  return R;
}

/** defId → 元素（决定竖/横长画布的填充徽记） */
export const ELEMENT_OF = {
  charmander: 'fire', vulpix: 'fire', growlithe: 'fire', imp_ember: 'fire', boss_drake: 'fire',
  pikachu: 'electric', magnemite: 'electric', mareep: 'electric',
  bulbasaur: 'grass', oddish: 'grass', slime_leaf: 'grass',
  ekans: 'poison', boss_viper: 'poison', squirtle: 'water', lapras: 'water', spheal: 'ice',
  bat_shadow: 'dark', golem_rock: 'rock', trainer: 'grass',
};
export const EMBLEM = { fire: 'flame', electric: 'spark', grass: 'leaf', poison: 'bubble', water: 'droplet', ice: 'snow', dark: 'moon', rock: 'rock' };
