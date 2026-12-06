import { invoke } from '@tauri-apps/api/core';
import type {
  ArmorySlot,
  DailyRitualCompleteResult,
  DailyRitualsStatus,
  GoblinInventoryItem,
  GoblinProfile,
  GoblinQuest,
  GoblinShopResponse,
} from '$lib/types/garmin';
import { ARMORY_BY_ID, DAILY_RITUALS } from '$lib/data/armory';
import toast from 'svelte-french-toast';

export interface FloatingParticle {
  id: number;
  text: string;
  tone: 'jade' | 'gold' | 'coral' | 'sky';
  offsetX: number;
}

export const goblinState = $state<{
  profile: GoblinProfile | null;
  quests: GoblinQuest[];
  inventory: GoblinInventoryItem[];
  dailyRituals: string[];
  isLoading: boolean;
  activeSpeechBubble: string | null;
  animationState: 'idle' | 'hop' | 'munch';
  particles: FloatingParticle[];
}>({
  profile: null,
  quests: [],
  inventory: [],
  dailyRituals: [],
  isLoading: false,
  activeSpeechBubble: null,
  animationState: 'idle',
  particles: [],
});

let speechTimeout: ReturnType<typeof setTimeout> | null = null;
let animTimeout: ReturnType<typeof setTimeout> | null = null;
let particleSeq = 1;

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__);
}

export function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

// --- Browser preview persistence fallback (only used when running outside Tauri) ---
const LOCAL_PROFILE_KEY = 'gg_preview_profile_v2';
const LOCAL_QUESTS_KEY = 'gg_preview_quests_v2';
const LOCAL_INV_KEY = 'gg_preview_inventory_v2';
const LOCAL_RITUALS_KEY = 'gg_preview_rituals_v2';

function defaultPreviewProfile(): GoblinProfile {
  return {
    id: 1,
    name: 'Gribble',
    level: 2,
    xp: 145,
    xp_to_next_level: 320,
    gold: 165,
    evolution_rank: 'Cave Scamp',
    mood: 'Energetic',
    energy: 84,
    hunger: 20,
    streak_days: 3,
    last_active: new Date().toISOString(),
  };
}

function defaultPreviewQuests(): GoblinQuest[] {
  return [
    {
      id: 1,
      title: 'The 10,000 Step Dungeon Crawl',
      description: 'March 10,000 steps to explore the glowing cavern depths.',
      quest_category: 'Steps',
      target_metric: 'steps',
      target_value: 10000,
      current_value: 7420,
      reward_xp: 150,
      reward_gold: 40,
      is_completed: false,
      is_claimed: false,
      is_custom: false,
    },
    {
      id: 2,
      title: 'Deep Slumber Potion',
      description: 'Achieve at least 80 Sleep Score to recharge your Goblin life force.',
      quest_category: 'Sleep',
      target_metric: 'sleep_score',
      target_value: 80,
      current_value: 84,
      reward_xp: 120,
      reward_gold: 35,
      is_completed: true,
      is_claimed: false,
      is_custom: false,
    },
    {
      id: 3,
      title: 'Iron Heart Endurance',
      description: 'Log 30 Intensity Minutes of vigorous movement.',
      quest_category: 'Workout',
      target_metric: 'intensity_minutes',
      target_value: 30,
      current_value: 22,
      reward_xp: 180,
      reward_gold: 50,
      is_completed: false,
      is_claimed: false,
      is_custom: false,
    },
    {
      id: 4,
      title: 'Zen Breath of the Cavern',
      description: 'Keep average daily stress under 35 points.',
      quest_category: 'Recovery',
      target_metric: 'stress_level',
      target_value: 35,
      current_value: 26,
      reward_xp: 100,
      reward_gold: 30,
      is_completed: true,
      is_claimed: false,
      is_custom: false,
    },
  ];
}

function defaultPreviewInventory(): GoblinInventoryItem[] {
  return [
    { item_id: 'snack_truffle', slot: 'snack', quantity: 2, is_equipped: false, purchased_at: new Date().toISOString() },
    { item_id: 'cavern_mushrooms', slot: 'cavern', quantity: 1, is_equipped: true, purchased_at: new Date().toISOString() },
    { item_id: 'aura_fireflies', slot: 'aura', quantity: 1, is_equipped: true, purchased_at: new Date().toISOString() },
  ];
}

