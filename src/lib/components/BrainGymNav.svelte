<script lang="ts">
  import { page } from '$app/stores';
  import { Brain, Sparkles, Zap } from 'lucide-svelte';

  let current = $derived($page?.url?.pathname || '/carit');

  const drills = [
    { href: '/carit', label: 'CARIT Focus', sub: 'Inhibition', icon: Brain, activeClass: 'bg-indigo-500/18 text-indigo-200 border-indigo-400/40' },
    { href: '/facename', label: 'Face-Name', sub: 'Memory', icon: Sparkles, activeClass: 'bg-purple-500/18 text-purple-200 border-purple-400/40' },
    { href: '/vismotor', label: 'Visuomotor', sub: 'Reflexes', icon: Zap, activeClass: 'bg-cyan-500/18 text-cyan-200 border-cyan-400/40' },
  ];
</script>

<div class="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#0c1118] border border-white/[0.08]">
  {#each drills as d}
    {@const active = current === d.href}
    {@const Icon = d.icon}
    <a
      href={d.href}
      class="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all {active
        ? d.activeClass
        : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'}"
    >
      <Icon class="w-3.5 h-3.5" />
      <span>{d.label}</span>
      <span class="text-[10px] opacity-65 hidden sm:inline">• {d.sub}</span>
    </a>
  {/each}
</div>
