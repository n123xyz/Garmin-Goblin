import type { ArmorySlot, GoblinProfile } from '$lib/types/garmin';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'mythic';

export interface ArmoryItemDef {
  id: string;
  name: string;
  slot: ArmorySlot;
  price: number;
  rarity: ItemRarity;
  tagline: string;
  lore: string;
  accent: string;
  isConsumable?: boolean;
  xpGain?: number;
  energyGain?: number;
  moodEffect?: GoblinProfile['mood'];
}

export interface DailyRitualDef {
  key: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  xpReward: number;
  goldReward: number;
  goblinLine: string;
  accent: 'jade' | 'amber' | 'indigo' | 'coral' | 'sky';
  route?: string;
}

export const ARMORY_SLOTS: { id: ArmorySlot | 'all'; label: string; desc: string }[] = [
  { id: 'all', label: 'All Loot', desc: 'Everything in the cavern market' },
  { id: 'hat', label: 'Headgear', desc: 'Crowns, helms & cave hats' },
  { id: 'held', label: 'Held Gear', desc: 'Torches, kettlebells & blades' },
  { id: 'aura', label: 'Familiars & Auras', desc: 'Fireflies, slimes & arcane runes' },
  { id: 'cavern', label: 'Cavern Decor', desc: 'Upgrades Gribble’s living cave' },
  { id: 'snack', label: 'Snacks & Elixirs', desc: 'Feed Gribble for XP & Energy' },
];

