<script lang="ts">
  import type { GoblinQuest } from '$lib/types/garmin';
  import { claimQuest, incrementQuestProgress, deleteCustomQuest } from '$lib/state/goblin.svelte';
  import {
    CheckCircle2,
    Gift,
    Footprints,
    Moon,
    Dumbbell,
    HeartPulse,
    Flame,
    Coins,
    Sparkles,
    Plus,
    Trash2,
    Wallet,
  } from 'lucide-svelte';

  let { quest }: { quest: GoblinQuest } = $props();

  let isLowerBetter = $derived(quest.target_metric === 'stress_level');

  let progress = $derived.by(() => {
    if (quest.is_completed) return 100;
    if (quest.target_value <= 0) return 0;
    if (isLowerBetter) {
      if (quest.current_value <= 0) return 0;
      return Math.min(99, Math.max(0, Math.round((quest.target_value / quest.current_value) * 100)));
    }
    return Math.min(Math.round((quest.current_value / quest.target_value) * 100), 100);
  });

  function getCategoryStyle(cat: string) {
    switch (cat.toLowerCase()) {
      case 'steps':
        return { icon: Footprints, color: 'text-sky-300', bg: 'bg-sky-500/12 border-sky-400/25' };
      case 'sleep':
        return { icon: Moon, color: 'text-indigo-300', bg: 'bg-indigo-500/12 border-indigo-400/25' };
      case 'workout':
        return { icon: Dumbbell, color: 'text-emerald-300', bg: 'bg-emerald-500/12 border-emerald-400/25' };
      case 'recovery':
        return { icon: HeartPulse, color: 'text-teal-300', bg: 'bg-teal-500/12 border-teal-400/25' };
      case 'treasury':
        return { icon: Wallet, color: 'text-amber-300', bg: 'bg-amber-500/12 border-amber-400/25' };
      default:
        return { icon: Flame, color: 'text-amber-300', bg: 'bg-amber-500/12 border-amber-400/25' };
    }
  }

  let styleInfo = $derived(getCategoryStyle(quest.quest_category));
  let CategoryIcon = $derived(styleInfo.icon);
  let readyToClaim = $derived(quest.is_completed && !quest.is_claimed);
  let canManualIncrement = $derived(
    !quest.is_claimed && !quest.is_completed && (quest.is_custom || quest.target_metric === 'custom')
  );
</script>

<div
  class="cavern-card rounded-2xl p-4 transition-all duration-200 relative overflow-hidden {readyToClaim
    ? 'border-amber-400/50 hearth-glow'
    : 'hover:border-zinc-700/80'}"
>
  <div class="flex items-start justify-between gap-3">
    <div class="flex items-start gap-3 min-w-0">
      <div
        class="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 {readyToClaim
          ? 'bg-amber-500/15 text-amber-300 border-amber-400/40'
          : `${styleInfo.bg} ${styleInfo.color}`}"
      >
        <CategoryIcon class="w-5 h-5" />
      </div>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1.5">
          <span
            class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider {readyToClaim
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
              : 'bg-white/[0.05] text-zinc-400 border border-white/[0.06]'}"
          >
            {quest.quest_category}
          </span>
          {#if quest.is_custom}
            <span class="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
              Custom
            </span>
          {/if}
          {#if quest.is_claimed}
            <span class="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
              <CheckCircle2 class="w-3.5 h-3.5" /> Claimed
            </span>
          {/if}
        </div>
        <h4 class="text-sm font-bold text-zinc-100 mt-1 leading-snug">{quest.title}</h4>
        {#if quest.description}
          <p class="text-xs text-zinc-400 mt-0.5 leading-relaxed">{quest.description}</p>
        {/if}
      </div>
    </div>

    <!-- Rewards Pill -->
    <div class="flex flex-col items-end gap-1.5 shrink-0">
      <div class="flex items-center gap-2 text-[11px] font-bold bg-[#080c11]/80 px-2.5 py-1 rounded-xl border border-amber-500/20">
        <span class="text-emerald-300 flex items-center gap-0.5 font-mono">
          <Sparkles class="w-3 h-3" />+{quest.reward_xp}
        </span>
        <span class="text-zinc-700">|</span>
        <span class="text-amber-300 flex items-center gap-0.5 font-mono">
          <Coins class="w-3 h-3" />{quest.reward_gold}g
        </span>
      </div>
      {#if quest.is_custom && !quest.is_claimed}
        <button
          type="button"
          onclick={() => deleteCustomQuest(quest.id)}
          class="text-zinc-600 hover:text-rose-400 p-1 rounded-lg transition-colors cursor-pointer"
          title="Delete custom quest"
        >
          <Trash2 class="w-3.5 h-3.5" />
        </button>
      {/if}
    </div>
  </div>

  <!-- Progress & Actions -->
  <div class="mt-3.5 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
    <div class="flex-1 min-w-0">
      <div class="flex items-center justify-between text-[11px] font-semibold text-zinc-400 mb-1.5">
        <span>{readyToClaim ? 'Bounty Ready!' : 'Progress'}</span>
        <span class="font-mono text-zinc-300">
          {#if isLowerBetter}
            {Math.round(quest.current_value)} ≤ {Math.round(quest.target_value)}
            <span class="text-zinc-500">({quest.is_completed ? 'Goal Met' : 'Target'})</span>
          {:else}
            {Math.round(quest.current_value).toLocaleString()} / {Math.round(quest.target_value).toLocaleString()}
            <span class="text-zinc-500">({progress}%)</span>
          {/if}
        </span>
      </div>
      <div class="w-full bg-[#070a0e] h-2 rounded-full overflow-hidden border border-white/[0.06]">
        <div
          class="h-full rounded-full transition-all duration-500 {readyToClaim
            ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
            : 'bg-gradient-to-r from-emerald-600 to-emerald-400'}"
          style="width: {progress}%;"
        ></div>
      </div>
    </div>

    {#if readyToClaim}
      <button
        type="button"
        onclick={() => claimQuest(quest.id)}
        class="shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-zinc-950 font-extrabold text-xs shadow-[0_6px_20px_rgba(245,166,35,0.35)] transition-all cursor-pointer animate-shimmer active:scale-95"
      >
        <Gift class="w-3.5 h-3.5" />
        <span>Claim</span>
      </button>
    {:else if canManualIncrement}
      <button
        type="button"
        onclick={() => incrementQuestProgress(quest.id, 1)}
        class="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 font-bold text-xs transition-all cursor-pointer active:scale-95"
      >
        <Plus class="w-3.5 h-3.5" />
        <span>Log +1</span>
      </button>
    {/if}
  </div>
</div>
