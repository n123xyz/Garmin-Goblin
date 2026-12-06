<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { Toaster } from 'svelte-french-toast';
  import { loadGoblinProfile, loadQuests, goblinState } from '$lib/state/goblin.svelte';
  import { loadLatestBiometrics, biometricsState } from '$lib/state/biometrics.svelte';
  import { loadSettings } from '$lib/state/settings.svelte';
  import { checkOllamaHealth } from '$lib/state/ollama.svelte';
  import { startNotificationTicker, loadNotificationSettings } from '$lib/services/notifications.svelte';
  import {
    Castle,
    Activity,
    ScrollText,
    MessageSquare,
    Settings,
    Coins,
    Zap,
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
  } from 'lucide-svelte';

  let { children } = $props();

  let currentPath = $derived($page?.url?.pathname || '/');
  let gold = $derived(goblinState.profile?.gold || 0);
  let energy = $derived(goblinState.profile?.energy || 85);
  let level = $derived(goblinState.profile?.level || 1);

  let isMoreOpen = $state(false);
  let moreSearch = $state('');

  // Primary bottom navigation tabs
  const primaryTabs = [
    { href: '/', label: 'Cavern', icon: Castle },
    { href: '/biometrics', label: 'Vitals', icon: Activity },
    { href: '/finance', label: 'Treasury', icon: Wallet },
    { href: '/chat', label: 'Chat', icon: MessageSquare },
  ];

  // Categorized feature groups for the More Hub
  const featureGroups = [
    {
      name: '👹 Goblin & Quests',
      items: [
        {
          href: '/vision',
          title: 'Feed Gribble',
          desc: 'Multimodal nutrition & meal OCR',
          icon: Utensils,
          color: 'text-orange-400',
          bgColor: 'bg-orange-500/10',
          borderColor: 'border-orange-500/30',
        },
        {
          href: '/quests',
          title: 'Quest Board',
          desc: 'Active challenges, XP & badge milestones',
          icon: ScrollText,
          color: 'text-amber-400',
          bgColor: 'bg-amber-500/10',
          borderColor: 'border-amber-500/30',
        },
      ],
    },
    {
      name: '🛌 Rest & Recovery',
      items: [
        {
          href: '/sleep',
          title: 'Sleep Architecture',
          desc: 'Hypnograms, stages & recovery score',
          icon: Moon,
          color: 'text-indigo-400',
          bgColor: 'bg-indigo-500/10',
          borderColor: 'border-indigo-500/30',
        },
        {
          href: '/yoga',
          title: 'Somatic Yoga',
          desc: 'Vagal nerve reset & guided movement',
          icon: Sparkles,
          color: 'text-emerald-400',
          bgColor: 'bg-emerald-500/10',
          borderColor: 'border-emerald-500/30',
        },
        {
          href: '/meditation',
          title: 'Audio Meditation',
          desc: 'Down-regulation breath & soundscapes',
          icon: Wind,
          color: 'text-sky-400',
          bgColor: 'bg-sky-500/10',
          borderColor: 'border-sky-500/30',
        },
      ],
    },
    {
      name: '💬 Mental Health & Reflection',
      items: [
        {
          href: '/therapy',
          title: 'CBT Therapy',
          desc: 'Cognitive reframing & mood exploration',
          icon: HeartHandshake,
          color: 'text-teal-400',
          bgColor: 'bg-teal-500/10',
          borderColor: 'border-teal-500/30',
        },
        {
          href: '/journal',
          title: 'Voice Journal',
          desc: 'Audio reflections & history',
          icon: Calendar,
          color: 'text-emerald-400',
          bgColor: 'bg-emerald-500/10',
          borderColor: 'border-emerald-500/30',
        },
      ],
    },
    {
      name: '🔬 Cognitive Brain Gym',
      items: [
        {
          href: '/carit',
          title: 'Focus CARIT',
          desc: 'Inhibition & sustained attention test',
          icon: Brain,
          color: 'text-purple-400',
          bgColor: 'bg-purple-500/10',
          borderColor: 'border-purple-500/30',
        },
        {
          href: '/facename',
          title: 'Face-Name Memory',
          desc: 'Associative memory & recall drills',
          icon: Sparkles,
          color: 'text-pink-400',
          bgColor: 'bg-pink-500/10',
          borderColor: 'border-pink-500/30',
        },
        {
          href: '/vismotor',
          title: 'Visuomotor Reflex',
          desc: 'Eye-hand reaction speed & precision',
          icon: Zap,
          color: 'text-cyan-400',
          bgColor: 'bg-cyan-500/10',
          borderColor: 'border-cyan-500/30',
        },
      ],
    },
    {
      name: '⚙️ Preferences & System',
      items: [
        {
          href: '/settings',
          title: 'App Settings',
          desc: 'Garmin BLE, AI engines & alerts',
          icon: Settings,
          color: 'text-zinc-400',
          bgColor: 'bg-zinc-800/60',
          borderColor: 'border-zinc-700/60',
        },
      ],
    },
  ];

  // Check if current route belongs to secondary "More" items
  let activeSecondaryItem = $derived.by(() => {
    for (const group of featureGroups) {
      const match = group.items.find((it) => it.href === currentPath);
      if (match) return match;
    }
    return null;
  });

  let isMoreActive = $derived(activeSecondaryItem !== null);

  // Filtered feature groups based on search query
  let filteredFeatureGroups = $derived.by(() => {
    if (!moreSearch.trim()) return featureGroups;
    const q = moreSearch.toLowerCase();
    return featureGroups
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

  onMount(async () => {
    try {
      loadNotificationSettings();
      await loadSettings();
      await loadGoblinProfile();
      await loadLatestBiometrics();
      await loadQuests();
      startNotificationTicker(
        () => biometricsState.current,
        () => goblinState.quests
      );
      const isAndroid =
        typeof window !== 'undefined' &&
        (!!(window as any).__TAURI_INTERNALS__ || /Android/i.test(navigator.userAgent));
      if (!isAndroid) {
        checkOllamaHealth();
      }
    } catch (err) {
      console.error('Error during initial layout mount:', err);
    }
  });
</script>

<Toaster position="top-center" toastOptions={{ duration: 3500 }} />

<div class="h-[100dvh] w-full max-w-full overflow-hidden overflow-x-hidden bg-[#090d10] text-zinc-100 selection:bg-emerald-500/30 flex flex-col-reverse md:flex-col">
  <!-- Top / Bottom Navigation Bar -->
  <header class="h-16 shrink-0 border-t md:border-t-0 md:border-b border-zinc-800/80 bg-zinc-950/95 backdrop-blur-md flex items-center px-2 md:px-6 justify-between z-40">
    <!-- App Logo & RPG Goblin Summary (Desktop) -->
    <div class="hidden md:flex items-center gap-4">
      <a href="/" class="flex items-center gap-2.5 group">
        <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center font-black text-zinc-950 text-xl shadow-[0_0_15px_rgba(16,185,129,0.4)] group-hover:scale-105 transition-transform">
          👹
        </div>
        <div>
          <span class="text-base font-black tracking-tight text-zinc-100 flex items-center gap-1.5">
            Garmin<span class="text-emerald-400">Goblin</span>
          </span>
          <span class="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block -mt-1">On-Device AI Companion</span>
        </div>
      </a>

      <!-- Quick RPG HUD Stats -->
      <div class="flex items-center gap-3 bg-zinc-900/80 px-3 py-1.5 rounded-xl border border-zinc-800/80 text-xs font-bold">
        <div class="flex items-center gap-1 text-amber-400">
          <Coins class="w-3.5 h-3.5" />
          <span>{gold}</span>
        </div>
        <div class="w-px h-3 bg-zinc-700"></div>
        <div class="flex items-center gap-1 text-emerald-400">
          <Zap class="w-3.5 h-3.5" />
          <span>{energy}% BB</span>
        </div>
        <div class="w-px h-3 bg-zinc-700"></div>
        <div class="text-zinc-300 font-mono">
          Lv. {level}
        </div>
      </div>
    </div>

    <!-- Navigation Links: Clean 5-Tab Bar -->
    <nav class="grid grid-cols-5 w-full md:flex md:w-auto md:items-center md:gap-2">
      <!-- 4 Primary Tabs -->
      {#each primaryTabs as tab}
        {@const isActive = currentPath === tab.href}
        {@const Icon = tab.icon}
        <a
          href={tab.href}
          class="flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 py-1.5 px-2 md:px-3.5 rounded-xl text-[11px] md:text-sm font-semibold transition-all {isActive
            ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 shadow-sm'
            : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'}"
        >
          <Icon class="w-4 h-4 md:w-4 md:h-4" />
          <span class="truncate">{tab.label}</span>
        </a>
      {/each}

      <!-- Desktop Extra Shortcut: Quests -->
      <a
        href="/quests"
        class="hidden md:flex items-center gap-2 py-1.5 px-3.5 rounded-xl text-sm font-semibold transition-all {currentPath === '/quests'
          ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 shadow-sm'
          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'}"
      >
        <ScrollText class="w-4 h-4" />
        <span>Quests</span>
      </a>

      <!-- 5th Tab: More Hub Button -->
      <button
        type="button"
        onclick={() => (isMoreOpen = true)}
        class="flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 py-1.5 px-2 md:px-3.5 rounded-xl text-[11px] md:text-sm font-semibold transition-all {isMoreActive
          ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 shadow-sm'
          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'}"
      >
        <div class="relative">
          <LayoutGrid class="w-4 h-4 md:w-4 md:h-4" />
          {#if isMoreActive}
            <span class="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-zinc-950"></span>
          {/if}
        </div>
        <span class="truncate">
          {isMoreActive && activeSecondaryItem ? activeSecondaryItem.title : 'More'}
        </span>
      </button>

      <!-- Desktop Extra Shortcut: Settings -->
      <a
        href="/settings"
        class="hidden md:flex items-center gap-2 py-1.5 px-3 rounded-xl text-sm font-semibold transition-all {currentPath === '/settings'
          ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 shadow-sm'
          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'}"
        title="Settings"
      >
        <Settings class="w-4 h-4" />
      </a>
    </nav>
  </header>

  <!-- Main View Container -->
  <main class="flex-1 overflow-y-auto overflow-x-hidden w-full max-w-full relative flex flex-col">
    {#if children}
      {@render children()}
    {/if}
  </main>
</div>

<!-- Categorized "More Hub" Bottom Sheet Modal -->
{#if isMoreOpen}
  <!-- Backdrop -->
  <div
    class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col justify-end md:justify-center items-center p-0 md:p-6 animate-in fade-in duration-200"
    role="dialog"
    aria-modal="true"
    aria-label="All Features and Modules"
  >
    <!-- Modal Dialog Sheet -->
    <div
      class="max-h-[88vh] md:max-h-[80vh] w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-t-3xl md:rounded-3xl flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom-6 duration-200"
    >
      <!-- Sheet Header -->
      <div class="p-4 md:p-5 border-b border-zinc-800/80 flex items-center justify-between gap-3 bg-zinc-900/40">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <LayoutGrid class="w-5 h-5" />
          </div>
          <div>
            <h2 class="text-base font-bold text-zinc-100 flex items-center gap-2">
              <span>More Modules & Tools</span>
            </h2>
            <p class="text-xs text-zinc-400">Explore somatic recovery, brain gym & tools</p>
          </div>
        </div>

        <button
          type="button"
          onclick={() => {
            isMoreOpen = false;
            moreSearch = '';
          }}
          class="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 flex items-center justify-center transition-colors"
          title="Close menu"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Quick Search / Filter Input -->
      <div class="p-3 md:px-5 border-b border-zinc-800/80 bg-zinc-950">
        <div class="relative">
          <Search class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search features (e.g. sleep, yoga, focus, quests)..."
            bind:value={moreSearch}
            class="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl pl-10 pr-4 py-2 text-xs md:text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
          />
          {#if moreSearch}
            <button
              type="button"
              onclick={() => (moreSearch = '')}
              class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500 hover:text-zinc-300"
            >
              Clear
            </button>
          {/if}
        </div>
      </div>

      <!-- Categorized Modules List -->
      <div class="overflow-y-auto p-4 md:p-5 space-y-5 flex-1">
        {#if filteredFeatureGroups.length === 0}
          <div class="p-8 text-center text-zinc-500 space-y-2">
            <p class="text-sm font-semibold">No modules match "{moreSearch}"</p>
            <p class="text-xs">Try searching for sleep, yoga, quests, or settings.</p>
          </div>
        {:else}
          {#each filteredFeatureGroups as group}
            <div class="space-y-2">
              <h3 class="text-xs font-bold text-zinc-400 uppercase tracking-wider px-1">
                {group.name}
              </h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {#each group.items as item}
                  {@const isItemActive = currentPath === item.href}
                  {@const Icon = item.icon}
                  <a
                    href={item.href}
                    onclick={() => {
                      isMoreOpen = false;
                      moreSearch = '';
                    }}
                    class="flex items-center justify-between p-3 rounded-2xl border transition-all group {isItemActive
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-zinc-900/60 hover:bg-zinc-900 border-zinc-800/80 hover:border-zinc-700 text-zinc-200'}"
                  >
                    <div class="flex items-center gap-3">
                      <div
                        class="w-10 h-10 rounded-xl {item.bgColor} {item.borderColor} border flex items-center justify-center shrink-0 {item.color} group-hover:scale-105 transition-transform"
                      >
                        <Icon class="w-5 h-5" />
                      </div>
                      <div class="space-y-0.5">
                        <div class="text-xs md:text-sm font-bold flex items-center gap-1.5">
                          <span>{item.title}</span>
                          {#if isItemActive}
                            <span class="text-[9px] uppercase font-black px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                              Active
                            </span>
                          {/if}
                        </div>
                        <p class="text-[11px] text-zinc-400 line-clamp-1">{item.desc}</p>
                      </div>
                    </div>
                    <ChevronRight class="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 transition-colors shrink-0" />
                  </a>
                {/each}
              </div>
            </div>
          {/each}
        {/if}
      </div>

      <!-- Sheet Footer -->
      <div class="p-3 border-t border-zinc-800/80 bg-zinc-900/30 flex items-center justify-between text-xs text-zinc-500 px-5">
        <span>Garmin Goblin v0.1.0</span>
        <button
          type="button"
          onclick={() => {
            isMoreOpen = false;
            moreSearch = '';
          }}
          class="text-zinc-400 hover:text-zinc-200 font-semibold"
        >
          Dismiss
        </button>
      </div>
    </div>
  </div>
{/if}
