<script lang="ts">
  import { onMount } from 'svelte';
  import {
    goblinState,
    loadAllGoblinData,
    completeDailyRitual,
    feedGoblinSnack,
    setGoblinSpeech,
    spawnGoblinParticle,
    triggerGoblinAnimation,
  } from '$lib/state/goblin.svelte';
  import {
    biometricsState,
    loadLatestBiometrics,
    loadHealthInsights,
    loadActivities,
    logQuickVitalityCheckin,
  } from '$lib/state/biometrics.svelte';
  import { caritState, loadTodayCaritSummary } from '$lib/state/carit.svelte';
  import { facenameState, loadTodayFaceNameSummary } from '$lib/state/facename.svelte';
  import { vismotorState, loadTodayVismotorSummary } from '$lib/state/vismotor.svelte';
  import { ARMORY_BY_ID, DAILY_RITUALS } from '$lib/data/armory';
  import GoblinAvatar from '$lib/components/GoblinAvatar.svelte';
  import BiometricGauge from '$lib/components/BiometricGauge.svelte';
  import MedGemmaCard from '$lib/components/MedGemmaCard.svelte';
  import QuestCard from '$lib/components/QuestCard.svelte';
  import {
    Activity,
    Brain,
    Calendar,
    Check,
    ChevronRight,
    Coins,
    Cookie,
    Droplets,
    Flame,
    Heart,
    HeartHandshake,
    MessageSquare,
    Moon,
    Plus,
    SlidersHorizontal,
    Sparkles,
    Swords,
    Utensils,
    Wind,
    X,
    Zap,
  } from 'lucide-svelte';

  let bio = $derived(biometricsState.current);
  let goblin = $derived(goblinState.profile);
  let activities = $derived(biometricsState.activities || []);
  let activeQuests = $derived(
    (goblinState.quests || [])
      .filter((q) => !q.is_claimed)
      .sort((a, b) => Number(b.is_completed) - Number(a.is_completed))
      .slice(0, 2)
  );
  let ownedSnacks = $derived(
    (goblinState.inventory || [])
      .filter((i) => i.slot === 'snack' && i.quantity > 0 && ARMORY_BY_ID[i.item_id])
      .map((i) => ({ ...ARMORY_BY_ID[i.item_id], quantity: i.quantity }))
  );

  let todayCarit = $derived(caritState.todaySummary);
  let todayFaceName = $derived(facenameState.todaySummary);
  let todayVismotor = $derived(vismotorState.todaySummary);

  let showSnackPouch = $state(false);
  let showCheckinModal = $state(false);

  // Quick Vitality Check-in form state
  let checkinBattery = $state(80);
  let checkinSteps = $state(6500);
  let checkinSleep = $state(82);
  let checkinStress = $state(28);
  let checkinRhr = $state(56);
  let isSavingCheckin = $state(false);

  let xpPercent = $derived(
    goblin && goblin.xp_to_next_level > 0
      ? Math.min(100, Math.round((goblin.xp / goblin.xp_to_next_level) * 100))
      : 0
  );

  let ritualsDoneCount = $derived(goblinState.dailyRituals.length);
  let totalSnacksCount = $derived(ownedSnacks.reduce((a, s) => a + s.quantity, 0));

  let weekStreakDots = $derived.by(() => {
    const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const now = new Date();
    const todayIdx = (now.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const streakCount = goblin?.streak_days ?? 0;
    return labels.map((label, idx) => {
      const daysBack = todayIdx - idx;
      const isToday = idx === todayIdx;
      const isLit = daysBack >= 0 && daysBack < streakCount;
      return { label, isToday, isLit };
    });
  });

  let greeting = $derived.by(() => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Evening in the cavern';
  });

  function openCheckinModal() {
    checkinBattery = bio?.body_battery && bio.body_battery > 0 ? bio.body_battery : 80;
    checkinSteps = bio?.steps && bio.steps > 0 ? bio.steps : 6500;
    checkinSleep = bio?.sleep_score && bio.sleep_score > 0 ? bio.sleep_score : 82;
    checkinStress = bio?.stress_level && bio.stress_level > 0 ? bio.stress_level : 28;
    checkinRhr = bio?.resting_hr && bio.resting_hr > 0 ? bio.resting_hr : 56;
    showCheckinModal = true;
  }

  async function submitVitalityCheckin() {
    isSavingCheckin = true;
    try {
      await logQuickVitalityCheckin({
        body_battery: checkinBattery,
        steps: checkinSteps,
        sleep_score: checkinSleep,
        stress_level: checkinStress,
        resting_hr: checkinRhr,
      });
      showCheckinModal = false;
    } finally {
      isSavingCheckin = false;
    }
  }

  function handleQuickPet() {
    triggerGoblinAnimation('hop');
    spawnGoblinParticle('♥', 'coral');
    setGoblinSpeech('HEHE! Ear scratches give +100% dungeon confidence!');
  }

  onMount(async () => {
    try {
      await Promise.all([
        loadAllGoblinData(),
        loadLatestBiometrics(),
        loadActivities(6),
        loadHealthInsights(),
        loadTodayCaritSummary(),
        loadTodayFaceNameSummary(),
        loadTodayVismotorSummary(),
      ]);
    } catch (e) {
      console.error('Error loading cavern dashboard:', e);
    }
  });