export const ARMORY_ITEMS: ArmoryItemDef[] = [
  // --- HEADGEAR ---
  {
    id: 'hat_moss_cap',
    name: 'Glowmoss Scout Cap',
    slot: 'hat',
    price: 35,
    rarity: 'common',
    tagline: 'Cozy mossy cap with bioluminescent spots',
    lore: 'Woven from soft cavern lichen. Keeps Gribble’s ears aerodynamic during tempo runs.',
    accent: '#2dd4a0',
  },
  {
    id: 'hat_goggles',
    name: 'Spelunker Brass Goggles',
    slot: 'hat',
    price: 75,
    rarity: 'rare',
    tagline: 'Amber-tinted expedition lenses',
    lore: 'For reading pace splits in pitch-black tunnels without squinting.',
    accent: '#f5a623',
  },
  {
    id: 'hat_viking',
    name: 'Ironhorn Raider Helm',
    slot: 'hat',
    price: 140,
    rarity: 'rare',
    tagline: 'Forged iron with ivory battle horns',
    lore: 'Earned by goblins who refuse to skip leg day even when it rains.',
    accent: '#94a3b8',
  },
  {
    id: 'hat_wizard',
    name: 'Starlight Recovery Hat',
    slot: 'hat',
    price: 220,
    rarity: 'epic',
    tagline: 'Midnight felt stitched with silver constellations',
    lore: 'Channels deep delta-wave sleep and suspiciously good HRV baselines.',
    accent: '#818cf8',
  },
  {
    id: 'hat_crown',
    name: 'Sunforged Warlord Crown',
    slot: 'hat',
    price: 380,
    rarity: 'mythic',
    tagline: 'Molten gold crown set with a ruby core',
    lore: 'Only the most consistent dungeon crawlers dare wear the Crown of Endurance.',
    accent: '#fbbf24',
  },

  // --- HELD GEAR ---
  {
    id: 'held_torch',
    name: 'Hearthfire Torch',
    slot: 'held',
    price: 45,
    rarity: 'common',
    tagline: 'Warm flickering pinewood flame',
    lore: 'Lights the way for early-morning walks before sunrise.',
    accent: '#f97316',
  },
  {
    id: 'held_kettlebell',
    name: 'Obsidian Kettlebell',
    slot: 'held',
    price: 90,
    rarity: 'rare',
    tagline: 'Heavy forged dungeon iron',
    lore: 'Gribble insists it adds +10 to posture and +50 to swagger.',
    accent: '#38bdf8',
  },
  {
    id: 'held_lantern',
    name: 'Jade Firefly Lantern',
    slot: 'held',
    price: 150,
    rarity: 'epic',
    tagline: 'Glass cage humming with emerald light',
    lore: 'Pulses softly in sync with a calm resting heart rate.',
    accent: '#2dd4a0',
  },
  {
    id: 'held_sword',
    name: 'Crystal Runeblade',
    slot: 'held',
    price: 260,
    rarity: 'epic',
    tagline: 'Carved amethyst edge with gold crossguard',
    lore: 'Slices cleanly through afternoon sluggishness and missed step goals.',
    accent: '#c084fc',
  },
  {
    id: 'held_staff',
    name: 'Staff of Autonomic Balance',
    slot: 'held',
    price: 360,
    rarity: 'mythic',
    tagline: 'Ancient driftwood crowned by a hovering orb',
    lore: 'Legendary shaman relic rumored to tame even the wildest stress spikes.',
    accent: '#22d3ee',
  },

  // --- AURAS & FAMILIARS ---
  {
    id: 'aura_fireflies',
    name: 'Cavern Firefly Swarm',
    slot: 'aura',
    price: 60,
    rarity: 'common',
    tagline: 'Drifting warm lantern bugs',
    lore: 'They follow Gribble everywhere whenever your Body Battery is charged.',
    accent: '#fde047',
  },
  {
    id: 'aura_slime',
    name: 'Pebble the Cave Slime',
    slot: 'aura',
    price: 130,
    rarity: 'rare',
    tagline: 'A tiny bouncy translucent companion',
    lore: 'Pebble has zero thoughts and 100% enthusiasm for your daily steps.',
    accent: '#34d399',
  },
  {
    id: 'aura_runes',
    name: 'Orbiting Vitality Runes',
    slot: 'aura',
    price: 210,
    rarity: 'epic',
    tagline: 'Floating arcane glyphs of endurance',
    lore: 'Ancient symbols translating VO2 max into pure bioluminescent energy.',
    accent: '#818cf8',
  },
  {
    id: 'aura_ember',
    name: 'Ember Wisp Familiar',
    slot: 'aura',
    price: 340,
    rarity: 'mythic',
    tagline: 'A playful floating spark spirit',
    lore: 'Feeds on multi-day streaks and keeps the cavern crackling warm.',
    accent: '#fb7185',
  },

  // --- CAVERN DECOR ---
  {
    id: 'cavern_mushrooms',
    name: 'Glowcap Mushroom Grove',
    slot: 'cavern',
    price: 50,
    rarity: 'common',
    tagline: 'Bioluminescent teal & violet fungi',
    lore: 'Transforms cold cave floor into a cozy enchanted sanctuary.',
    accent: '#2dd4a0',
  },
  {
    id: 'cavern_campfire',
    name: 'Crackling Hearth Fire',
    slot: 'cavern',
    price: 110,
    rarity: 'rare',
    tagline: 'Warm stone firepit with rising sparks',
    lore: 'Nothing beats recovering by a roaring fire after a hard workout.',
    accent: '#f59e0b',
  },
  {
    id: 'cavern_crystals',
    name: 'Amethyst Crystal Geodes',
    slot: 'cavern',
    price: 190,
    rarity: 'epic',
    tagline: 'Towering luminescent mineral clusters',
    lore: 'Refracts moonlight across the cavern walls in calm indigo hues.',
    accent: '#a78bfa',
  },
  {
    id: 'cavern_chest',
    name: 'Dragon Hoard Chest',
    slot: 'cavern',
    price: 320,
    rarity: 'mythic',
    tagline: 'Overflowing ironbound treasure chest',
    lore: 'A gleaming monument to weeks of consistency, sleep, and sweat.',
    accent: '#fbbf24',
  },

  // --- CONSUMABLE SNACKS & ELIXIRS ---
  {
    id: 'snack_truffle',
    name: 'Roasted Cavern Truffle',
    slot: 'snack',
    price: 15,
    rarity: 'common',
    tagline: '+20 XP • +15 Energy',
    lore: 'Earthy, crispy, and Gribble’s absolute favorite midnight crunch.',
    accent: '#d97706',
    isConsumable: true,
    xpGain: 20,
    energyGain: 15,
    moodEffect: 'Energetic',
  },
  {
    id: 'snack_moonberry',
    name: 'Moonberry Calm Tea',
    slot: 'snack',
    price: 20,
    rarity: 'common',
    tagline: '+25 XP • +20 Energy • Zen Mood',
    lore: 'Steeped with glowing moss petals to soothe frazzled goblin nerves.',
    accent: '#38bdf8',
    isConsumable: true,
    xpGain: 25,
    energyGain: 20,
    moodEffect: 'Zen',
  },
  {
    id: 'snack_elixir',
    name: 'Jade Electrolyte Elixir',
    slot: 'snack',
    price: 28,
    rarity: 'rare',
    tagline: '+40 XP • +30 Energy • Energetic',
    lore: 'Fizzy mineral tonic harvested from deep underground springs.',
    accent: '#2dd4a0',
    isConsumable: true,
    xpGain: 40,
    energyGain: 30,
    moodEffect: 'Energetic',
  },
  {
    id: 'snack_feast',
    name: 'Golden Protein Feast',
    slot: 'snack',
    price: 45,
    rarity: 'epic',
    tagline: '+80 XP • +45 Energy • Proud Mood',
    lore: 'A legendary banquet fit for a Warlord after crushing a personal record.',
    accent: '#fbbf24',
    isConsumable: true,
    xpGain: 80,
    energyGain: 45,
    moodEffect: 'Proud',
  },
];

