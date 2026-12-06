<script lang="ts">
  import {
    goblinState,
    setGoblinSpeech,
    getEquippedItemId,
    spawnGoblinParticle,
    triggerGoblinAnimation,
  } from '$lib/state/goblin.svelte';
  import { biometricsState } from '$lib/state/biometrics.svelte';
  import { formatSecondsToHoursMinutes } from '$lib/state/sleep.svelte';
  import type { ArmorySlot } from '$lib/types/garmin';

  let {
    showScene = true,
    showSpeech = true,
    interactive = true,
    compact = false,
    previewOverrides = {},
  }: {
    showScene?: boolean;
    showSpeech?: boolean;
    interactive?: boolean;
    compact?: boolean;
    previewOverrides?: Partial<Record<Exclude<ArmorySlot, 'snack'>, string | null>>;
  } = $props();

  let pokeCount = $state(0);

  const pokeQuotes = [
    'HEHE! Watch the pointy ears! Bring me some steps or a truffle!',
    'Tickles! Okay okay, +100% morale buff applied to your legs!',
    'Careful, mortal—poke me again and I am doubling your hydration goal!',
    'My gold hoard gleams brightest when your Body Battery stays charged!',
    'Boop accepted! Now let us go claim a bounty from the Quest Board!',
    'Did you stretch your shoulders today? Do it right now! I am watching!',
  ];

  function handlePoke() {
    if (!interactive) return;
    pokeCount += 1;
    triggerGoblinAnimation('hop');
    const hearts = ['♥', '✨', 'HEHE!', '⚡'];
    spawnGoblinParticle(hearts[pokeCount % hearts.length], pokeCount % 2 === 0 ? 'coral' : 'gold');
    const quote = pokeQuotes[pokeCount % pokeQuotes.length];
    setGoblinSpeech(quote, 4500);
  }

  let profile = $derived(goblinState.profile);
  let mood = $derived(profile?.mood || 'Energetic');
  let level = $derived(profile?.level || 1);
  let gold = $derived(profile?.gold || 0);
  let animState = $derived(goblinState.animationState);

  let activeHat = $derived(
    previewOverrides.hat !== undefined ? previewOverrides.hat : getEquippedItemId('hat')
  );
  let activeHeld = $derived(
    previewOverrides.held !== undefined ? previewOverrides.held : getEquippedItemId('held')
  );
  let activeAura = $derived(
    previewOverrides.aura !== undefined ? previewOverrides.aura : getEquippedItemId('aura')
  );
  let activeCavern = $derived(
    previewOverrides.cavern !== undefined ? previewOverrides.cavern : getEquippedItemId('cavern')
  );

  // Dynamic contextual dialogue when no temporary speech is active
  let defaultDialogue = $derived.by(() => {
    const bio = biometricsState.current;
    if (bio && bio.sleep_score > 0 && bio.sleep_score < 65) {
      const actualStr = bio.sleep_duration_sec > 0 ? formatSecondsToHoursMinutes(bio.sleep_duration_sec) : 'light';
      return `${actualStr} sleep (Score ${bio.sleep_score}). Easy pace in the cavern today—hydrate & breathe!`;
    }
    if (bio && bio.body_battery >= 80) {
      return `Body Battery is ${bio.body_battery}%! We are primed to raid a dungeon workout!`;
    }
    if (bio && bio.steps >= (bio.step_goal || 10000)) {
      return `${bio.steps.toLocaleString()} steps crushed! Legendary dungeon crawler energy!`;
    }
    if (mood === 'Zen') {
      return 'Inhale cool cavern mist, exhale chaos... My goblin pulse is serene.';
    }
    if (mood === 'Proud') {
      return 'Look at us leveling up! Our cavern hoard is practically glowing!';
    }
    if (mood === 'Exhausted' || mood === 'Tired') {
      return 'YAWN... Low reserves today. Feed me a snack and get some deep rest!';
    }
    if (mood === 'Feral') {
      return 'Stress is spiking! Let us hit a 60-second breath ritual before I bite a stalactite!';
    }
    return 'Tap me to say hi, check off a daily ritual, or sync your Garmin watch!';
  });

  let speech = $derived(goblinState.activeSpeechBubble || defaultDialogue);

  // Mood-reactive lighting & palette
  let sceneTheme = $derived.by(() => {
    switch (mood) {
      case 'Feral':
        return {
          glow: '#fb7185',
          eyeTop: '#fecdd3',
          eyeMid: '#f43f5e',
          skinTop: '#34d399',
          skinMid: '#059669',
          skinBot: '#064e3b',
          caveTint: 'rgba(251, 113, 133, 0.16)',
        };
      case 'Zen':
        return {
          glow: '#38bdf8',
          eyeTop: '#e0f2fe',
          eyeMid: '#38bdf8',
          skinTop: '#5eead4',
          skinMid: '#14b8a6',
          skinBot: '#0f5156',
          caveTint: 'rgba(56, 189, 248, 0.16)',
        };
      case 'Proud':
        return {
          glow: '#f5a623',
          eyeTop: '#fef08a',
          eyeMid: '#f59e0b',
          skinTop: '#6ee7b7',
          skinMid: '#10b981',
          skinBot: '#047857',
          caveTint: 'rgba(245, 166, 35, 0.18)',
        };
      case 'Exhausted':
      case 'Tired':
      case 'Sleeping':
        return {
          glow: '#818cf8',
          eyeTop: '#cbd5e1',
          eyeMid: '#64748b',
          skinTop: '#64748b',
          skinMid: '#3f5f58',
          skinBot: '#1e293b',
          caveTint: 'rgba(129, 140, 248, 0.15)',
        };
      default:
        return {
          glow: '#2dd4a0',
          eyeTop: '#fef08a',
          eyeMid: '#f5a623',
          skinTop: '#5ce19c',
          skinMid: '#22b883',
          skinBot: '#0c5c4b',
          caveTint: 'rgba(45, 212, 160, 0.17)',
        };
    }
  });

  // Scale visible coin pile by actual gold balance
  let goldPileTier = $derived(gold >= 300 ? 3 : gold >= 120 ? 2 : gold >= 30 ? 1 : 0);

  let goblinAnimClass = $derived(
    animState === 'hop'
      ? 'animate-goblin-hop'
      : animState === 'munch'
        ? 'animate-goblin-munch'
        : mood === 'Sleeping'
          ? 'opacity-90'
          : 'animate-goblin-breathe'
  );
