<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import {
    goblinState,
    loadAllGoblinData,
    buyArmoryItem,
    toggleEquipItem,
    feedGoblinSnack,
    createCustomQuest,
    getEquippedItemId,
    getItemQuantity,
  } from '$lib/state/goblin.svelte';
  import {
    ARMORY_BY_ID,
    ARMORY_ITEMS,
    ARMORY_SLOTS,
    EVOLUTION_RANKS,
    type ArmoryItemDef,
    type ItemRarity,
  } from '$lib/data/armory';
  import type { ArmorySlot } from '$lib/types/garmin';
  import QuestCard from '$lib/components/QuestCard.svelte';
  import GoblinAvatar from '$lib/components/GoblinAvatar.svelte';
  import {
    ScrollText,
    Coins,
    Crown,
    Sparkles,
    CheckCircle2,
    Swords,
    ShoppingBag,
    Plus,
    Eye,
    Check,
    Flame,
    Cookie,
    Shield,
    Wand2,
    Trees,
    X,
  } from 'lucide-svelte';

  let activeTab = $state<'armory' | 'quests' | 'ranks'>('armory');
  let selectedSlot = $state<ArmorySlot | 'all'>('all');
  let previewItem = $state<ArmoryItemDef | null>(null);

  // Custom quest form state
  let showNewQuestForm = $state(false);
  let newTitle = $state('');
  let newDesc = $state('');
  let newCategory = $state('Workout');
  let newTarget = $state(5);
  let newRewardXp = $state(120);
  let newRewardGold = $state(35);

  let goblin = $derived(goblinState.profile);
  let quests = $derived(goblinState.quests || []);
  let gold = $derived(goblin?.gold ?? 0);
  let level = $derived(goblin?.level ?? 1);

  let activeQuests = $derived(
    quests.filter((q) => !q.is_claimed).sort((a, b) => Number(b.is_completed) - Number(a.is_completed))
  );
  let claimedQuests = $derived(quests.filter((q) => q.is_claimed));
  let claimableCount = $derived(activeQuests.filter((q) => q.is_completed).length);

  let filteredItems = $derived(
    selectedSlot === 'all' ? ARMORY_ITEMS : ARMORY_ITEMS.filter((i) => i.slot === selectedSlot)
  );

  let previewOverrides = $derived.by(() => {
    if (!previewItem || previewItem.slot === 'snack') return {};
    return { [previewItem.slot]: previewItem.id } as Partial<Record<Exclude<ArmorySlot, 'snack'>, string | null>>;
  });

  function rarityBadge(rarity: ItemRarity) {
    switch (rarity) {
      case 'mythic':
        return 'bg-amber-400/18 text-amber-300 border-amber-400/40';
      case 'epic':
        return 'bg-purple-400/18 text-purple-300 border-purple-400/35';
      case 'rare':
        return 'bg-sky-400/16 text-sky-300 border-sky-400/30';
      default:
        return 'bg-white/[0.06] text-zinc-300 border-white/[0.1]';
    }
  }

  function isOwned(itemId: string): boolean {
    return getItemQuantity(itemId) > 0;
  }

  function isEquipped(itemId: string): boolean {
    return goblinState.inventory.some((i) => i.item_id === itemId && i.is_equipped);
  }

  async function submitNewQuest(e: Event) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await createCustomQuest({
      title: newTitle,
      description: newDesc || 'Personal cavern bounty',
      questCategory: newCategory,
      targetValue: Number(newTarget) || 1,
      rewardXp: Number(newRewardXp) || 100,
      rewardGold: Number(newRewardGold) || 30,
    });
    newTitle = '';
    newDesc = '';
    newTarget = 5;
    showNewQuestForm = false;
  }

  onMount(async () => {
    const tabParam = $page?.url?.searchParams?.get('tab');
    if (tabParam === 'quests' || tabParam === 'ranks' || tabParam === 'armory') {
      activeTab = tabParam;
    }
    await loadAllGoblinData();
  });
</script>