function readLocal<T>(key: string, fallback: () => T): T {
  if (typeof localStorage === 'undefined') return fallback();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const val = fallback();
      localStorage.setItem(key, JSON.stringify(val));
      return val;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function writeLocal<T>(key: string, value: T) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota
  }
}

function determineRank(level: number): string {
  if (level <= 3) return 'Cave Scamp';
  if (level <= 7) return 'Cavern Scout';
  if (level <= 12) return 'Dungeon Raider';
  if (level <= 18) return 'Goblin Shaman';
  if (level <= 25) return 'Mountain Behemoth';
  return 'Goblin Warlord';
}

function applyLocalXpGold(profile: GoblinProfile, addXp: number, addGold: number): GoblinProfile {
  const next = { ...profile, xp: profile.xp + addXp, gold: profile.gold + addGold };
  while (next.xp >= next.xp_to_next_level) {
    next.xp -= next.xp_to_next_level;
    next.level += 1;
    next.xp_to_next_level = Math.floor(Math.pow(next.level, 1.4) * 400) + 100;
    next.evolution_rank = determineRank(next.level);
    next.mood = 'Proud';
  }
  return next;
}

// --- Visual Celebration Helpers ---
export function spawnGoblinParticle(text: string, tone: FloatingParticle['tone'] = 'jade') {
  const id = particleSeq++;
  const offsetX = Math.round((Math.random() - 0.5) * 90);
  goblinState.particles = [...goblinState.particles, { id, text, tone, offsetX }];
  setTimeout(() => {
    goblinState.particles = goblinState.particles.filter((p) => p.id !== id);
  }, 1300);
}

export function triggerGoblinAnimation(mode: 'hop' | 'munch') {
  goblinState.animationState = mode;
  if (animTimeout) clearTimeout(animTimeout);
  animTimeout = setTimeout(() => {
    goblinState.animationState = 'idle';
  }, mode === 'hop' ? 680 : 800);
}

export function setGoblinSpeech(message: string, durationMs = 5500) {
  goblinState.activeSpeechBubble = message;
  if (speechTimeout) clearTimeout(speechTimeout);
  speechTimeout = setTimeout(() => {
    goblinState.activeSpeechBubble = null;
  }, durationMs);
}

export function getEquippedItemId(slot: ArmorySlot): string | null {
  const found = goblinState.inventory.find((i) => i.slot === slot && i.is_equipped && i.quantity > 0);
  return found ? found.item_id : null;
}

export function getItemQuantity(itemId: string): number {
  const found = goblinState.inventory.find((i) => i.item_id === itemId);
  return found ? found.quantity : 0;
}

// --- Loaders ---
export async function loadGoblinProfile() {
  goblinState.isLoading = true;
  try {
    if (isTauriRuntime()) {
      const profile = await invoke<GoblinProfile>('get_goblin_profile');
      goblinState.profile = profile;
    } else {
      goblinState.profile = readLocal(LOCAL_PROFILE_KEY, defaultPreviewProfile);
    }
  } catch (e) {
    console.error('Failed to load goblin profile:', e);
    if (!goblinState.profile) {
      goblinState.profile = readLocal(LOCAL_PROFILE_KEY, defaultPreviewProfile);
    }
  } finally {
    goblinState.isLoading = false;
  }
}

export async function loadQuests() {
  try {
    if (isTauriRuntime()) {
      const quests = await invoke<GoblinQuest[]>('get_quests');
      goblinState.quests = quests || [];
    } else {
      goblinState.quests = readLocal(LOCAL_QUESTS_KEY, defaultPreviewQuests);
    }
  } catch (e) {
    console.error('Failed to load quests:', e);
    goblinState.quests = readLocal(LOCAL_QUESTS_KEY, defaultPreviewQuests);
  }
}

export async function loadGoblinInventory() {
  try {
    if (isTauriRuntime()) {
      const inv = await invoke<GoblinInventoryItem[]>('get_goblin_inventory');
      goblinState.inventory = inv || [];
    } else {
      goblinState.inventory = readLocal(LOCAL_INV_KEY, defaultPreviewInventory);
    }
  } catch (e) {
    console.error('Failed to load goblin inventory:', e);
    goblinState.inventory = readLocal(LOCAL_INV_KEY, defaultPreviewInventory);
  }
}