</script>

<div class="relative flex flex-col items-center justify-center select-none w-full {compact ? 'max-w-[140px]' : 'max-w-md'} mx-auto">
  <!-- Speech Bubble -->
  {#if showSpeech && !compact}
    <div class="w-full flex justify-center mb-2 px-2 z-20 min-h-[54px] items-end">
      <div
        class="relative max-w-sm px-4 py-2.5 rounded-2xl bg-[#0d131a]/95 border border-emerald-400/25 text-zinc-100 text-xs md:text-[13px] shadow-[0_10px_28px_rgba(0,0,0,0.65)] backdrop-blur-md transition-all duration-300 text-center"
      >
        <p class="leading-snug text-zinc-100/95 font-medium">{speech}</p>
        <div
          class="absolute -bottom-[7px] left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-[#0d131a] border-r border-b border-emerald-400/25"
        ></div>
      </div>
    </div>
  {/if}

  <!-- Floating Celebration Particles -->
  {#if !compact && goblinState.particles.length > 0}
    <div class="pointer-events-none absolute inset-x-0 top-14 z-30 flex justify-center overflow-visible">
      {#each goblinState.particles as p (p.id)}
        <span
          class="absolute animate-particle-rise font-mono text-xs md:text-sm font-extrabold tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] px-2.5 py-0.5 rounded-full border backdrop-blur-sm {p.tone === 'gold'
            ? 'text-amber-300 bg-amber-950/70 border-amber-400/40'
            : p.tone === 'coral'
              ? 'text-rose-300 bg-rose-950/70 border-rose-400/40'
              : p.tone === 'sky'
                ? 'text-sky-300 bg-sky-950/70 border-sky-400/40'
                : 'text-emerald-300 bg-emerald-950/70 border-emerald-400/40'}"
          style="left: calc(50% + {p.offsetX}px);"
        >
          {p.text}
        </span>
      {/each}
    </div>
  {/if}

  <!-- Living Cavern Diorama + Interactive Goblin -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="relative w-full flex items-center justify-center {interactive ? 'cursor-pointer group' : ''}"
    onclick={handlePoke}
    title={interactive ? 'Tap to pet Gribble!' : undefined}
  >
    <svg
      viewBox={showScene && !compact ? '0 0 340 270' : '44 26 252 216'}
      class="{compact ? 'w-12 h-12' : showScene ? 'w-full max-w-[340px] h-auto' : 'w-56 h-56'} relative z-10 overflow-visible"
    >
      <defs>
        <radialGradient id="cavernBackdrop" cx="50%" cy="46%" r="65%">
          <stop offset="0%" stop-color={sceneTheme.glow} stop-opacity="0.22" />
          <stop offset="58%" stop-color="#0d141c" stop-opacity="0.92" />
          <stop offset="100%" stop-color="#06090d" stop-opacity="1" />
        </radialGradient>

        <radialGradient id="floorGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color={sceneTheme.glow} stop-opacity="0.28" />
          <stop offset="100%" stop-color={sceneTheme.glow} stop-opacity="0" />
        </radialGradient>

        <linearGradient id="gribbleSkin" x1="25%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stop-color={sceneTheme.skinTop} />
          <stop offset="55%" stop-color={sceneTheme.skinMid} />
          <stop offset="100%" stop-color={sceneTheme.skinBot} />
        </linearGradient>

        <linearGradient id="gribbleEar" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color={sceneTheme.skinMid} />
          <stop offset="100%" stop-color={sceneTheme.skinBot} />
        </linearGradient>

        <radialGradient id="gribbleEye" cx="44%" cy="40%" r="54%">
          <stop offset="0%" stop-color={sceneTheme.eyeTop} />
          <stop offset="60%" stop-color={sceneTheme.eyeMid} />
          <stop offset="100%" stop-color="#1c1917" />
        </radialGradient>

        <linearGradient id="tunicGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#273444" />
          <stop offset="100%" stop-color="#121923" />
        </linearGradient>

        <linearGradient id="goldCoin" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef08a" />
          <stop offset="55%" stop-color="#f5a623" />
          <stop offset="100%" stop-color="#b45309" />
        </linearGradient>

        <clipPath id="cavernFrameClip">
          <rect x="4" y="4" width="332" height="262" rx="24" />
        </clipPath>
      </defs>

      <!-- LIVING CAVERN DIORAMA BACKGROUND -->
      {#if showScene && !compact}
        <g clip-path="url(#cavernFrameClip)">
          <!-- Deep Cavern Sky / Rock Gradient -->
          <rect x="4" y="4" width="332" height="262" rx="24" fill="url(#cavernBackdrop)" />

          <!-- Distant Stalactite Arches -->
          <path
            d="M 4,88 Q 75,34 170,42 Q 265,34 336,88 L 336,4 L 4,4 Z"
            fill="#070b10"
            opacity="0.88"
          />
          <polygon points="48,18 62,62 76,18" fill="#0b1118" />
          <polygon points="262,16 278,56 292,16" fill="#0b1118" />
          <polygon points="118,14 128,44 138,14" fill="#0d141d" opacity="0.8" />

          <!-- Subtle Bioluminescent Vein Lines on Back Rock -->
          <path d="M 38,132 Q 62,102 92,118" stroke={sceneTheme.glow} stroke-width="1.2" opacity="0.22" fill="none" />
          <path d="M 248,118 Q 278,96 306,126" stroke={sceneTheme.glow} stroke-width="1.2" opacity="0.2" fill="none" />

          <!-- Cavern Stone Floor -->
          <ellipse cx="170" cy="248" rx="185" ry="48" fill="#0c1219" stroke="rgba(148,173,184,0.12)" stroke-width="1.2" />
          <ellipse cx="170" cy="232" rx="115" ry="22" fill="url(#floorGlow)" />

          <!-- CAVERN DECOR: Amethyst Crystal Geodes -->
          {#if activeCavern === 'cavern_crystals'}
            <g opacity="0.92">
              <polygon points="24,228 38,162 56,228" fill="#6366f1" stroke="#a5b4fc" stroke-width="1" />
              <polygon points="42,232 58,182 72,232" fill="#8b5cf6" stroke="#c4b5fd" stroke-width="1" />
              <polygon points="282,226 298,168 314,226" fill="#7c3aed" stroke="#c4b5fd" stroke-width="1" />
              <polygon points="268,232 280,190 294,232" fill="#4f46e5" stroke="#a5b4fc" stroke-width="1" />
              <circle cx="44" cy="176" r="18" fill="#818cf8" opacity="0.18" />
              <circle cx="296" cy="182" r="18" fill="#a78bfa" opacity="0.18" />
            </g>
          {/if}

          <!-- CAVERN DECOR: Glowcap Mushroom Grove -->
          {#if activeCavern === 'cavern_mushrooms'}
            <g>
              <!-- Left Mushroom Pair -->
              <path d="M 48,232 Q 46,214 50,204" stroke="#99f6e4" stroke-width="5" stroke-linecap="round" fill="none" />
              <path d="M 32,208 Q 50,184 68,208 Z" fill="#14b8a6" stroke="#5eead4" stroke-width="1.2" />
              <circle cx="44" cy="199" r="2.2" fill="#ccfbf1" />
              <circle cx="56" cy="202" r="1.8" fill="#ccfbf1" />
              <path d="M 74,234 Q 74,223 76,217" stroke="#c4b5fd" stroke-width="3.5" stroke-linecap="round" fill="none" />
              <path d="M 64,219 Q 76,204 88,219 Z" fill="#8b5cf6" stroke="#c4b5fd" stroke-width="1" />
              <!-- Right Mushroom -->
              <path d="M 290,232 Q 292,216 288,206" stroke="#99f6e4" stroke-width="4.5" stroke-linecap="round" fill="none" />
              <path d="M 272,210 Q 288,188 304,210 Z" fill="#2dd4a0" stroke="#99f6e4" stroke-width="1.2" />
              <circle cx="284" cy="201" r="2" fill="#ecfdf5" />
            </g>
          {/if}

          <!-- CAVERN DECOR: Crackling Hearth Fire -->
          {#if activeCavern === 'cavern_campfire'}
            <g>
              <circle cx="66" cy="214" r="36" fill="#f59e0b" opacity="0.16" />
              <!-- Logs & Stones -->
              <rect x="46" y="226" width="40" height="7" rx="3.5" fill="#78350f" transform="rotate(-8 66 229)" />
              <rect x="46" y="226" width="40" height="7" rx="3.5" fill="#57260a" transform="rotate(9 66 229)" />
              <circle cx="48" cy="233" r="5" fill="#334155" />
              <circle cx="66" cy="235" r="5.5" fill="#475569" />
              <circle cx="84" cy="233" r="5" fill="#334155" />
              <!-- Animated Flame -->
              <g class="animate-hearth-flicker">
                <path d="M 54,226 Q 52,202 66,188 Q 80,202 78,226 Z" fill="#f97316" />
                <path d="M 59,226 Q 58,208 66,198 Q 74,208 73,226 Z" fill="#fbbf24" />
                <path d="M 63,226 Q 63,215 66,209 Q 69,215 69,226 Z" fill="#fef08a" />
              </g>
            </g>
          {/if}

          <!-- CAVERN DECOR: Dragon Hoard Chest -->
          {#if activeCavern === 'cavern_chest'}
            <g>
              <circle cx="282" cy="216" r="34" fill="#fbbf24" opacity="0.16" />
              <!-- Open Chest Body -->
              <rect x="256" y="206" width="52" height="30" rx="5" fill="#78350f" stroke="#f5a623" stroke-width="2" />
              <path d="M 254,206 Q 282,188 310,206 Z" fill="#92400e" stroke="#f5a623" stroke-width="2" />
              <!-- Overflowing Gold Inside -->
              <ellipse cx="282" cy="206" rx="22" ry="7" fill="url(#goldCoin)" />
              <rect x="278" y="213" width="8" height="10" rx="2" fill="#fbbf24" stroke="#451a03" stroke-width="1.2" />
              <circle cx="268" cy="201" r="2.2" fill="#fef08a" />
              <circle cx="292" cy="200" r="2.2" fill="#fef08a" />
            </g>
          {/if}

          <!-- Dynamic Gold Coin Hoard (scales with real gold!) -->
          {#if goldPileTier >= 1}
            <g opacity="0.9">
              <ellipse cx="262" cy="237" rx="18" ry="6" fill="url(#goldCoin)" />
              <circle cx="254" cy="233" r="4" fill="#fbbf24" stroke="#92400e" stroke-width="0.9" />
              <circle cx="264" cy="231" r="4" fill="#fde047" stroke="#92400e" stroke-width="0.9" />
              {#if goldPileTier >= 2}
                <circle cx="272" cy="234" r="4" fill="#f59e0b" stroke="#92400e" stroke-width="0.9" />
                <circle cx="260" cy="227" r="4" fill="#fef08a" stroke="#92400e" stroke-width="0.9" />
              {/if}
              {#if goldPileTier >= 3}
                <circle cx="268" cy="226" r="4" fill="#fbbf24" stroke="#92400e" stroke-width="0.9" />
                <circle cx="247" cy="236" r="3.5" fill="#fde047" stroke="#92400e" stroke-width="0.9" />
              {/if}
            </g>
          {/if}

          <!-- Subtle Ambient Dust / Spores -->
          <circle cx="76" cy="78" r="2" fill={sceneTheme.glow} class="animate-firefly-1" />
          <circle cx="266" cy="94" r="1.8" fill="#fbbf24" class="animate-firefly-2" />
          <circle cx="104" cy="144" r="1.5" fill={sceneTheme.glow} opacity="0.45" class="animate-firefly-2" />

          <!-- Subtle Inner Border Frame -->
          <rect
            x="4.5"
            y="4.5"
            width="331"
            height="261"
            rx="23.5"
            fill="none"
            stroke="rgba(148,173,184,0.16)"
            stroke-width="1"
          />
        </g>
      {/if}

      <!-- Ground Shadow under Gribble -->
      <ellipse cx="170" cy="233" rx="54" ry="11" fill="#000000" opacity="0.45" />

      <!-- AURA / FAMILIAR LAYER (Back / Side) -->
      {#if activeAura === 'aura_runes'}
        <g opacity="0.88" class="animate-goblin-float">
          <ellipse cx="170" cy="144" rx="92" ry="30" fill="none" stroke="#818cf8" stroke-width="1.6" stroke-dasharray="6 6" opacity="0.6" />
          <circle cx="80" cy="138" r="5" fill="#a5b4fc" />
          <circle cx="260" cy="148" r="5" fill="#818cf8" />
          <polygon points="170,42 175,52 170,62 165,52" fill="#c4b5fd" opacity="0.9" />
        </g>
      {/if}

      {#if activeAura === 'aura_fireflies'}
        <g>
          <circle cx="94" cy="96" r="3.2" fill="#fef08a" class="animate-firefly-1" />
          <circle cx="246" cy="108" r="3.6" fill="#fde047" class="animate-firefly-2" />
          <circle cx="112" cy="176" r="2.6" fill="#fef08a" class="animate-firefly-2" />
          <circle cx="234" cy="166" r="2.8" fill="#fde047" class="animate-firefly-1" />
        </g>
      {/if}

      {#if activeAura === 'aura_ember'}
        <g class="animate-goblin-float">
          <circle cx="254" cy="108" r="18" fill="#fb7185" opacity="0.22" />
          <path d="M 244,118 Q 243,98 254,88 Q 265,98 264,118 Q 254,124 244,118 Z" fill="#fb7185" />
          <path d="M 248,116 Q 248,104 254,97 Q 260,104 260,116 Z" fill="#fde047" />
          <circle cx="251" cy="110" r="1.8" fill="#1c1917" />
          <circle cx="257" cy="110" r="1.8" fill="#1c1917" />
        </g>
      {/if}

      <!-- GRIBBLE CHARACTER GROUP -->
      <g class={goblinAnimClass}>
        <!-- Left Sculpted Ear with Notch & Gold Hoop -->
        <g class="animate-ear-left">
          <path
            d="M 118,128 C 90,126 64,106 58,86 C 78,90 100,100 122,107 Z"
            fill="url(#gribbleEar)"
            stroke="#063f35"
            stroke-width="2.6"
            stroke-linejoin="round"
          />
          <path
            d="M 114,122 C 94,119 76,105 70,94 C 84,97 100,104 116,110 Z"
            fill="#fb7185"
            opacity="0.26"
          />
          <!-- Tiny Gold Earring -->
          <circle cx="78" cy="114" r="4.2" fill="none" stroke="#f5a623" stroke-width="2.4" />
        </g>

        <!-- Right Sculpted Ear -->
        <g class="animate-ear-right">
          <path
            d="M 222,128 C 250,126 276,106 282,86 C 262,90 240,100 218,107 Z"
            fill="url(#gribbleEar)"
            stroke="#063f35"
            stroke-width="2.6"
            stroke-linejoin="round"
          />
          <path
            d="M 226,122 C 246,119 264,105 270,94 C 256,97 240,104 224,110 Z"
            fill="#fb7185"
            opacity="0.26"
          />
        </g>

        <!-- Feet / Boots -->
        <ellipse cx="145" cy="228" rx="16" ry="8" fill="#451a03" stroke="#1c0a00" stroke-width="2" />
        <ellipse cx="195" cy="228" rx="16" ry="8" fill="#451a03" stroke="#1c0a00" stroke-width="2" />

        <!-- Tunic Body & Adventurer Strap -->
        <path
          d="M 128,172 Q 170,184 212,172 L 222,224 Q 170,236 118,224 Z"
          fill="url(#tunicGrad)"
          stroke="#090e14"
          stroke-width="2.8"
          stroke-linejoin="round"
        />
        <!-- Collar Trim -->
        <path d="M 134,174 Q 170,188 206,174" stroke="#334155" stroke-width="4" stroke-linecap="round" fill="none" />
        <!-- Leather Cross-Strap & Forged Gold Buckle -->
        <path d="M 136,175 L 204,224" stroke="#78350f" stroke-width="8" stroke-linecap="round" />
        <path d="M 136,175 L 204,224" stroke="#b45309" stroke-width="2" stroke-dasharray="4 6" stroke-linecap="round" opacity="0.65" />
        <circle cx="170" cy="200" r="7.5" fill="url(#goldCoin)" stroke="#78350f" stroke-width="2" />
        <circle cx="170" cy="200" r="2.6" fill="#fef08a" />

        <!-- Little Paws -->
        <ellipse cx="122" cy="196" rx="11" ry="9" fill="url(#gribbleSkin)" stroke="#063f35" stroke-width="2.2" />
        <ellipse cx="218" cy="196" rx="11" ry="9" fill="url(#gribbleSkin)" stroke="#063f35" stroke-width="2.2" />

        <!-- HELD GEAR (Right Paw) -->
        {#if activeHeld === 'held_torch'}
          <g>
            <rect x="218" y="160" width="7" height="44" rx="3" fill="#78350f" stroke="#451a03" stroke-width="1.5" transform="rotate(14 221 182)" />
            <g class="animate-hearth-flicker">
              <circle cx="228" cy="152" r="20" fill="#f97316" opacity="0.22" />
              <path d="M 218,162 Q 216,144 228,134 Q 238,144 236,162 Z" fill="#f97316" />
              <path d="M 222,161 Q 222,149 228,142 Q 234,149 233,161 Z" fill="#fde047" />
            </g>
          </g>
        {:else if activeHeld === 'held_kettlebell'}
          <g>
            <path d="M 218,195 C 218,184 234,184 234,195" fill="none" stroke="#94a3b8" stroke-width="3.5" />
            <circle cx="226" cy="207" r="13" fill="#1e293b" stroke="#38bdf8" stroke-width="1.8" />
            <text x="226" y="211" text-anchor="middle" font-size="8" font-weight="800" fill="#7dd3fc">KG</text>
          </g>
        {:else if activeHeld === 'held_lantern'}
          <g>
            <line x1="224" y1="194" x2="236" y2="194" stroke="#94a3b8" stroke-width="2.5" />
            <circle cx="236" cy="208" r="20" fill="#2dd4a0" opacity="0.22" />
            <rect x="228" y="198" width="16" height="20" rx="4" fill="#064e3b" stroke="#2dd4a0" stroke-width="1.8" />
            <circle cx="236" cy="208" r="4.5" fill="#99f6e4" />
          </g>
        {:else if activeHeld === 'held_sword'}
          <g transform="rotate(18 224 192)">
            <polygon points="224,116 230,180 218,180" fill="#c084fc" stroke="#f3e8ff" stroke-width="1.2" />
            <line x1="224" y1="126" x2="224" y2="176" stroke="#ffffff" stroke-width="1.2" opacity="0.6" />
            <rect x="212" y="178" width="24" height="5" rx="2" fill="#f5a623" stroke="#78350f" stroke-width="1" />
            <rect x="221" y="183" width="6" height="16" rx="2" fill="#78350f" />
          </g>
        {:else if activeHeld === 'held_staff'}
          <g>
            <path d="M 224,228 L 234,124" stroke="#78350f" stroke-width="5.5" stroke-linecap="round" />
            <circle cx="235" cy="116" r="16" fill="#22d3ee" opacity="0.24" />
            <circle cx="235" cy="116" r="8.5" fill="#67e8f9" stroke="#ecfeff" stroke-width="1.6" />
          </g>
        {/if}

        <!-- Head -->
        <path
          d="M 114,126 C 112,86 138,66 170,66 C 202,66 228,86 226,126 C 224,162 200,182 170,182 C 140,182 116,162 114,126 Z"
          fill="url(#gribbleSkin)"
          stroke="#063f35"
          stroke-width="2.8"
        />

        <!-- Soft Forehead Highlight -->
        <ellipse cx="158" cy="86" rx="24" ry="9" fill="#bbf7d0" opacity="0.2" />

        <!-- Rosy Cheeks -->
        <ellipse cx="132" cy="144" rx="11" ry="6" fill="#fb7185" opacity="0.28" />
        <ellipse cx="208" cy="144" rx="11" ry="6" fill="#fb7185" opacity="0.28" />

        <!-- Expressive Eyebrows -->
        {#if mood === 'Feral'}
          <path d="M 130,103 L 154,111" stroke="#052e27" stroke-width="4" stroke-linecap="round" />
          <path d="M 210,103 L 186,111" stroke="#052e27" stroke-width="4" stroke-linecap="round" />
        {:else if mood === 'Exhausted' || mood === 'Tired'}
          <path d="M 130,109 Q 142,104 154,107" stroke="#052e27" stroke-width="3.2" stroke-linecap="round" fill="none" />
          <path d="M 186,107 Q 198,104 210,109" stroke="#052e27" stroke-width="3.2" stroke-linecap="round" fill="none" />
        {:else}
          <path d="M 130,105 Q 142,97 154,103" stroke="#052e27" stroke-width="3.6" stroke-linecap="round" fill="none" />
          <path d="M 186,103 Q 198,97 210,105" stroke="#052e27" stroke-width="3.6" stroke-linecap="round" fill="none" />
        {/if}

        <!-- Eyes -->
        {#if mood === 'Sleeping'}
          <path d="M 132,126 Q 144,136 156,126" stroke="#e2e8f0" stroke-width="3.6" fill="none" stroke-linecap="round" />
          <path d="M 184,126 Q 196,136 208,126" stroke="#e2e8f0" stroke-width="3.6" fill="none" stroke-linecap="round" />
        {:else if mood === 'Zen'}
          <path d="M 132,126 Q 144,115 156,126" stroke="#e0f2fe" stroke-width="3.8" fill="none" stroke-linecap="round" />
          <path d="M 184,126 Q 196,115 208,126" stroke="#e0f2fe" stroke-width="3.8" fill="none" stroke-linecap="round" />
          <circle cx="170" cy="92" r="4.2" fill="#38bdf8" opacity="0.9" />
        {:else}
          <g class="animate-goblin-blink">
            <!-- Left Eye -->
            <ellipse cx="144" cy="124" rx="14.5" ry="16.5" fill="#090d12" />
            <circle cx="144" cy="124" r="11.5" fill="url(#gribbleEye)" />
            <circle cx="144" cy="124" r="5" fill="#090d12" />
            <circle cx="140" cy="119" r="3.6" fill="#ffffff" />
            <circle cx="148" cy="129" r="1.6" fill="#ffffff" opacity="0.7" />

            <!-- Right Eye -->
            <ellipse cx="196" cy="124" rx="14.5" ry="16.5" fill="#090d12" />
            <circle cx="196" cy="124" r="11.5" fill="url(#gribbleEye)" />
            <circle cx="196" cy="124" r="5" fill="#090d12" />
            <circle cx="192" cy="119" r="3.6" fill="#ffffff" />
            <circle cx="200" cy="129" r="1.6" fill="#ffffff" opacity="0.7" />
          </g>
        {/if}

        <!-- Cute Hooked Nose -->
        <path d="M 165,134 Q 170,145 175,134" stroke="#063f35" stroke-width="3.2" fill="none" stroke-linecap="round" />

        <!-- Mouth & Tusks -->
        {#if animState === 'munch'}
          <ellipse cx="170" cy="156" rx="14" ry="10" fill="#450a0a" stroke="#063f35" stroke-width="2.5" />
          <ellipse cx="170" cy="161" rx="8" ry="4" fill="#fb7185" opacity="0.75" />
        {:else if mood === 'Feral'}
          <path d="M 142,150 Q 170,174 198,150 Z" fill="#450a0a" stroke="#7f1d1d" stroke-width="2" />
          <polygon points="150,151 155,159 160,151" fill="#fefce8" />
          <polygon points="180,151 185,159 190,151" fill="#fefce8" />
        {:else if mood === 'Exhausted' || mood === 'Tired'}
          <path d="M 150,160 Q 170,151 190,160" stroke="#063f35" stroke-width="3.4" fill="none" stroke-linecap="round" />
        {:else}
          <path d="M 144,151 Q 170,169 196,151" stroke="#063f35" stroke-width="3.6" fill="none" stroke-linecap="round" />
          <path d="M 153,157 L 157,146 L 162,158 Z" fill="#fefce8" stroke="#cbd5e1" stroke-width="1" stroke-linejoin="round" />
        {/if}

        <!-- HEADGEAR SLOT (Renders directly on Gribble!) -->
        {#if activeHat === 'hat_moss_cap'}
          <g>
            <path d="M 116,88 Q 170,42 224,88 Q 170,76 116,88 Z" fill="#0f766e" stroke="#5eead4" stroke-width="1.8" />
            <circle cx="148" cy="70" r="4" fill="#5eead4" opacity="0.85" />
            <circle cx="176" cy="62" r="3" fill="#99f6e4" opacity="0.85" />
            <circle cx="196" cy="72" r="3.5" fill="#5eead4" opacity="0.8" />
          </g>
        {:else if activeHat === 'hat_goggles'}
          <g>
            <path d="M 116,96 Q 170,84 224,96" stroke="#78350f" stroke-width="7" fill="none" stroke-linecap="round" />
            <circle cx="148" cy="92" r="14" fill="#1c1917" stroke="#f5a623" stroke-width="3.2" />
            <circle cx="148" cy="92" r="9.5" fill="#fbbf24" opacity="0.45" />
            <circle cx="144" cy="88" r="3" fill="#fef9c3" opacity="0.85" />
            <circle cx="192" cy="92" r="14" fill="#1c1917" stroke="#f5a623" stroke-width="3.2" />
            <circle cx="192" cy="92" r="9.5" fill="#fbbf24" opacity="0.45" />
            <circle cx="188" cy="88" r="3" fill="#fef9c3" opacity="0.85" />
          </g>
        {:else if activeHat === 'hat_viking'}
          <g>
            <path d="M 118,90 C 122,52 218,52 222,90 Z" fill="#475569" stroke="#cbd5e1" stroke-width="2" />
            <rect x="116" y="84" width="108" height="9" rx="4" fill="#64748b" stroke="#cbd5e1" stroke-width="1.4" />
            <!-- Left & Right Ivory Horns -->
            <path d="M 122,76 Q 94,64 102,38 Q 112,56 130,66 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" />
            <path d="M 218,76 Q 246,64 238,38 Q 228,56 210,66 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" />
          </g>
        {:else if activeHat === 'hat_wizard'}
          <g>
            <ellipse cx="170" cy="82" rx="68" ry="12" fill="#312e81" stroke="#818cf8" stroke-width="1.8" />
            <path d="M 128,80 L 166,18 L 208,80 Z" fill="#1e1b4b" stroke="#818cf8" stroke-width="1.8" stroke-linejoin="round" />
            <circle cx="166" cy="48" r="3" fill="#fde047" />
            <circle cx="152" cy="64" r="2" fill="#c7d2fe" />
            <circle cx="184" cy="66" r="2.2" fill="#fde047" />
          </g>
        {:else if activeHat === 'hat_crown' || level >= 8}
          <g>
            <path
              d="M 132,76 L 142,46 L 158,64 L 170,40 L 182,64 L 198,46 L 208,76 Z"
              fill="url(#goldCoin)"
              stroke="#b45309"
              stroke-width="2"
              stroke-linejoin="round"
            />
            <circle cx="170" cy="63" r="4.2" fill="#fb7185" stroke="#fff1f2" stroke-width="1" />
            <circle cx="148" cy="68" r="2.5" fill="#38bdf8" />
            <circle cx="192" cy="68" r="2.5" fill="#38bdf8" />
          </g>
        {/if}
      </g>

      <!-- FAMILIAR FRONT LAYER: Pebble the Cave Slime -->
      {#if activeAura === 'aura_slime'}
        <g class="animate-goblin-breathe">
          <ellipse cx="96" cy="233" rx="18" ry="5" fill="#000" opacity="0.35" />
          <path
            d="M 78,228 C 76,208 86,198 96,198 C 106,198 116,208 114,228 Q 96,235 78,228 Z"
            fill="#34d399"
            fill-opacity="0.78"
            stroke="#a7f3d0"
            stroke-width="1.6"
          />
          <circle cx="91" cy="215" r="2.2" fill="#064e3b" />
          <circle cx="101" cy="215" r="2.2" fill="#064e3b" />
          <ellipse cx="89" cy="206" rx="4" ry="2.2" fill="#ffffff" opacity="0.55" />
        </g>
      {/if}
    </svg>
  </div>
</div>
