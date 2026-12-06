<script lang="ts">
  import type { HealthInsight } from '$lib/types/garmin';
  import { generateMedGemmaInsight, biometricsState } from '$lib/state/biometrics.svelte';
  import { Sparkles, Activity, ShieldCheck, HeartPulse, RefreshCw } from 'lucide-svelte';

  let { insight }: { insight?: HealthInsight } = $props();

  let activeInsight = $derived(insight || biometricsState.insights[0]);
  let isAnalyzing = $derived(biometricsState.isAnalyzing);

  let scorePct = $derived(Math.min(100, Math.max(0, activeInsight?.readiness_score || 0)));
  let ringCirc = 2 * Math.PI * 26;
  let ringOffset = $derived(ringCirc - (scorePct / 100) * ringCirc);
</script>

<div class="cavern-card rounded-3xl p-5 md:p-6 relative overflow-hidden">
  <!-- Soft Ambient Glow -->
  <div class="absolute -right-20 -top-20 w-56 h-56 bg-emerald-500/8 rounded-full blur-3xl pointer-events-none"></div>

  <!-- Header -->
  <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4 mb-5">
    <div class="flex items-center gap-3">
      <div class="w-10 h-10 rounded-2xl bg-emerald-500/12 border border-emerald-400/25 flex items-center justify-center text-emerald-300">
        <HeartPulse class="w-5 h-5" />
      </div>
      <div>
        <div class="flex items-center gap-2 flex-wrap">
          <h3 class="font-display text-lg font-bold text-zinc-50">MedGemma Clinical Coach</h3>
          <span class="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 uppercase tracking-wider">
            On-Device AI
          </span>
        </div>
        <p class="text-xs text-zinc-400">Private biometric reasoning & recovery guidance</p>
      </div>
    </div>

    <button
      type="button"
      onclick={generateMedGemmaInsight}
      disabled={isAnalyzing}
      class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-emerald-500/15 border border-white/[0.1] hover:border-emerald-400/35 text-zinc-200 hover:text-emerald-200 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer active:scale-95"
    >
      <RefreshCw class="w-3.5 h-3.5 {isAnalyzing ? 'animate-spin' : ''}" />
      <span>{isAnalyzing ? 'Analyzing...' : 'Refresh Briefing'}</span>
    </button>
  </div>

  {#if activeInsight}
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      <!-- Left: Readiness Radial Badge + Goblin Take -->
      <div class="lg:col-span-5 flex flex-col gap-3">
        <div class="cavern-inset rounded-2xl p-4 flex items-center justify-between gap-4">
          <div class="min-w-0">
            <span class="text-[10px] text-zinc-400 font-bold uppercase tracking-widest block">
              Physiological Readiness
            </span>
            <span class="text-lg md:text-xl font-extrabold text-emerald-300 tracking-tight block mt-1">
              {activeInsight.readiness_state}
            </span>
          </div>
          <div class="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg class="w-full h-full -rotate-90" viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(45,212,160,0.14)" stroke-width="5.5" />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#2dd4a0"
                stroke-width="5.5"
                stroke-linecap="round"
                stroke-dasharray={ringCirc}
                stroke-dashoffset={ringOffset}
              />
            </svg>
            <span class="absolute font-mono text-base font-extrabold text-zinc-50">{activeInsight.readiness_score}</span>
          </div>
        </div>

        <!-- Goblin Translation -->
        <div class="flex-1 rounded-2xl bg-amber-500/[0.06] border border-amber-400/20 p-4 flex flex-col justify-center">
          <span class="text-[10px] font-bold uppercase tracking-widest text-amber-300 flex items-center gap-1.5 mb-1.5">
            <Sparkles class="w-3.5 h-3.5" />
            Gribble’s Take
          </span>
          <p class="text-xs md:text-[13px] text-amber-100/90 leading-relaxed italic font-medium">
            “{activeInsight.goblin_reaction}”
          </p>
        </div>
      </div>

      <!-- Right: Clinical Evaluation + Actionable Protocols -->
      <div class="lg:col-span-7 flex flex-col gap-3">
        <div class="cavern-inset rounded-2xl p-4">
          <span class="text-[10px] font-bold uppercase tracking-widest text-emerald-300/90 flex items-center gap-1.5 mb-1.5">
            <Activity class="w-3.5 h-3.5" />
            Autonomic Evaluation
          </span>
          <p class="text-xs md:text-[13px] text-zinc-300 leading-relaxed">
            {activeInsight.clinical_summary}
          </p>
        </div>

        {#if activeInsight.actionable_tips}
          <div class="cavern-inset rounded-2xl p-4 flex-1">
            <span class="text-[10px] font-bold uppercase tracking-widest text-sky-300 flex items-center gap-1.5 mb-1.5">
              <ShieldCheck class="w-3.5 h-3.5" />
              Today’s Protocols
            </span>
            <div class="text-xs text-zinc-300 whitespace-pre-line leading-relaxed space-y-1">
              {activeInsight.actionable_tips}
            </div>
          </div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="cavern-inset rounded-2xl p-8 text-center space-y-3">
      <p class="text-sm font-semibold text-zinc-300">Ready for your daily biometric briefing?</p>
      <p class="text-xs text-zinc-500 max-w-md mx-auto">
        Tap Refresh Briefing to run on-device MedGemma analysis on your latest heart rate, sleep, and activity trends.
      </p>
    </div>
  {/if}
</div>