export async function loadDailyRituals() {
  const today = getTodayDateKey();
  try {
    if (isTauriRuntime()) {
      const res = await invoke<DailyRitualsStatus>('get_daily_rituals', { date: today });
      goblinState.dailyRituals = res.completed_keys || [];
      if (goblinState.profile) {
        goblinState.profile = { ...goblinState.profile, streak_days: res.streak_days };
      }
    } else {
      const stored = readLocal<{ date: string; keys: string[] }>(LOCAL_RITUALS_KEY, () => ({
        date: today,
        keys: ['hydrate'],
      }));
      goblinState.dailyRituals = stored.date === today ? stored.keys : [];
    }
  } catch (e) {
    console.error('Failed to load daily rituals:', e);
  }
}

export async function loadAllGoblinData() {
  await Promise.all([
    loadGoblinProfile(),
    loadQuests(),
    loadGoblinInventory(),
    loadDailyRituals(),
  ]);
}

// --- RPG Actions ---
export async function claimQuest(questId: number) {
  const target = goblinState.quests.find((q) => q.id === questId);
  try {
    if (isTauriRuntime()) {
      const prevLevel = goblinState.profile?.level || 1;
      const updatedProfile = await invoke<GoblinProfile>('claim_quest_reward', { questId });
      goblinState.profile = updatedProfile;
      await loadQuests();
      if (updatedProfile.level > prevLevel) {
        toast.success(`LEVEL UP! Gribble reached Level ${updatedProfile.level}!`);
        spawnGoblinParticle(`LEVEL ${updatedProfile.level}!`, 'gold');
      }
    } else {
      if (!target || !target.is_completed || target.is_claimed) return;
      const updatedQuests = goblinState.quests.map((q) =>
        q.id === questId ? { ...q, is_claimed: true } : q
      );
      goblinState.quests = updatedQuests;
      writeLocal(LOCAL_QUESTS_KEY, updatedQuests);
      const cur = goblinState.profile || defaultPreviewProfile();
      const updatedProfile = applyLocalXpGold(cur, target.reward_xp, target.reward_gold);
      goblinState.profile = updatedProfile;
      writeLocal(LOCAL_PROFILE_KEY, updatedProfile);
    }

    triggerGoblinAnimation('hop');
    if (target) {
      spawnGoblinParticle(`+${target.reward_xp} XP`, 'jade');
      setTimeout(() => spawnGoblinParticle(`+${target.reward_gold} Gold`, 'gold'), 180);
      toast.success(`Bounty claimed! +${target.reward_xp} XP & +${target.reward_gold} Gold`);
    } else {
      toast.success('Quest reward claimed!');
    }
    setGoblinSpeech('HEHEHE! Shiny loot claimed! My cavern hoard grows stronger!');
  } catch (e) {
    toast.error('Failed to claim quest: ' + e);
  }
}

export async function completeDailyRitual(ritualKey: string) {
  const def = DAILY_RITUALS.find((r) => r.key === ritualKey);
  if (!def) return;
  if (goblinState.dailyRituals.includes(ritualKey)) {
    setGoblinSpeech(`Already crushed "${def.shortLabel}" today! Go conquer another ritual!`);
    return;
  }

  const today = getTodayDateKey();
  try {
    if (isTauriRuntime()) {
      const res = await invoke<DailyRitualCompleteResult>('complete_daily_ritual', {
        date: today,
        ritualKey,
        xpReward: def.xpReward,
        goldReward: def.goldReward,
      });
      goblinState.profile = res.profile;
      goblinState.dailyRituals = res.rituals.completed_keys;
      if (!res.newly_completed) return;
    } else {
      const nextKeys = [...goblinState.dailyRituals, ritualKey];
      const wasEmpty = goblinState.dailyRituals.length === 0;
      goblinState.dailyRituals = nextKeys;
      writeLocal(LOCAL_RITUALS_KEY, { date: today, keys: nextKeys });
      const cur = goblinState.profile || defaultPreviewProfile();
      const nextProf = applyLocalXpGold(cur, def.xpReward, def.goldReward);
      if (wasEmpty) nextProf.streak_days += 1;
      goblinState.profile = nextProf;
      writeLocal(LOCAL_PROFILE_KEY, nextProf);
    }

    triggerGoblinAnimation('hop');
    spawnGoblinParticle(`+${def.xpReward} XP`, 'jade');
    setTimeout(() => spawnGoblinParticle(`+${def.goldReward}g`, 'gold'), 160);
    setGoblinSpeech(def.goblinLine);
    toast.success(`${def.shortLabel} complete! +${def.xpReward} XP • +${def.goldReward} Gold`);
  } catch (e) {
    toast.error('Could not complete ritual: ' + e);
  }
}