</script>

<div class="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 w-full space-y-6 pb-10">
  <!-- Top Sanctuary Header -->
  <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
    <div>
      <p class="text-xs font-bold uppercase tracking-[0.16em] text-emerald-400/90">{greeting}</p>
      <h1 class="font-display text-2xl sm:text-3xl font-bold text-zinc-50 mt-0.5 flex flex-wrap items-center gap-2.5">
        <span>{goblin?.name || 'Gribble'}’s Cavern</span>
        <span class="font-sans text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-400/30">
          {goblin?.evolution_rank || 'Cave Scamp'}
        </span>
      </h1>
    </div>

    <div class="flex items-center gap-2">
      <button
        type="button"
        onclick={openCheckinModal}
        class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.1] text-zinc-200 text-xs font-bold transition-all cursor-pointer active:scale-95"
      >
        <SlidersHorizontal class="w-3.5 h-3.5 text-emerald-400" />
        <span>Quick Vitals</span>
      </button>
      <a
        href="/biometrics"
        class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/14 hover:bg-emerald-500/22 border border-emerald-400/30 text-emerald-200 text-xs font-bold transition-all"
      >
        <Activity class="w-3.5 h-3.5" />
        <span>Watch & GPS</span>
      </a>
    </div>
  </div>

  <!-- HERO SANCTUARY SPLIT -->
  <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
    <!-- LEFT: LIVING CAVERN DIORAMA & COMPANION STAGE -->
    <div class="xl:col-span-5 cavern-card jade-glow rounded-3xl p-4 sm:p-5 flex flex-col gap-4 relative overflow-hidden">
      <!-- Stage Status Strip -->
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span class="text-xs font-bold text-zinc-200">{goblin?.mood || 'Energetic'}</span>
          <span class="text-xs text-zinc-500">• Energy {goblin?.energy ?? 85}%</span>
        </div>

        <div class="flex items-center gap-2">
          <span class="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2.5 py-1 rounded-full bg-orange-500/12 text-orange-300 border border-orange-400/25">
            <Flame class="w-3 h-3" />
            {goblin?.streak_days ?? 0}d
          </span>
          <a
            href="/quests"
            class="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-300 border border-amber-400/25 hover:bg-amber-500/20 transition-colors"
          >
            <Coins class="w-3 h-3" />
            {(goblin?.gold ?? 0).toLocaleString()}g
          </a>
        </div>
      </div>

      <!-- Animated Living Cavern + Gribble -->
      <GoblinAvatar showScene={true} showSpeech={true} interactive={true} />

      <!-- Compact Level & XP Bar -->
      <div class="cavern-inset rounded-2xl px-3.5 py-2.5">
        <div class="flex items-center justify-between text-[11px] font-bold mb-1.5">
          <span class="text-zinc-300">
            Level <span class="text-emerald-300 font-mono">{goblin?.level || 1}</span>
          </span>
          <span class="font-mono text-zinc-400">
            {goblin?.xp || 0} / {goblin?.xp_to_next_level || 200} XP
          </span>
        </div>
        <div class="w-full h-2 bg-[#06090d] rounded-full overflow-hidden border border-white/[0.06]">
          <div
            class="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-300 rounded-full transition-all duration-500"
            style="width: {xpPercent}%;"
          ></div>
        </div>
      </div>

      <!-- Tactile Companion Action Bar -->
      <div class="grid grid-cols-4 gap-2">
        <button
          type="button"
          onclick={handleQuickPet}
          class="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-2xl bg-white/[0.04] hover:bg-rose-500/14 border border-white/[0.08] hover:border-rose-400/35 text-zinc-200 hover:text-rose-200 text-[11px] font-bold transition-all cursor-pointer active:scale-95"
        >
          <Heart class="w-4 h-4 text-rose-400" />
          <span>Pet</span>
        </button>

        <button
          type="button"
          onclick={() => (showSnackPouch = !showSnackPouch)}
          class="relative flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-2xl border text-[11px] font-bold transition-all cursor-pointer active:scale-95 {showSnackPouch
            ? 'bg-amber-500/18 border-amber-400/45 text-amber-200'
            : 'bg-white/[0.04] hover:bg-amber-500/14 border-white/[0.08] hover:border-amber-400/35 text-zinc-200 hover:text-amber-200'}"
        >
          {#if totalSnacksCount > 0}
            <span class="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-zinc-950 font-mono text-[10px] font-extrabold flex items-center justify-center leading-none">
              {totalSnacksCount}
            </span>
          {/if}
          <Cookie class="w-4 h-4 text-amber-400" />
          <span>Snacks</span>
        </button>

        <a
          href="/quests?tab=armory"
          class="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-2xl bg-white/[0.04] hover:bg-emerald-500/14 border border-white/[0.08] hover:border-emerald-400/35 text-zinc-200 hover:text-emerald-200 text-[11px] font-bold transition-all"
        >
          <Swords class="w-4 h-4 text-emerald-400" />
          <span>Armory</span>
        </a>

        <a
          href="/chat"
          class="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-2xl bg-white/[0.04] hover:bg-sky-500/14 border border-white/[0.08] hover:border-sky-400/35 text-zinc-200 hover:text-sky-200 text-[11px] font-bold transition-all"
        >
          <MessageSquare class="w-4 h-4 text-sky-400" />
          <span>Chat</span>
        </a>
      </div>

      <!-- Expandable Snack Pouch -->
      {#if showSnackPouch}
        <div class="cavern-inset rounded-2xl p-3 space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold uppercase tracking-wider text-amber-300">Gribble’s Snack Pouch</span>
            <a href="/quests?tab=armory" class="text-[11px] font-bold text-emerald-400 hover:underline">
              Buy More →
            </a>
          </div>
          {#if ownedSnacks.length === 0}
            <p class="text-xs text-zinc-400 py-1">
              Pouch is empty! Visit the <a href="/quests?tab=armory" class="text-amber-300 underline font-semibold">Armory Shop</a> to grab truffles & elixirs with your gold.
            </p>
          {:else}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {#each ownedSnacks as snack (snack.id)}
                <button
                  type="button"
                  onclick={() => feedGoblinSnack(snack.id)}
                  class="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.04] hover:bg-amber-500/14 border border-white/[0.08] hover:border-amber-400/35 text-left transition-all cursor-pointer active:scale-95"
                >
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-zinc-100 truncate">{snack.name}</div>
                    <div class="text-[10px] text-emerald-300 font-mono">{snack.tagline}</div>
                  </div>
                  <span class="ml-2 shrink-0 px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 font-mono text-[11px] font-bold">
                    ×{snack.quantity}
                  </span>
                </button>
              {/each}
            </div>
          {/if}
        </div>
      {/if}

      <!-- 7-Day Cavern Streak Rhythm -->
      <div class="cavern-inset rounded-2xl p-3.5 space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold text-zinc-300 flex items-center gap-1.5">
            <Flame class="w-3.5 h-3.5 text-orange-400" />
            <span>Weekly Cavern Rhythm</span>
          </span>
          <span class="text-[11px] font-mono font-bold text-orange-300">
            {goblin?.streak_days ?? 0} day streak
          </span>
        </div>
        <div class="grid grid-cols-7 gap-1.5">
          {#each weekStreakDots as d}
            <div class="flex flex-col items-center gap-1">
              <div
                class="w-full h-7 rounded-xl border flex items-center justify-center transition-all {d.isLit
                  ? 'bg-gradient-to-b from-amber-400/25 to-orange-500/20 border-amber-400/45 text-amber-300 shadow-[0_0_12px_rgba(245,166,35,0.2)]'
                  : d.isToday
                    ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-300'
                    : 'bg-white/[0.02] border-white/[0.06] text-zinc-600'}"
              >
                {#if d.isLit}
                  <Flame class="w-3.5 h-3.5" />
                {:else}
                  <span class="w-1.5 h-1.5 rounded-full {d.isToday ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-700'}"></span>
                {/if}
              </div>
              <span class="text-[10px] font-mono font-bold {d.isToday ? 'text-emerald-300' : 'text-zinc-500'}">
                {d.label}
              </span>
            </div>
          {/each}
        </div>
      </div>
    </div>

    <!-- RIGHT: TODAY'S VITALITY, DAILY RITUALS & ACTIVE BOUNTIES -->
    <div class="xl:col-span-7 flex flex-col gap-5">
      <!-- 2x2 Vitality Gauges -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <BiometricGauge
          label="Body Battery"
          value={bio?.body_battery || 0}
          max={100}
          unit="%"
          subtitle={bio && bio.body_battery > 0 ? 'Energy Reserves' : 'Tap Quick Vitals or Sync'}
          color="emerald"
          iconKey="battery"
        />

        <BiometricGauge
          label="Daily Steps"
          value={bio?.steps || 0}
          max={bio?.step_goal || 10000}
          unit={`/ ${((bio?.step_goal || 10000) / 1000).toFixed(0)}k`}
          subtitle={bio && bio.steps > 0
            ? `${Math.round((bio.steps / (bio.step_goal || 10000)) * 100)}% of daily goal`
            : 'Ready to walk'}
          color="cyan"
          iconKey="steps"
        />

        <a href="/sleep" class="block">
          <BiometricGauge
            label="Sleep Score"
            value={bio?.sleep_score || 0}
            max={100}
            unit="/100"
            subtitle={bio && bio.sleep_score > 0
              ? bio.sleep_score >= 80
                ? 'Restorative Night'
                : 'Fair Recovery'
              : 'Open Sleep Lab'}
            color="purple"
            iconKey="sleep"
          />
        </a>

        <BiometricGauge
          label="Stress Level"
          value={bio?.stress_level || 0}
          max={100}
          subtitle={bio && bio.stress_level > 0
            ? bio.stress_level < 35
              ? `Calm • RHR ${bio.resting_hr || '--'} bpm`
              : `Elevated • RHR ${bio.resting_hr || '--'} bpm`
            : 'No Stress Data'}
          color={bio && bio.stress_level > 50 ? 'rose' : 'gold'}
          iconKey="stress"
        />
      </div>

      <!-- DAILY RITUALS STRIP (One-Tap Micro-Habits Loop) -->
      <div class="cavern-card rounded-3xl p-4 sm:p-5 space-y-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-display text-base sm:text-lg font-bold text-zinc-50 flex items-center gap-2">
              <span>Daily Cavern Rituals</span>
              <span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                {ritualsDoneCount} / {DAILY_RITUALS.length}
              </span>
            </h2>
            <p class="text-xs text-zinc-400">One-tap check-ins that fuel Gribble, earn gold & protect your streak.</p>
          </div>
          <span class="text-[11px] font-bold text-amber-300 font-mono flex items-center gap-1">
            <Sparkles class="w-3.5 h-3.5" />
            +XP & Gold
          </span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {#each DAILY_RITUALS as ritual (ritual.key)}
            {@const done = goblinState.dailyRituals.includes(ritual.key)}
            <button
              type="button"
              onclick={() => completeDailyRitual(ritual.key)}
              class="rounded-2xl p-3 border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer active:scale-95 {done
                ? 'bg-emerald-500/14 border-emerald-400/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'bg-[#090d12]/80 hover:bg-white/[0.05] border-white/[0.08] hover:border-amber-400/35'}"
            >
              <div class="flex items-center justify-between">
                <div
                  class="w-7 h-7 rounded-xl flex items-center justify-center {done
                    ? 'bg-emerald-400 text-zinc-950'
                    : 'bg-white/[0.06] text-zinc-300'}"
                >
                  {#if done}
                    <Check class="w-4 h-4 stroke-[3]" />
                  {:else if ritual.key === 'hydrate'}
                    <Droplets class="w-3.5 h-3.5 text-sky-400" />
                  {:else if ritual.key === 'breath'}
                    <Wind class="w-3.5 h-3.5 text-indigo-400" />
                  {:else if ritual.key === 'move'}
                    <Flame class="w-3.5 h-3.5 text-emerald-400" />
                  {:else if ritual.key === 'fuel'}
                    <Utensils class="w-3.5 h-3.5 text-amber-400" />
                  {:else}
                    <HeartHandshake class="w-3.5 h-3.5 text-rose-400" />
                  {/if}
                </div>
                <span class="font-mono text-[10px] font-bold {done ? 'text-emerald-300' : 'text-amber-300/90'}">
                  {done ? 'Done' : `+${ritual.goldReward}g`}
                </span>
              </div>
              <div>
                <div class="text-xs font-bold {done ? 'text-emerald-200 line-through decoration-emerald-400/60' : 'text-zinc-100'} leading-tight">
                  {ritual.shortLabel}
                </div>
                <div class="text-[10px] text-zinc-500 mt-0.5 font-mono">+{ritual.xpReward} XP</div>
              </div>
            </button>
          {/each}
        </div>
      </div>

      <!-- ACTIVE BOUNTIES PREVIEW -->
      <div class="space-y-3">
        <div class="flex items-center justify-between px-0.5">
          <h2 class="font-display text-base sm:text-lg font-bold text-zinc-100 flex items-center gap-2">
            <Swords class="w-4 h-4 text-amber-400" />
            <span>Active Bounties</span>
          </h2>
          <a
            href="/quests"
            class="text-xs font-bold text-amber-300 hover:text-amber-200 flex items-center gap-1 transition-colors"
          >
            <span>Quest Board & Armory ({(goblinState.quests || []).length})</span>
            <ChevronRight class="w-3.5 h-3.5" />
          </a>
        </div>

        {#if activeQuests.length > 0}
          <div class="grid grid-cols-1 gap-3">
            {#each activeQuests as quest (quest.id)}
              <QuestCard {quest} />
            {/each}
          </div>
        {:else}
          <div class="cavern-card rounded-2xl p-5 flex items-center justify-between gap-4">
            <div>
              <p class="text-sm font-bold text-zinc-100">All current bounties claimed!</p>
              <p class="text-xs text-zinc-400 mt-0.5">Post a custom personal quest or spend your gold in Gribble’s Armory.</p>
            </div>
            <a
              href="/quests"
              class="shrink-0 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs"
            >
              Open Armory
            </a>
          </div>
        {/if}
      </div>
    </div>
  </div>

  <!-- CURATED BENTO LAUNCHPAD (Replaces the 8 giant stacked rainbow banners!) -->
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    <!-- Bento 1: Rest & Mindfulness -->
    <div class="cavern-card rounded-3xl p-5 flex flex-col justify-between gap-4">
      <div>
        <div class="flex items-center justify-between mb-2">
          <span class="text-[10px] font-bold uppercase tracking-[0.14em] text-indigo-300">Rest & Recovery</span>
          <Moon class="w-4 h-4 text-indigo-400" />
        </div>
        <h3 class="font-display text-lg font-bold text-zinc-50">Mind & Body Sanctuary</h3>
        <p class="text-xs text-zinc-400 mt-1 leading-relaxed">
          Sleep stages, guided somatic yoga, breathwork visualizers, and confidential CBT reframing.
        </p>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <a
          href="/sleep"
          class="flex items-center justify-between px-3 py-2 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/18 border border-indigo-400/20 text-xs font-bold text-indigo-200 transition-colors"
        >
          <span>Sleep Lab</span>
          <ChevronRight class="w-3.5 h-3.5" />
        </a>
        <a
          href="/meditation"
          class="flex items-center justify-between px-3 py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/18 border border-sky-400/20 text-xs font-bold text-sky-200 transition-colors"
        >
          <span>Breath</span>
          <ChevronRight class="w-3.5 h-3.5" />
        </a>
        <a
          href="/yoga"
          class="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/18 border border-emerald-400/20 text-xs font-bold text-emerald-200 transition-colors"
        >
          <span>Yoga Flow</span>
          <ChevronRight class="w-3.5 h-3.5" />
        </a>
        <a
          href="/therapy"
          class="flex items-center justify-between px-3 py-2 rounded-xl bg-teal-500/10 hover:bg-teal-500/18 border border-teal-400/20 text-xs font-bold text-teal-200 transition-colors"
        >
          <span>CBT Room</span>
          <ChevronRight class="w-3.5 h-3.5" />
        </a>
      </div>
    </div>

    <!-- Bento 2: Cognitive Brain Gym -->
    <div class="cavern-card rounded-3xl p-5 flex flex-col justify-between gap-4">
      <div>
        <div class="flex items-center justify-between mb-2">
          <span class="text-[10px] font-bold uppercase tracking-[0.14em] text-purple-300">Cognitive Drills</span>
          <Brain class="w-4 h-4 text-purple-400" />
        </div>
        <h3 class="font-display text-lg font-bold text-zinc-50">Brain Gym Readiness</h3>
        <p class="text-xs text-zinc-400 mt-1 leading-relaxed">
          60–90 second neuroscience tasks tracking reaction speed, memory recall, and focus control.
        </p>
      </div>
      <div class="space-y-2">
        <a
          href="/carit"
          class="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-purple-500/15 border border-white/[0.08] hover:border-purple-400/30 text-xs font-bold text-zinc-200 transition-colors"
        >
          <span class="flex items-center gap-2">
            <Brain class="w-3.5 h-3.5 text-purple-400" />
            <span>CARIT Focus</span>
          </span>
          <span class="font-mono text-[11px] text-purple-300">
            {todayCarit?.hasCompletedToday ? `${todayCarit.latestScore}/100` : 'Start →'}
          </span>
        </a>
        <a
          href="/facename"
          class="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-pink-500/15 border border-white/[0.08] hover:border-pink-400/30 text-xs font-bold text-zinc-200 transition-colors"
        >
          <span class="flex items-center gap-2">
            <Sparkles class="w-3.5 h-3.5 text-pink-400" />
            <span>Face-Name Memory</span>
          </span>
          <span class="font-mono text-[11px] text-pink-300">
            {todayFaceName?.hasCompletedToday ? `${todayFaceName.latestScore}/100` : 'Start →'}
          </span>
        </a>
        <a
          href="/vismotor"
          class="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-cyan-500/15 border border-white/[0.08] hover:border-cyan-400/30 text-xs font-bold text-zinc-200 transition-colors"
        >
          <span class="flex items-center gap-2">
            <Zap class="w-3.5 h-3.5 text-cyan-400" />
            <span>Visuomotor Reflex</span>
          </span>
          <span class="font-mono text-[11px] text-cyan-300">
            {todayVismotor?.hasCompletedToday ? `${todayVismotor.latestScore}/100` : 'Start →'}
          </span>
        </a>
      </div>
    </div>

    <!-- Bento 3: Workouts, Meals & Daily Timeline -->
    <div class="cavern-card rounded-3xl p-5 flex flex-col justify-between gap-4">
      <div>
        <div class="flex items-center justify-between mb-2">
          <span class="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-300">Activity & Fuel</span>
          <Flame class="w-4 h-4 text-amber-400" />
        </div>
        <h3 class="font-display text-lg font-bold text-zinc-50">Recent Expeditions</h3>
      </div>

      {#if activities.length > 0}
        <div class="space-y-2">
          {#each activities.slice(0, 2) as act (act.id)}
            <a
              href="/biometrics"
              class="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.07] transition-colors"
            >
              <div class="min-w-0">
                <div class="text-xs font-bold text-zinc-100 truncate">{act.title || act.activity_type}</div>
                <div class="text-[10px] text-zinc-400 font-mono mt-0.5">
                  {Math.round(act.duration_sec / 60)}m{#if act.distance_meters > 0} • {(act.distance_meters / 1000).toFixed(1)} km{/if}
                </div>
              </div>
              <div class="text-right shrink-0 font-mono">
                <div class="text-[11px] font-bold text-amber-300">{act.calories} kcal</div>
                <div class="text-[10px] text-rose-300">{act.avg_hr} bpm</div>
              </div>
            </a>
          {/each}
        </div>
      {:else}
        <p class="text-xs text-zinc-400 leading-relaxed">
          Sync your Garmin watch via BLE or USB to turn real workouts into Goblin XP & GPS maps.
        </p>
      {/if}

      <div class="grid grid-cols-2 gap-2">
        <a
          href="/vision"
          class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-400/25 text-xs font-bold text-amber-200 transition-colors"
        >
          <Utensils class="w-3.5 h-3.5" />
          <span>Log Meal</span>
        </a>
        <a
          href="/journal"
          class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.1] text-xs font-bold text-zinc-200 transition-colors"
        >
          <Calendar class="w-3.5 h-3.5" />
          <span>Journal</span>
        </a>
      </div>
    </div>
  </div>

  <!-- CLINICAL READINESS COACH -->
  <MedGemmaCard />
</div>

<!-- QUICK VITALITY CHECK-IN MODAL -->
{#if showCheckinModal}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    onclick={(e) => {
      if (e.target === e.currentTarget) showCheckinModal = false;
    }}
    role="dialog"
    tabindex="-1"
    aria-modal="true"
  >
    <div class="w-full max-w-md cavern-card rounded-3xl p-5 sm:p-6 space-y-4">
      <div class="flex items-center justify-between border-b border-white/[0.08] pb-3">
        <div>
          <h3 class="font-display text-lg font-bold text-zinc-50">Quick Vitality Check-in</h3>
          <p class="text-xs text-zinc-400">Manually log today’s numbers when away from your watch</p>
        </div>
        <button
          type="button"
          onclick={() => (showCheckinModal = false)}
          class="w-8 h-8 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] flex items-center justify-center text-zinc-400 hover:text-zinc-100 cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div class="space-y-3.5 text-xs">
        <div>
          <div class="flex justify-between font-bold mb-1">
            <label for="ci-bb" class="text-zinc-300">Body Battery</label>
            <span class="font-mono text-emerald-300">{checkinBattery}%</span>
          </div>
          <input id="ci-bb" type="range" min="5" max="100" bind:value={checkinBattery} class="w-full accent-emerald-400" />
        </div>

        <div>
          <div class="flex justify-between font-bold mb-1">
            <label for="ci-sleep" class="text-zinc-300">Sleep Score</label>
            <span class="font-mono text-indigo-300">{checkinSleep}/100</span>
          </div>
          <input id="ci-sleep" type="range" min="20" max="100" bind:value={checkinSleep} class="w-full accent-indigo-400" />
        </div>

        <div>
          <div class="flex justify-between font-bold mb-1">
            <label for="ci-stress" class="text-zinc-300">Stress Index</label>
            <span class="font-mono text-amber-300">{checkinStress}/100</span>
          </div>
          <input id="ci-stress" type="range" min="5" max="95" bind:value={checkinStress} class="w-full accent-amber-400" />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="ci-steps" class="text-zinc-400 font-semibold block mb-1">Steps Today</label>
            <input
              id="ci-steps"
              type="number"
              min="0"
              max="60000"
              bind:value={checkinSteps}
              class="w-full bg-[#090d12] border border-white/[0.1] rounded-xl px-3 py-2 text-sm font-mono text-zinc-100 focus:outline-none focus:border-emerald-400/50"
            />
          </div>
          <div>
            <label for="ci-rhr" class="text-zinc-400 font-semibold block mb-1">Resting HR (bpm)</label>
            <input
              id="ci-rhr"
              type="number"
              min="35"
              max="120"
              bind:value={checkinRhr}
              class="w-full bg-[#090d12] border border-white/[0.1] rounded-xl px-3 py-2 text-sm font-mono text-zinc-100 focus:outline-none focus:border-emerald-400/50"
            />
          </div>
        </div>
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onclick={() => (showCheckinModal = false)}
          class="px-4 py-2 rounded-xl text-xs font-bold text-zinc-400 hover:text-zinc-200 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isSavingCheckin}
          onclick={submitVitalityCheckin}
          class="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs transition-all cursor-pointer disabled:opacity-50"
        >
          {isSavingCheckin ? 'Saving...' : 'Save & Fuel Gribble'}
        </button>
      </div>
    </div>
  </div>
{/if}