export const ARMORY_BY_ID: Record<string, ArmoryItemDef> = Object.fromEntries(
  ARMORY_ITEMS.map((item) => [item.id, item])
);

export const DAILY_RITUALS: DailyRitualDef[] = [
  {
    key: 'hydrate',
    label: 'Hydrate (+250ml)',
    shortLabel: 'Hydrate',
    subtitle: 'Drink a fresh glass of water',
    xpReward: 15,
    goldReward: 8,
    goblinLine: 'GLUG GLUG! Crisp cavern water keeps the goblin gears oiled!',
    accent: 'sky',
  },
  {
    key: 'breath',
    label: '60s Calm Breath',
    shortLabel: 'Breathe',
    subtitle: 'Drop your shoulders & exhale slow',
    xpReward: 20,
    goldReward: 10,
    goblinLine: 'Inhale moss, exhale chaos... My stress gauge loves that!',
    accent: 'indigo',
    route: '/meditation',
  },
  {
    key: 'move',
    label: 'Move & Stretch',
    shortLabel: 'Stretch',
    subtitle: 'Stand up, walk 2 min, or stretch',
    xpReward: 25,
    goldReward: 12,
    goblinLine: 'YES! Shake off the dungeon cobwebs, warrior!',
    accent: 'jade',
    route: '/yoga',
  },
  {
    key: 'fuel',
    label: 'Nourish & Fuel',
    shortLabel: 'Fuel Up',
    subtitle: 'Eat a real meal or log nutrition',
    xpReward: 20,
    goldReward: 10,
    goblinLine: 'CRUNCH! Quality fuel equals legendary Body Battery!',
    accent: 'amber',
    route: '/vision',
  },
  {
    key: 'checkin',
    label: 'Mind Check-in',
    shortLabel: 'Check-in',
    subtitle: 'Notice your mood & energy honestly',
    xpReward: 15,
    goldReward: 8,
    goblinLine: 'Self-awareness is a mythic buff. Proud of you, human!',
    accent: 'coral',
    route: '/journal',
  },
];

export const EVOLUTION_RANKS = [
  { rank: 'Cave Scamp', minLevel: 1, levels: 'Lv 1–3', desc: 'Scrappy cavern dweller fueled by first walks and daily rituals.', accent: '#2dd4a0' },
  { rank: 'Cavern Scout', minLevel: 4, levels: 'Lv 4–7', desc: 'Agile trail runner mastering consistent steps and hydration.', accent: '#38bdf8' },
  { rank: 'Dungeon Raider', minLevel: 8, levels: 'Lv 8–12', desc: 'Battle-tested athlete fortified by 80+ sleep scores and streaks.', accent: '#f5a623' },
  { rank: 'Goblin Shaman', minLevel: 13, levels: 'Lv 13–18', desc: 'Master of HRV balance, deep sleep architecture, and calm focus.', accent: '#a78bfa' },
  { rank: 'Mountain Behemoth', minLevel: 19, levels: 'Lv 19–25', desc: 'Iron-willed powerhouse pushing cardiovascular limits.', accent: '#fb7185' },
  { rank: 'Goblin Warlord', minLevel: 26, levels: 'Lv 26+', desc: 'Mythic sovereign of endurance, recovery, and quiet mastery.', accent: '#fbbf24' },
];
