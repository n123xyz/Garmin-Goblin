<script lang="ts">
  import '../app.css';
  import { onMount, onDestroy } from 'svelte';
  import { page } from '$app/stores';
  import { Toaster } from 'svelte-french-toast';
  import { loadAllGoblinData, goblinState } from '$lib/state/goblin.svelte';
  import { loadLatestBiometrics, biometricsState } from '$lib/state/biometrics.svelte';
  import { loadSettings } from '$lib/state/settings.svelte';
  import { checkOllamaHealth } from '$lib/state/ollama.svelte';
  import { startNotificationTicker, loadNotificationSettings } from '$lib/services/notifications.svelte';
  import {
    Compass,
    Activity,
    Swords,
    MessageSquare,
    Settings,
    Coins,
    Flame,
    Sparkles,
    Moon,
    Calendar,
    Utensils,
    Brain,
    HeartHandshake,
    Wallet,
    LayoutGrid,
    X,
    Search,
    ChevronRight,
    Wind,
    Zap,
    Command,
  } from 'lucide-svelte';

  let { children } = $props();

  let currentPath = $derived($page?.url?.pathname || '/');
  let profile = $derived(goblinState.profile);
  let gold = $derived(profile?.gold ?? 0);
  let level = $derived(profile?.level ?? 1);
  let streak = $derived(profile?.streak_days ?? 0);
  let xpPct = $derived(
    profile && profile.xp_to_next_level > 0
      ? Math.min(100, Math.round((profile.xp / profile.xp_to_next_level) * 100))
      : 0
  );
  let claimableQuestCount = $derived(
    (goblinState.quests || []).filter((q) => q.is_completed && !q.is_claimed).length
  );

  let isExploreOpen = $state(false);
  let searchQuery = $state('');

  const primaryTabs = [
    { href: '/', label: 'Cavern', icon: Compass },
    { href: '/biometrics', label: 'Vitals', icon: Activity },
    { href: '/quests', label: 'Armory', icon: Swords },
    { href: '/chat', label: 'Chat', icon: MessageSquare },
  ];

  const primaryPaths = new Set(primaryTabs.map((t) => t.href));

  const sidebarSections = [
    {
      title: 'Sanctuary',
      items: [
        { href: '/', label: 'Gribble’s Cavern', icon: Compass },
        { href: '/biometrics', label: 'Vitals & GPS', icon: Activity },
        { href: '/quests', label: 'Quests & Armory', icon: Swords },
        { href: '/chat', label: 'Goblin Chat', icon: MessageSquare },
      ],
    },
    {
      title: 'Body & Mind',
      items: [
        { href: '/sleep', label: 'Sleep Lab', icon: Moon },
        { href: '/vision', label: 'Feed Gribble', icon: Utensils },
        { href: '/journal', label: 'Daily Journal', icon: Calendar },
        { href: '/yoga', label: 'Guided Yoga', icon: Sparkles },
        { href: '/meditation', label: 'Breath & Calm', icon: Wind },
        { href: '/therapy', label: 'CBT Sanctuary', icon: HeartHandshake },
      ],
    },
    {
      title: 'Focus & Vault',
      items: [
        { href: '/carit', label: 'Brain Gym', icon: Brain, matchPaths: ['/carit', '/facename', '/vismotor'] },
        { href: '/finance', label: 'Treasury', icon: Wallet },
      ],
    },
  ];

  const exploreGroups = [
    {
      name: 'Sanctuary Core',
      items: [
        { href: '/', title: 'Gribble’s Cavern', desc: 'Living sanctuary, rituals & readiness', icon: Compass, color: 'text-emerald-300', bg: 'bg-emerald-500/12 border-emerald-400/25' },
        { href: '/biometrics', title: 'Vitals & GPS', desc: 'Garmin sync, trends & route map', icon: Activity, color: 'text-sky-300', bg: 'bg-sky-500/12 border-sky-400/25' },
        { href: '/quests', title: 'Quests & Armory', desc: 'Spend gold, dress Gribble & bounties', icon: Swords, color: 'text-amber-300', bg: 'bg-amber-500/12 border-amber-400/25' },
        { href: '/chat', title: 'Goblin Chat', desc: 'On-device AI coach & counselor', icon: MessageSquare, color: 'text-teal-300', bg: 'bg-teal-500/12 border-teal-400/25' },
      ],
    },
    {
      name: 'Body & Recovery',
      items: [
        { href: '/sleep', title: 'Sleep Lab', desc: 'Hypnograms, stages & circadian coaching', icon: Moon, color: 'text-indigo-300', bg: 'bg-indigo-500/12 border-indigo-400/25' },
        { href: '/vision', title: 'Feed Gribble', desc: 'Meal photo & voice nutrition scanner', icon: Utensils, color: 'text-orange-300', bg: 'bg-orange-500/12 border-orange-400/25' },
        { href: '/yoga', title: 'Guided Yoga', desc: 'Somatic mobility flow with voice cues', icon: Sparkles, color: 'text-emerald-300', bg: 'bg-emerald-500/12 border-emerald-400/25' },
        { href: '/meditation', title: 'Breath & Calm', desc: 'Box breathing, grounding & body scan', icon: Wind, color: 'text-sky-300', bg: 'bg-sky-500/12 border-sky-400/25' },
      ],
    },
    {
      name: 'Mind & Reflection',
      items: [
        { href: '/journal', title: 'Daily Journal', desc: 'Habits, meals & mood calendar', icon: Calendar, color: 'text-amber-300', bg: 'bg-amber-500/12 border-amber-400/25' },
        { href: '/therapy', title: 'CBT Sanctuary', desc: 'Thought reframing & somatic release', icon: HeartHandshake, color: 'text-teal-300', bg: 'bg-teal-500/12 border-teal-400/25' },
        { href: '/finance', title: 'Treasury', desc: 'Receipt OCR, budgets & money calm', icon: Wallet, color: 'text-amber-300', bg: 'bg-amber-500/12 border-amber-400/25' },
      ],
    },
    {
      name: 'Cognitive Brain Gym',
      items: [
        { href: '/carit', title: 'Focus CARIT', desc: 'Impulse control & sustained attention', icon: Brain, color: 'text-purple-300', bg: 'bg-purple-500/12 border-purple-400/25' },
        { href: '/facename', title: 'Face-Name Memory', desc: 'Associative recall & speed drill', icon: Sparkles, color: 'text-pink-300', bg: 'bg-pink-500/12 border-pink-400/25' },
        { href: '/vismotor', title: 'Visuomotor Reflex', desc: 'Spatial choice reaction speed', icon: Zap, color: 'text-cyan-300', bg: 'bg-cyan-500/12 border-cyan-400/25' },
      ],
    },
    {
      name: 'System',
      items: [
        { href: '/settings', title: 'App Settings', desc: 'Models, voices, notifications & watch', icon: Settings, color: 'text-zinc-300', bg: 'bg-white/[0.06] border-white/[0.1]' },
      ],
    },
  ];

  let isSecondaryActive = $derived(!primaryPaths.has(currentPath));

  let filteredExploreGroups = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return exploreGroups;
    return exploreGroups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.desc.toLowerCase().includes(q) ||
            g.name.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  });

  function isNavItemActive(item: { href: string; matchPaths?: string[] }): boolean {
    if (item.matchPaths) return item.matchPaths.includes(currentPath);
    return currentPath === item.href;
  }

  function handleGlobalKeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      isExploreOpen = !isExploreOpen;
      if (!isExploreOpen) searchQuery = '';
    } else if (e.key === 'Escape' && isExploreOpen) {
      isExploreOpen = false;
      searchQuery = '';
    }
  }

  onMount(async () => {
    window.addEventListener('keydown', handleGlobalKeydown);
    try {
      loadNotificationSettings();
      await Promise.all([
        loadSettings(),
        loadAllGoblinData(),
        loadLatestBiometrics(),
      ]);
      startNotificationTicker(
        () => biometricsState.current,
        () => goblinState.quests
      );
      const isAndroid =
        typeof window !== 'undefined' &&
        (!!(window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ || /Android/i.test(navigator.userAgent));
      if (!isAndroid) {
        checkOllamaHealth();
      }
    } catch (err) {
      console.error('Error during initial layout mount:', err);
    }
  });

  onDestroy(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleGlobalKeydown);
    }
  });
