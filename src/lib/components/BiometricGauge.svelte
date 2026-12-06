<script lang="ts">
  import { Zap, Footprints, Moon, HeartPulse, Activity, Flame } from 'lucide-svelte';

  let {
    label,
    value,
    max = 100,
    unit = '',
    subtitle = '',
    color = 'emerald',
    icon = '⚡',
    iconKey,
  }: {
    label: string;
    value: number;
    max?: number;
    unit?: string;
    subtitle?: string;
    color?: 'emerald' | 'cyan' | 'gold' | 'rose' | 'purple' | 'amber';
    icon?: string;
    iconKey?: 'battery' | 'steps' | 'sleep' | 'stress' | 'heart' | 'flame';
  } = $props();

  let percentage = $derived(max > 0 ? Math.min(Math.max((value / max) * 100, 0), 100) : 0);
  let circumference = 2 * Math.PI * 34;
  let strokeDashoffset = $derived(circumference - (percentage / 100) * circumference);

  const colorMap = {
    emerald: {
      stroke: '#2dd4a0',
      track: 'rgba(45, 212, 160, 0.14)',
      glow: 'drop-shadow(0 0 8px rgba(45, 212, 160, 0.45))',
      text: 'text-emerald-300',
      iconColor: 'text-emerald-400',
    },
    cyan: {
      stroke: '#38bdf8',
      track: 'rgba(56, 189, 248, 0.14)',
      glow: 'drop-shadow(0 0 8px rgba(56, 189, 248, 0.45))',
      text: 'text-sky-300',
      iconColor: 'text-sky-400',
    },
    gold: {
      stroke: '#f5a623',
      track: 'rgba(245, 166, 35, 0.14)',
      glow: 'drop-shadow(0 0 8px rgba(245, 166, 35, 0.45))',
      text: 'text-amber-300',
      iconColor: 'text-amber-400',
    },
    rose: {
      stroke: '#fb7185',
      track: 'rgba(251, 113, 133, 0.14)',
      glow: 'drop-shadow(0 0 8px rgba(251, 113, 133, 0.45))',
      text: 'text-rose-300',
      iconColor: 'text-rose-400',
    },
    purple: {
      stroke: '#818cf8',
      track: 'rgba(129, 140, 248, 0.14)',
      glow: 'drop-shadow(0 0 8px rgba(129, 140, 248, 0.45))',
      text: 'text-indigo-300',
      iconColor: 'text-indigo-400',
    },
    amber: {
      stroke: '#fbbf24',
      track: 'rgba(251, 191, 36, 0.14)',
      glow: 'drop-shadow(0 0 8px rgba(251, 191, 36, 0.45))',
      text: 'text-amber-300',
      iconColor: 'text-amber-400',
    },
  };

  let activeColor = $derived(colorMap[color] || colorMap.emerald);

  let resolvedIconKey = $derived.by(() => {
    if (iconKey) return iconKey;
    const l = label.toLowerCase();
    if (l.includes('step')) return 'steps';
    if (l.includes('sleep')) return 'sleep';
    if (l.includes('heart') || l.includes('hr') && !l.includes('hrv')) return 'heart';
    if (l.includes('stress')) return 'stress';
    if (l.includes('cal') || l.includes('burn')) return 'flame';
    return 'battery';
  });

  let formattedValue = $derived(value >= 1000 ? value.toLocaleString() : String(value));
</script>

<div class="cavern-card-interactive rounded-2xl p-3.5 sm:p-4 flex items-center gap-3 sm:gap-3.5 relative overflow-hidden">
  <!-- Radial Progress Ring -->
  <div class="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 flex items-center justify-center">
    <svg class="w-full h-full -rotate-90" viewBox="0 0 80 80">
      <circle
        cx="40"
        cy="40"
        r="34"
        fill="transparent"
        stroke={activeColor.track}
        stroke-width="6.5"
      />
      <circle
        cx="40"
        cy="40"
        r="34"
        fill="transparent"
        stroke={activeColor.stroke}
        stroke-width="6.5"
        stroke-linecap="round"
        stroke-dasharray={circumference}
        stroke-dashoffset={strokeDashoffset}
        style="filter: {activeColor.glow}; transition: stroke-dashoffset 0.75s cubic-bezier(0.22, 1, 0.36, 1);"
      />
    </svg>
    <div class="absolute inset-0 flex items-center justify-center {activeColor.iconColor}">
      {#if resolvedIconKey === 'steps'}
        <Footprints class="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
      {:else if resolvedIconKey === 'sleep'}
        <Moon class="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
      {:else if resolvedIconKey === 'heart'}
        <HeartPulse class="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
      {:else if resolvedIconKey === 'stress'}
        <Activity class="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
      {:else if resolvedIconKey === 'flame'}
        <Flame class="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
      {:else if resolvedIconKey === 'battery'}
        <Zap class="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
      {:else}
        <span class="text-base">{icon}</span>
      {/if}
    </div>
  </div>

  <!-- Metric Text -->
  <div class="flex-1 min-w-0">
    <span class="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block leading-tight">
      {label}
    </span>
    <div class="flex items-baseline gap-1 mt-0.5 flex-wrap">
      <span class="text-lg sm:text-xl font-extrabold text-zinc-50 font-mono tracking-tight leading-none">
        {formattedValue}
      </span>
      {#if unit}
        <span class="text-[11px] text-zinc-400 font-medium font-mono">{unit}</span>
      {/if}
    </div>
    {#if subtitle}
      <span class="text-[11px] font-medium {activeColor.text} block truncate mt-1 leading-tight opacity-90">
        {subtitle}
      </span>
    {/if}
  </div>
</div>