<div class="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 w-full space-y-6 pb-12">
  <!-- Header -->
  <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
    <div>
      <p class="text-xs font-bold uppercase tracking-[0.16em] text-amber-400/90">Cavern Progression</p>
      <h1 class="font-display text-2xl sm:text-3xl font-bold text-zinc-50 mt-0.5">
        Quest Board & Goblin Armory
      </h1>
      <p class="text-xs sm:text-sm text-zinc-400 mt-1">
        Earn gold from workouts, rituals, and bounties—then outfit Gribble & upgrade his cavern.
      </p>
    </div>

    <!-- Gold & Level Purse -->
    <div class="cavern-card rounded-2xl px-4 py-2.5 flex items-center gap-4 self-start md:self-auto">
      <div class="flex items-center gap-2">
        <Coins class="w-4 h-4 text-amber-400" />
        <div>
          <span class="font-mono text-base font-extrabold text-amber-300 leading-none block">{gold.toLocaleString()}</span>
          <span class="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Gold</span>
        </div>
      </div>
      <div class="w-px h-7 bg-white/[0.08]"></div>
      <div class="flex items-center gap-2">
        <Flame class="w-4 h-4 text-orange-400" />
        <div>
          <span class="font-mono text-base font-extrabold text-zinc-100 leading-none block">{goblin?.streak_days ?? 0}d</span>
          <span class="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Streak</span>
        </div>
      </div>
      <div class="w-px h-7 bg-white/[0.08]"></div>
      <div>
        <span class="font-mono text-base font-extrabold text-emerald-300 leading-none block">Lv.{level}</span>
        <span class="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">{goblin?.evolution_rank || 'Cave Scamp'}</span>
      </div>
    </div>
  </div>

  <!-- Segmented Tab Switcher -->
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="inline-flex items-center p-1 rounded-2xl bg-[#0c1118] border border-white/[0.08] gap-1">
      <button
        type="button"
        onclick={() => (activeTab = 'armory')}
        class="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer {activeTab === 'armory'
          ? 'bg-amber-500/18 text-amber-200 border border-amber-400/35 shadow-sm'
          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'}"
      >
        <ShoppingBag class="w-4 h-4" />
        <span>Armory & Shop</span>
      </button>

      <button
        type="button"
        onclick={() => (activeTab = 'quests')}
        class="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer {activeTab === 'quests'
          ? 'bg-emerald-500/16 text-emerald-200 border border-emerald-400/35 shadow-sm'
          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'}"
      >
        <ScrollText class="w-4 h-4" />
        <span>Quest Board</span>
        {#if claimableCount > 0}
          <span class="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold font-mono bg-amber-400 text-zinc-950">
            {claimableCount}
          </span>
        {/if}
      </button>

      <button
        type="button"
        onclick={() => (activeTab = 'ranks')}
        class="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer {activeTab === 'ranks'
          ? 'bg-indigo-500/16 text-indigo-200 border border-indigo-400/35 shadow-sm'
          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'}"
      >
        <Crown class="w-4 h-4" />
        <span>Evolution Path</span>
      </button>
    </div>

    {#if activeTab === 'quests'}
      <button
        type="button"
        onclick={() => (showNewQuestForm = !showNewQuestForm)}
        class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs transition-all cursor-pointer active:scale-95"
      >
        <Plus class="w-4 h-4" />
        <span>Post Custom Quest</span>
      </button>
    {/if}
  </div>

  <!-- TAB 1: ARMORY & SHOP -->
  {#if activeTab === 'armory'}
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Sticky Live Fitting Room Preview -->
      <div class="lg:col-span-5 lg:sticky lg:top-6 cavern-card jade-glow rounded-3xl p-4 sm:p-5 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <span class="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-400 block">Live Fitting Room</span>
            <h2 class="font-display text-lg font-bold text-zinc-50">
              {previewItem ? `Previewing: ${previewItem.name}` : `${goblin?.name || 'Gribble'}’s Loadout`}
            </h2>
          </div>
          {#if previewItem}
            <button
              type="button"
              onclick={() => (previewItem = null)}
              class="text-xs px-2.5 py-1 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 font-bold flex items-center gap-1 cursor-pointer"
            >
              <X class="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          {/if}
        </div>

        <GoblinAvatar showScene={true} showSpeech={false} interactive={true} {previewOverrides} />

        <!-- Equipped Slot Summary -->
        <div class="grid grid-cols-2 gap-2">
          {#each [
            { slot: 'hat', label: 'Headgear', icon: Crown },
            { slot: 'held', label: 'Held Gear', icon: Swords },
            { slot: 'aura', label: 'Familiar / Aura', icon: Sparkles },
            { slot: 'cavern', label: 'Cavern Decor', icon: Trees },
          ] as s}
            {@const equippedId = getEquippedItemId(s.slot as ArmorySlot)}
            {@const equippedDef = equippedId ? ARMORY_BY_ID[equippedId] : null}
            {@const SlotIcon = s.icon}
            <div class="cavern-inset rounded-2xl p-2.5 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <span class="text-[10px] uppercase tracking-wider font-bold text-zinc-500 flex items-center gap-1">
                  <SlotIcon class="w-3 h-3" /> {s.label}
                </span>
                <span class="text-xs font-bold {equippedDef ? 'text-zinc-100' : 'text-zinc-500'} block truncate mt-0.5">
                  {equippedDef ? equippedDef.name : 'None equipped'}
                </span>
              </div>
              {#if equippedDef}
                <button
                  type="button"
                  onclick={() => toggleEquipItem(equippedDef.id)}
                  class="text-[10px] font-bold text-zinc-400 hover:text-rose-300 px-1.5 py-0.5 rounded-lg bg-white/[0.04] cursor-pointer shrink-0"
                  title="Unequip"
                >
                  Off
                </button>
              {/if}
            </div>
          {/each}
        </div>
      </div>

      <!-- Shop Inventory Catalog -->
      <div class="lg:col-span-7 space-y-4">
        <!-- Category Filter Chips -->
        <div class="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {#each ARMORY_SLOTS as cat}
            <button
              type="button"
              onclick={() => (selectedSlot = cat.id)}
              class="shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer {selectedSlot === cat.id
                ? 'bg-amber-500/18 border-amber-400/40 text-amber-200'
                : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.08] text-zinc-400 hover:text-zinc-200'}"
            >
              {cat.label}
            </button>
          {/each}
        </div>

        <!-- Shop Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {#each filteredItems as item (item.id)}
            {@const owned = isOwned(item.id)}
            {@const qty = getItemQuantity(item.id)}
            {@const equipped = isEquipped(item.id)}
            {@const canAfford = gold >= item.price}
            {@const isPreviewing = previewItem?.id === item.id}
            <div
              class="cavern-card rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all {equipped
                ? 'border-emerald-400/45 shadow-[0_0_24px_-10px_rgba(45,212,160,0.35)]'
                : isPreviewing
                  ? 'border-amber-400/45'
                  : 'hover:border-white/[0.2]'}"
            >
              <div class="space-y-2.5">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <div
                      class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
                      style="background: {item.accent}1a; border-color: {item.accent}45; color: {item.accent};"
                    >
                      {#if item.slot === 'hat'}
                        <Crown class="w-4 h-4" />
                      {:else if item.slot === 'held'}
                        <Swords class="w-4 h-4" />
                      {:else if item.slot === 'aura'}
                        <Sparkles class="w-4 h-4" />
                      {:else if item.slot === 'cavern'}
                        <Trees class="w-4 h-4" />
                      {:else}
                        <Cookie class="w-4 h-4" />
                      {/if}
                    </div>
                    <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border {rarityBadge(item.rarity)}">
                      {item.rarity}
                    </span>
                  </div>
                  <span class="font-mono text-xs font-extrabold text-amber-300 flex items-center gap-1 mt-1">
                    <Coins class="w-3.5 h-3.5" />
                    {item.price}g
                  </span>
                </div>

                <div>
                  <h3 class="text-sm font-bold text-zinc-100 leading-snug">{item.name}</h3>
                  <p class="text-[11px] font-semibold text-emerald-300/90 mt-0.5">{item.tagline}</p>
                  <p class="text-[11px] text-zinc-400 mt-1 leading-relaxed">{item.lore}</p>
                </div>
              </div>

              <!-- Action Row -->
              <div class="pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
                {#if item.isConsumable}
                  {#if qty > 0}
                    <button
                      type="button"
                      onclick={() => feedGoblinSnack(item.id)}
                      class="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/35 text-emerald-200 font-bold text-xs transition-all cursor-pointer active:scale-95"
                    >
                      <Cookie class="w-3.5 h-3.5" />
                      <span>Feed (×{qty})</span>
                    </button>
                  {/if}
                  <button
                    type="button"
                    disabled={!canAfford}
                    onclick={() => buyArmoryItem(item.id)}
                    class="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-extrabold text-xs transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed {canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                      : 'bg-white/[0.05] text-zinc-500 border border-white/[0.08]'}"
                  >
                    <span>Buy ({item.price}g)</span>
                  </button>
                {:else if owned}
                  <button
                    type="button"
                    onclick={() => {
                      previewItem = null;
                      toggleEquipItem(item.id);
                    }}
                    class="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer active:scale-95 {equipped
                      ? 'bg-emerald-500/18 border border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/25'
                      : 'bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-zinc-100'}"
                  >
                    {#if equipped}
                      <Check class="w-3.5 h-3.5" />
                      <span>Equipped (Tap to Remove)</span>
                    {:else}
                      <Wand2 class="w-3.5 h-3.5 text-emerald-400" />
                      <span>Equip on Gribble</span>
                    {/if}
                  </button>
                {:else}
                  <button
                    type="button"
                    onclick={() => (previewItem = isPreviewing ? null : item)}
                    class="px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all cursor-pointer {isPreviewing
                      ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.1] text-zinc-300'}"
                    title="Try on Gribble"
                  >
                    <Eye class="w-3.5 h-3.5" />
                    <span>Try</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onclick={() => {
                      previewItem = null;
                      buyArmoryItem(item.id);
                    }}
                    class="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-extrabold text-xs transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed {canAfford
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-zinc-950'
                      : 'bg-white/[0.05] text-zinc-500 border border-white/[0.08]'}"
                  >
                    <span>{canAfford ? `Buy • ${item.price}g` : `Need ${item.price - gold}g more`}</span>
                  </button>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      </div>
    </div>

  <!-- TAB 2: QUEST BOARD -->
  {:else if activeTab === 'quests'}
    <div class="space-y-6">
      {#if showNewQuestForm}
        <form onsubmit={submitNewQuest} class="cavern-card rounded-3xl p-5 space-y-4 border-emerald-400/30">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="font-display text-lg font-bold text-zinc-50">Post a Personal Bounty</h3>
              <p class="text-xs text-zinc-400">Turn any habit, training block, or personal milestone into XP & Gold.</p>
            </div>
            <button
              type="button"
              onclick={() => (showNewQuestForm = false)}
              class="w-8 h-8 rounded-xl bg-white/[0.05] flex items-center justify-center text-zinc-400 hover:text-zinc-100 cursor-pointer"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label for="q-title" class="text-zinc-400 font-bold block mb-1">Quest Title</label>
              <input
                id="q-title"
                type="text"
                required
                placeholder="e.g. Read 20 Pages Before Bed"
                bind:value={newTitle}
                class="w-full bg-[#090d12] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-emerald-400/50"
              />
            </div>

            <div>
              <label for="q-desc" class="text-zinc-400 font-bold block mb-1">Flavor / Note</label>
              <input
                id="q-desc"
                type="text"
                placeholder="e.g. No phone scrolling after 10pm"
                bind:value={newDesc}
                class="w-full bg-[#090d12] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-emerald-400/50"
              />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="q-cat" class="text-zinc-400 font-bold block mb-1">Category</label>
                <select
                  id="q-cat"
                  bind:value={newCategory}
                  class="w-full bg-[#090d12] border border-white/[0.1] rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-emerald-400/50"
                >
                  <option>Workout</option>
                  <option>Steps</option>
                  <option>Sleep</option>
                  <option>Recovery</option>
                  <option>Treasury</option>
                  <option>Habit</option>
                </select>
              </div>
              <div>
                <label for="q-target" class="text-zinc-400 font-bold block mb-1">Target Steps / Count</label>
                <input
                  id="q-target"
                  type="number"
                  min="1"
                  max="1000"
                  bind:value={newTarget}
                  class="w-full bg-[#090d12] border border-white/[0.1] rounded-xl px-3 py-2.5 text-sm font-mono text-zinc-100 focus:outline-none focus:border-emerald-400/50"
                />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="q-xp" class="text-zinc-400 font-bold block mb-1">XP Reward</label>
                <input
                  id="q-xp"
                  type="number"
                  min="10"
                  max="500"
                  bind:value={newRewardXp}
                  class="w-full bg-[#090d12] border border-white/[0.1] rounded-xl px-3 py-2.5 text-sm font-mono text-emerald-300 focus:outline-none focus:border-emerald-400/50"
                />
              </div>
              <div>
                <label for="q-gold" class="text-zinc-400 font-bold block mb-1">Gold Reward</label>
                <input
                  id="q-gold"
                  type="number"
                  min="5"
                  max="200"
                  bind:value={newRewardGold}
                  class="w-full bg-[#090d12] border border-white/[0.1] rounded-xl px-3 py-2.5 text-sm font-mono text-amber-300 focus:outline-none focus:border-amber-400/50"
                />
              </div>
            </div>
          </div>

          <div class="flex justify-end gap-2">
            <button
              type="button"
              onclick={() => (showNewQuestForm = false)}
              class="px-4 py-2 rounded-xl text-xs font-bold text-zinc-400 hover:text-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs cursor-pointer"
            >
              Post Bounty
            </button>
          </div>
        </form>
      {/if}

      <div class="space-y-3">
        <h2 class="font-display text-lg font-bold text-zinc-100 flex items-center gap-2">
          <ScrollText class="w-5 h-5 text-amber-400" />
          <span>Active Bounties ({activeQuests.length})</span>
        </h2>

        {#if activeQuests.length === 0}
          <div class="cavern-card rounded-3xl p-8 text-center space-y-2">
            <p class="text-sm font-bold text-zinc-200">No open quests right now!</p>
            <p class="text-xs text-zinc-400">Post a custom quest above or sync your Garmin watch to trigger new challenges.</p>
          </div>
        {:else}
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            {#each activeQuests as quest (quest.id)}
              <QuestCard {quest} />
            {/each}
          </div>
        {/if}
      </div>

      {#if claimedQuests.length > 0}
        <div class="space-y-3 opacity-80">
          <h3 class="text-sm font-bold text-zinc-400 flex items-center gap-2">
            <CheckCircle2 class="w-4 h-4 text-emerald-400" />
            <span>Claimed Archive ({claimedQuests.length})</span>
          </h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {#each claimedQuests as quest (quest.id)}
              <QuestCard {quest} />
            {/each}
          </div>
        </div>
      {/if}
    </div>

  <!-- TAB 3: EVOLUTION PATH -->
  {:else}
    <div class="cavern-card rounded-3xl p-5 md:p-6 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-4">
        <div>
          <h2 class="font-display text-xl font-bold text-zinc-50">Goblin Evolution Ranks</h2>
          <p class="text-xs text-zinc-400 mt-0.5">Every workout, sleep score, and daily ritual levels Gribble toward Warlord status.</p>
        </div>
        <span class="text-xs px-3 py-1 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-400/30">
          Current: {goblin?.evolution_rank || 'Cave Scamp'} (Lv.{level})
        </span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {#each EVOLUTION_RANKS as evo}
          {@const isCurrent = goblin?.evolution_rank === evo.rank}
          {@const isUnlocked = level >= evo.minLevel}
          <div
            class="rounded-2xl p-4 border transition-all {isCurrent
              ? 'bg-amber-500/[0.08] border-amber-400/45 hearth-glow'
              : isUnlocked
                ? 'bg-emerald-500/[0.05] border-emerald-400/25'
                : 'cavern-inset opacity-75'}"
          >
            <div class="flex items-center justify-between mb-2.5">
              <span
                class="w-8 h-8 rounded-xl flex items-center justify-center border"
                style="background: {evo.accent}20; border-color: {evo.accent}50; color: {evo.accent};"
              >
                {#if evo.minLevel >= 26}
                  <Crown class="w-4 h-4" />
                {:else if evo.minLevel >= 19}
                  <Shield class="w-4 h-4" />
                {:else if evo.minLevel >= 8}
                  <Swords class="w-4 h-4" />
                {:else}
                  <Sparkles class="w-4 h-4" />
                {/if}
              </span>
              <span
                class="text-[11px] font-mono px-2.5 py-0.5 rounded-full font-bold {isCurrent
                  ? 'bg-amber-400 text-zinc-950'
                  : isUnlocked
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/[0.06] text-zinc-400'}"
              >
                {evo.levels}
              </span>
            </div>
            <h3 class="font-display text-base font-bold {isCurrent ? 'text-amber-300' : 'text-zinc-100'}">
              {evo.rank}
            </h3>
            <p class="text-xs text-zinc-400 mt-1 leading-relaxed">{evo.desc}</p>
          </div>
        {/each}
      </div>
    </div>
  {/if}
</div>