</script>

<Toaster
  position="top-center"
  toastOptions={{
    duration: 3200,
    style:
      'background: #121a23; color: #f1f5f9; border: 1px solid rgba(45, 212, 160, 0.25); border-radius: 14px; font-size: 13px; font-weight: 600;',
  }}
/>

<div class="h-[100dvh] w-full max-w-full overflow-hidden flex flex-col lg:flex-row text-zinc-100 selection:bg-emerald-500/30">
  <!-- DESKTOP LEFT NAVIGATION RAIL -->
  <aside class="hidden lg:flex w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#0a0f15]/90 backdrop-blur-xl z-30">
    <!-- Brand Lockup -->
    <div class="px-4 pt-5 pb-4">
      <a href="/" class="flex items-center gap-3 group">
        <img
          src="/goblin.svg"
          alt="Garmin Goblin"
          class="w-10 h-10 rounded-2xl border border-emerald-400/30 shadow-[0_6px_18px_rgba(45,212,160,0.22)] group-hover:scale-105 transition-transform"
        />
        <div class="min-w-0">
          <div class="font-display text-lg font-bold tracking-tight text-zinc-50 leading-tight">
            Garmin <span class="text-emerald-400">Goblin</span>
          </div>
          <span class="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 block">
            Local Health RPG
          </span>
        </div>
      </a>

      <!-- Live Companion Mini-HUD -->
      <a
        href="/quests"
        class="mt-4 block rounded-2xl bg-[#101720]/90 hover:bg-[#141e29] border border-white/[0.08] hover:border-amber-400/30 p-3 transition-all group"
      >
        <div class="flex items-center justify-between text-xs mb-2">
          <span class="font-bold text-zinc-200 flex items-center gap-1.5">
            <span class="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 font-mono text-[10px] border border-emerald-400/25">
              Lv.{level}
            </span>
            <span class="truncate text-zinc-300 text-[11px]">{profile?.evolution_rank || 'Cave Scamp'}</span>
          </span>
          <span class="font-mono text-[10px] text-zinc-400">{xpPct}%</span>
        </div>

        <div class="w-full h-1.5 bg-[#070a0e] rounded-full overflow-hidden border border-white/[0.05] mb-2.5">
          <div
            class="h-full bg-gradient-to-r from-emerald-500 to-teal-300 rounded-full transition-all duration-500"
            style="width: {xpPct}%;"
          ></div>
        </div>

        <div class="flex items-center justify-between text-[11px] font-bold">
          <span class="flex items-center gap-1 text-amber-300 font-mono">
            <Coins class="w-3.5 h-3.5" />
            {gold.toLocaleString()}g
          </span>
          <span class="flex items-center gap-1 text-orange-300 font-mono">
            <Flame class="w-3.5 h-3.5" />
            {streak}d streak
          </span>
        </div>
      </a>
    </div>

    <!-- Grouped Navigation Links -->
    <nav class="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
      {#each sidebarSections as section}
        <div>
          <div class="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
            {section.title}
          </div>
          <div class="space-y-0.5">
            {#each section.items as item}
              {@const active = isNavItemActive(item)}
              {@const Icon = item.icon}
              <a
                href={item.href}
                class="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-semibold transition-all {active
                  ? 'bg-emerald-500/14 text-emerald-200 border border-emerald-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'}"
              >
                <span class="flex items-center gap-2.5 min-w-0">
                  <Icon class="w-4 h-4 shrink-0 {active ? 'text-emerald-400' : 'text-zinc-500'}" />
                  <span class="truncate">{item.label}</span>
                </span>
                {#if item.href === '/quests' && claimableQuestCount > 0}
                  <span class="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold font-mono bg-amber-400 text-zinc-950">
                    {claimableQuestCount}
                  </span>
                {/if}
              </a>
            {/each}
          </div>
        </div>
      {/each}
    </nav>

    <!-- Sidebar Footer -->
    <div class="p-3 border-t border-white/[0.07] space-y-1.5 bg-[#080c11]/70">
      <button
        type="button"
        onclick={() => (isExploreOpen = true)}
        class="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
      >
        <span class="flex items-center gap-2">
          <Search class="w-3.5 h-3.5" />
          <span>Quick Jump</span>
        </span>
        <kbd class="flex items-center gap-0.5 text-[10px] font-mono text-zinc-500 bg-black/40 px-1.5 py-0.5 rounded border border-white/[0.08]">
          <Command class="w-2.5 h-2.5" />K
        </kbd>
      </button>

      <a
        href="/settings"
        class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-all {currentPath === '/settings'
          ? 'bg-emerald-500/14 text-emerald-200 border border-emerald-400/25'
          : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'}"
      >
        <Settings class="w-4 h-4 {currentPath === '/settings' ? 'text-emerald-400' : 'text-zinc-500'}" />
        <span>Settings</span>
      </a>
    </div>
  </aside>

  <!-- MOBILE TOP STATUS BAR -->
  <header class="lg:hidden h-14 shrink-0 border-b border-white/[0.08] bg-[#0a0f15]/92 backdrop-blur-xl px-3.5 flex items-center justify-between z-30">
    <a href="/" class="flex items-center gap-2.5 min-w-0">
      <img
        src="/goblin.svg"
        alt="Garmin Goblin"
        class="w-8 h-8 rounded-xl border border-emerald-400/30 shrink-0"
      />
      <div class="min-w-0">
        <span class="font-display text-sm font-bold text-zinc-50 block leading-none">
          Garmin <span class="text-emerald-400">Goblin</span>
        </span>
        <span class="text-[10px] text-zinc-400 font-mono block mt-0.5">
          Lv.{level} • {profile?.evolution_rank || 'Cave Scamp'}
        </span>
      </div>
    </a>

    <div class="flex items-center gap-2">
      <a
        href="/quests"
        class="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white/[0.05] border border-white/[0.08] text-[11px] font-bold font-mono"
      >
        <span class="flex items-center gap-1 text-amber-300">
          <Coins class="w-3.5 h-3.5" />{gold}
        </span>
        <span class="text-zinc-700">|</span>
        <span class="flex items-center gap-0.5 text-orange-300">
          <Flame class="w-3.5 h-3.5" />{streak}
        </span>
      </a>
      <button
        type="button"
        onclick={() => (isExploreOpen = true)}
        class="w-8 h-8 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-300"
        title="Search modules"
      >
        <Search class="w-4 h-4" />
      </button>
    </div>
  </header>

  <!-- MAIN SCROLLABLE CONTENT -->
  <main class="flex-1 overflow-y-auto overflow-x-hidden w-full max-w-full relative flex flex-col">
    {#if children}
      {@render children()}
    {/if}
  </main>

  <!-- MOBILE BOTTOM DOCK NAVIGATION -->
  <nav class="lg:hidden h-16 shrink-0 border-t border-white/[0.08] bg-[#0a0f15]/95 backdrop-blur-xl px-2 grid grid-cols-5 items-center z-30">
    {#each primaryTabs as tab}
      {@const isActive = currentPath === tab.href}
      {@const Icon = tab.icon}
      <a
        href={tab.href}
        class="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-semibold transition-all relative {isActive
          ? 'text-emerald-300 bg-emerald-500/12'
          : 'text-zinc-400 hover:text-zinc-200'}"
      >
        <div class="relative">
          <Icon class="w-[18px] h-[18px]" />
          {#if tab.href === '/quests' && claimableQuestCount > 0}
            <span class="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-[#0a0f15]"></span>
          {/if}
        </div>
        <span class="leading-none">{tab.label}</span>
      </a>
    {/each}

    <button
      type="button"
      onclick={() => (isExploreOpen = true)}
      class="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer {isSecondaryActive
        ? 'text-emerald-300 bg-emerald-500/12'
        : 'text-zinc-400 hover:text-zinc-200'}"
    >
      <div class="relative">
        <LayoutGrid class="w-[18px] h-[18px]" />
        {#if isSecondaryActive}
          <span class="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#0a0f15]"></span>
        {/if}
      </div>
      <span class="leading-none">Explore</span>
    </button>
  </nav>
</div>

<!-- UNIVERSAL QUICK JUMP / EXPLORE SHEET -->
{#if isExploreOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end md:justify-center items-center p-0 md:p-6"
    onclick={(e) => {
      if (e.target === e.currentTarget) {
        isExploreOpen = false;
        searchQuery = '';
      }
    }}
    role="dialog"
    tabindex="-1"
    aria-modal="true"
    aria-label="Explore Modules"
  >
    <div
      class="max-h-[86vh] md:max-h-[78vh] w-full max-w-2xl bg-[#0d131a] border border-white/[0.12] rounded-t-3xl md:rounded-3xl flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
    >
      <!-- Header -->
      <div class="p-4 md:p-5 border-b border-white/[0.08] flex items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-300">
            <LayoutGrid class="w-5 h-5" />
          </div>
          <div>
            <h2 class="font-display text-base font-bold text-zinc-50">Explore the Cavern</h2>
            <p class="text-xs text-zinc-400">Jump to any recovery, brain gym, or coaching module</p>
          </div>
        </div>
        <button
          type="button"
          onclick={() => {
            isExploreOpen = false;
            searchQuery = '';
          }}
          class="w-8 h-8 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Search -->
      <div class="px-4 md:px-5 py-3 border-b border-white/[0.07] bg-[#0a0f15]">
        <div class="relative">
          <Search class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            placeholder="Search sleep, armory, yoga, CARIT, journal, settings..."
            bind:value={searchQuery}
            class="w-full bg-[#121a23] border border-white/[0.1] rounded-xl pl-10 pr-4 py-2.5 text-xs md:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400/50 transition-colors"
          />
        </div>
      </div>

      <!-- Module Grid -->
      <div class="overflow-y-auto p-4 md:p-5 space-y-5 flex-1">
        {#if filteredExploreGroups.length === 0}
          <div class="p-8 text-center text-zinc-500 space-y-1.5">
            <p class="text-sm font-semibold text-zinc-300">No modules match “{searchQuery}”</p>
            <p class="text-xs">Try searching for sleep, armory, yoga, brain gym, or settings.</p>
          </div>
        {:else}
          {#each filteredExploreGroups as group}
            <div class="space-y-2">
              <h3 class="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.14em] px-1">
                {group.name}
              </h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {#each group.items as item}
                  {@const active = currentPath === item.href}
                  {@const Icon = item.icon}
                  <a
                    href={item.href}
                    onclick={() => {
                      isExploreOpen = false;
                      searchQuery = '';
                    }}
                    class="flex items-center justify-between p-3 rounded-2xl border transition-all group {active
                      ? 'bg-emerald-500/14 border-emerald-400/35 text-emerald-200'
                      : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/[0.07] hover:border-white/[0.14] text-zinc-200'}"
                  >
                    <div class="flex items-center gap-3 min-w-0">
                      <div class="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 {item.bg} {item.color}">
                        <Icon class="w-4 h-4" />
                      </div>
                      <div class="min-w-0">
                        <div class="text-xs md:text-sm font-bold truncate">{item.title}</div>
                        <p class="text-[11px] text-zinc-400 truncate">{item.desc}</p>
                      </div>
                    </div>
                    <ChevronRight class="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 shrink-0" />
                  </a>
                {/each}
              </div>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  </div>
{/if}