export async function buyArmoryItem(itemId: string) {
  const item = ARMORY_BY_ID[itemId];
  if (!item) return;

  try {
    if (isTauriRuntime()) {
      const res = await invoke<GoblinShopResponse>('buy_goblin_item', {
        itemId: item.id,
        slot: item.slot,
        price: item.price,
        isConsumable: Boolean(item.isConsumable),
      });
      goblinState.profile = res.profile;
      goblinState.inventory = res.inventory;
    } else {
      const cur = goblinState.profile || defaultPreviewProfile();
      if (cur.gold < item.price) {
        toast.error(`Need ${item.price}g (you have ${cur.gold}g)`);
        return;
      }
      const existing = goblinState.inventory.find((i) => i.item_id === item.id);
      if (!item.isConsumable && existing) {
        toast.error('You already own this item!');
        return;
      }
      const nextProfile = { ...cur, gold: cur.gold - item.price };
      let nextInv: GoblinInventoryItem[];
      if (existing) {
        nextInv = goblinState.inventory.map((i) =>
          i.item_id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      } else {
        const hasEquippedInSlot = goblinState.inventory.some((i) => i.slot === item.slot && i.is_equipped);
        nextInv = [
          ...goblinState.inventory,
          {
            item_id: item.id,
            slot: item.slot,
            quantity: 1,
            is_equipped: !item.isConsumable && !hasEquippedInSlot,
            purchased_at: new Date().toISOString(),
          },
        ];
      }
      goblinState.profile = nextProfile;
      goblinState.inventory = nextInv;
      writeLocal(LOCAL_PROFILE_KEY, nextProfile);
      writeLocal(LOCAL_INV_KEY, nextInv);
    }

    triggerGoblinAnimation('hop');
    spawnGoblinParticle(`Unlocked!`, 'gold');
    setGoblinSpeech(`OOH! "${item.name}"! Look how legendary I look now!`);
    toast.success(`Purchased ${item.name}!`);
  } catch (e) {
    toast.error(String(e));
  }
}

export async function toggleEquipItem(itemId: string) {
  const item = ARMORY_BY_ID[itemId];
  if (!item || item.isConsumable) return;

  try {
    if (isTauriRuntime()) {
      const inv = await invoke<GoblinInventoryItem[]>('equip_goblin_item', {
        itemId: item.id,
        slot: item.slot,
      });
      goblinState.inventory = inv;
    } else {
      const target = goblinState.inventory.find((i) => i.item_id === item.id);
      if (!target) return;
      const willEquip = !target.is_equipped;
      const nextInv = goblinState.inventory.map((i) => {
        if (i.slot === item.slot) {
          return { ...i, is_equipped: i.item_id === item.id ? willEquip : false };
        }
        return i;
      });
      goblinState.inventory = nextInv;
      writeLocal(LOCAL_INV_KEY, nextInv);
    }

    const nowEquipped = goblinState.inventory.find((i) => i.item_id === item.id)?.is_equipped;
    triggerGoblinAnimation('hop');
    setGoblinSpeech(
      nowEquipped
        ? `Equipped ${item.name}! Ready to raid the cavern!`
        : `Tucked ${item.name} safely back in my hoard.`
    );
  } catch (e) {
    toast.error('Equip failed: ' + e);
  }
}

export async function feedGoblinSnack(itemId: string) {
  const item = ARMORY_BY_ID[itemId];
  if (!item || !item.isConsumable) return;

  try {
    if (isTauriRuntime()) {
      const res = await invoke<GoblinShopResponse>('feed_goblin_snack', {
        itemId: item.id,
        xpGain: item.xpGain || 20,
        energyGain: item.energyGain || 15,
        newMood: item.moodEffect || 'Energetic',
      });
      goblinState.profile = res.profile;
      goblinState.inventory = res.inventory;
    } else {
      const existing = goblinState.inventory.find((i) => i.item_id === item.id && i.quantity > 0);
      if (!existing) {
        toast.error('Out of that snack! Grab more in the Armory.');
        return;
      }
      const nextInv = goblinState.inventory
        .map((i) => (i.item_id === item.id ? { ...i, quantity: i.quantity - 1 } : i))
        .filter((i) => i.quantity > 0);
      const cur = goblinState.profile || defaultPreviewProfile();
      const nextProf = applyLocalXpGold(cur, item.xpGain || 20, 0);
      nextProf.energy = Math.min(100, nextProf.energy + (item.energyGain || 15));
      nextProf.hunger = Math.max(0, nextProf.hunger - 25);
      if (item.moodEffect) nextProf.mood = item.moodEffect;
      goblinState.profile = nextProf;
      goblinState.inventory = nextInv;
      writeLocal(LOCAL_PROFILE_KEY, nextProf);
      writeLocal(LOCAL_INV_KEY, nextInv);
    }

    triggerGoblinAnimation('munch');
    spawnGoblinParticle(`+${item.xpGain || 20} XP`, 'jade');
    setTimeout(() => spawnGoblinParticle(`+${item.energyGain || 15} Energy`, 'sky'), 180);
    setGoblinSpeech(`NOM NOM NOM! That ${item.name} hit the spot!!`);
    toast.success(`Fed Gribble ${item.name}! +${item.xpGain || 20} XP`);
  } catch (e) {
    toast.error(String(e));
  }
}

export async function createCustomQuest(params: {
  title: string;
  description: string;
  questCategory: string;
  targetValue: number;
  rewardXp: number;
  rewardGold: number;
}) {
  try {
    if (isTauriRuntime()) {
      await invoke<GoblinQuest>('create_custom_quest', {
        title: params.title,
        description: params.description,
        questCategory: params.questCategory,
        targetValue: params.targetValue,
        rewardXp: params.rewardXp,
        rewardGold: params.rewardGold,
      });
      await loadQuests();
    } else {
      const nextId = Math.max(100, ...goblinState.quests.map((q) => q.id)) + 1;
      const newQ: GoblinQuest = {
        id: nextId,
        title: params.title.trim(),
        description: params.description.trim(),
        quest_category: params.questCategory,
        target_metric: 'custom',
        target_value: Math.max(1, params.targetValue),
        current_value: 0,
        reward_xp: params.rewardXp,
        reward_gold: params.rewardGold,
        is_completed: false,
        is_claimed: false,
        is_custom: true,
      };
      const nextQuests = [newQ, ...goblinState.quests];
      goblinState.quests = nextQuests;
      writeLocal(LOCAL_QUESTS_KEY, nextQuests);
    }
    toast.success(`New bounty posted: "${params.title}"`);
    setGoblinSpeech(`A fresh quest! "${params.title}" — let's crush it!`);
  } catch (e) {
    toast.error('Failed to create quest: ' + e);
  }
}

export async function incrementQuestProgress(questId: number, delta = 1) {
  try {
    if (isTauriRuntime()) {
      const updated = await invoke<GoblinQuest>('increment_quest_progress', { questId, delta });
      goblinState.quests = goblinState.quests.map((q) => (q.id === questId ? updated : q));
      if (updated.is_completed) {
        toast.success(`Quest complete! Claim your ${updated.reward_gold}g reward!`);
      }
    } else {
      const nextQuests = goblinState.quests.map((q) => {
        if (q.id !== questId) return q;
        const nextVal = Math.min(q.target_value, Math.max(0, q.current_value + delta));
        return { ...q, current_value: nextVal, is_completed: nextVal >= q.target_value };
      });
      goblinState.quests = nextQuests;
      writeLocal(LOCAL_QUESTS_KEY, nextQuests);
    }
    triggerGoblinAnimation('hop');
    spawnGoblinParticle(`+${delta} Progress`, 'jade');
  } catch (e) {
    toast.error('Failed to update quest: ' + e);
  }
}

export async function deleteCustomQuest(questId: number) {
  try {
    if (isTauriRuntime()) {
      await invoke<boolean>('delete_quest', { questId });
      await loadQuests();
    } else {
      const nextQuests = goblinState.quests.filter((q) => q.id !== questId);
      goblinState.quests = nextQuests;
      writeLocal(LOCAL_QUESTS_KEY, nextQuests);
    }
    toast.success('Quest removed');
  } catch (e) {
    toast.error('Failed to delete quest: ' + e);
  }
}
