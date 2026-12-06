<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { invoke } from '@tauri-apps/api/core';
  import { marked } from 'marked';
  import { goblinState, loadAllGoblinData, setGoblinSpeech } from '$lib/state/goblin.svelte';
  import { biometricsState, loadLatestBiometrics } from '$lib/state/biometrics.svelte';
  import GoblinAvatar from '$lib/components/GoblinAvatar.svelte';
  import type { ChatMessage, ChatResponse } from '$lib/types/garmin';
  import { Send, Trash2, User, HeartHandshake, Lock, Sparkles, Swords } from 'lucide-svelte';
  import toast from 'svelte-french-toast';

  let isTherapyMode = $state(false);
  let messages = $state<ChatMessage[]>([]);
  let therapyMessages = $state<ChatMessage[]>([]);
  let inputPrompt = $state('');
  let isSending = $state(false);
  let chatScrollContainer: HTMLDivElement | null = $state(null);

  let goblin = $derived(goblinState.profile);
  let bio = $derived(biometricsState.current);

  const coachingPrompts = [
    'How is my Body Battery and recovery looking?',
    'Should I push hard or recover today?',
    'Roast my sleep schedule!',
    'Give me a tough-love goblin pep talk!',
  ];

  const therapyPrompts = [
    'I am feeling overwhelmed right now.',
    'Help me reframe an anxious thought.',
    'My body feels tense and tired today.',
    'Let us do a calm decompression check-in.',
  ];

  let currentPrompts = $derived(isTherapyMode ? therapyPrompts : coachingPrompts);
  let currentDisplayMessages = $derived(isTherapyMode ? therapyMessages : messages);

  function isTauriRuntime(): boolean {
    return typeof window !== 'undefined' && Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__);
  }

  function renderMarkdown(raw: string): string {
    const escaped = raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return String(marked.parse(escaped, { breaks: true, gfm: true }));
  }

  onMount(async () => {
    await Promise.all([loadAllGoblinData(), loadLatestBiometrics()]);
    await loadChatHistory();
    initTherapyGreeting();
  });

  function initTherapyGreeting() {
    if (therapyMessages.length === 0) {
      therapyMessages = [
        {
          role: 'assistant',
          content: `Welcome to the **Cavern Sanctuary**. I am ${goblin?.name || 'Gribble'}, your Goblin Counselor.\n\nIn this mode, conversations stay **100% ephemeral in memory** and are never written to disk. Your Body Battery is **${bio?.body_battery || 82}%** and Stress is **${bio?.stress_level || 24}**. Take a slow breath—what is on your mind?`,
          goblinMood: 'Zen',
        },
      ];
    }
  }

  async function loadChatHistory() {
    try {
      if (isTauriRuntime()) {
        const history = await invoke<any[]>('get_chat_history');
        if (history && Array.isArray(history)) {
          messages = history.map((h) => ({
            role: h.role,
            content: h.content,
            goblinMood: h.goblinMood,
            audioBase64: h.audioBase64,
          }));
        }
      }
      if (messages.length === 0) {
        messages = [
          {
            role: 'assistant',
            content: `GRAH! Welcome back to the cavern! I am **${goblin?.name || 'Gribble'}**, your on-device Garmin coach.\n\nRight now your Body Battery is **${bio?.body_battery || 81}%**, Steps are **${(bio?.steps || 0).toLocaleString()}**, and Stress is **${bio?.stress_level || 26}**. Ask me about workouts, sleep recovery, or nutrition!`,
            goblinMood: 'Energetic',
          },
        ];
      }
      await scrollToBottom();
    } catch (e) {
      console.error('Failed to load chat history:', e);
    }
  }

  async function scrollToBottom() {
    await tick();
    if (chatScrollContainer) {
      chatScrollContainer.scrollTop = chatScrollContainer.scrollHeight;
    }
  }

  async function sendMessage(text?: string) {
    const promptToSend = text || inputPrompt.trim();
    if (!promptToSend || isSending) return;

    const userMsg: ChatMessage = { role: 'user', content: promptToSend };
    inputPrompt = '';
    isSending = true;

    if (isTherapyMode) {
      therapyMessages = [...therapyMessages, userMsg];
      await scrollToBottom();

      try {
        if (isTauriRuntime()) {
          const response = await invoke<ChatResponse>('chat_with_therapy_goblin', {
            history: therapyMessages,
          });
          therapyMessages = [
            ...therapyMessages,
            { role: 'assistant', content: response.response, goblinMood: response.goblin_mood },
          ];
          setGoblinSpeech(response.response.slice(0, 100) + '...', 5000);
        } else {
          await new Promise((r) => setTimeout(r, 450));
          therapyMessages = [
            ...therapyMessages,
            {
              role: 'assistant',
              content:
                'Thank you for sharing that out loud. Let us slow the pace together: notice your shoulders dropping on your next exhale. What feels like the single heaviest piece right now?',
              goblinMood: 'Zen',
            },
          ];
        }
        await scrollToBottom();
      } catch (e) {
        toast.error('Failed to chat in therapy mode: ' + e);
      } finally {
        isSending = false;
      }
    } else {
      messages = [...messages, userMsg];
      await scrollToBottom();

      try {
        if (isTauriRuntime()) {
          await invoke('save_chat_message', {
            role: 'user',
            content: promptToSend,
            goblinMood: null,
            audioBase64: null,
          });

          const response = await invoke<ChatResponse>('chat_with_goblin', {
            history: messages,
            imageUri: null,
            audioBase64: null,
            mode: null,
          });

          messages = [
            ...messages,
            { role: 'assistant', content: response.response, goblinMood: response.goblin_mood },
          ];
          setGoblinSpeech(response.response.slice(0, 100) + '...', 5000);

          await invoke('save_chat_message', {
            role: 'assistant',
            content: response.response,
            goblinMood: response.goblin_mood,
            audioBase64: null,
          });
        } else {
          await new Promise((r) => setTimeout(r, 450));
          const bb = bio?.body_battery ?? 81;
          messages = [
            ...messages,
            {
              role: 'assistant',
              content: `With your Body Battery at **${bb}%**, you have plenty of spark for a focused 30-minute session! Hydrate first, warm up for 5 minutes, and come back to claim your bounty gold!`,
              goblinMood: 'Energetic',
            },
          ];
        }
        await scrollToBottom();
      } catch (e) {
        toast.error('Failed to chat: ' + e);
      } finally {
        isSending = false;
      }
    }
  }

  async function clearHistory() {
    if (isTherapyMode) {
      therapyMessages = [];
      initTherapyGreeting();
      toast.success('Therapy chat memory wiped clean.');
    } else {
      try {
        if (isTauriRuntime()) {
          await invoke('clear_chat_history');
        }
        messages = [
          {
            role: 'assistant',
            content: 'Chat history cleared! Fresh parchment in the cavern. What is the plan today, warrior?',
            goblinMood: 'Neutral',
          },
        ];
        toast.success('History cleared');
      } catch (e) {
        toast.error('Failed to clear history: ' + e);
      }
    }
  }
</script>

<div class="max-w-4xl mx-auto p-4 md:p-6 w-full flex flex-col h-full flex-1">
  <!-- Header Card with Live Equipped Gribble Portrait -->
  <div class="cavern-card rounded-3xl px-4 py-3 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div class="flex items-center gap-3 min-w-0">
      <div class="w-12 h-12 rounded-2xl bg-[#090d12] border {isTherapyMode ? 'border-teal-400/35' : 'border-emerald-400/30'} flex items-center justify-center overflow-hidden shrink-0">
        <GoblinAvatar compact={true} showScene={false} showSpeech={false} interactive={false} />
      </div>
      <div class="min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <h1 class="font-display text-lg font-bold text-zinc-50 truncate">
            {isTherapyMode ? `Counselor ${goblin?.name || 'Gribble'}` : `${goblin?.name || 'Gribble'} Coach`}
          </h1>
          <span
            class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider {isTherapyMode
              ? 'bg-teal-500/18 text-teal-300 border border-teal-400/30'
              : 'bg-emerald-500/18 text-emerald-300 border border-emerald-400/30'}"
          >
            {isTherapyMode ? 'Ephemeral' : 'On-Device AI'}
          </span>
        </div>
        <p class="text-xs text-zinc-400 truncate">
          {isTherapyMode ? 'Confidential reflection • zero history stored' : `Powered by your live vitals • Lv.${goblin?.level || 1} ${goblin?.evolution_rank || 'Cave Scamp'}`}
        </p>
      </div>
    </div>

    <div class="flex items-center gap-2 self-end sm:self-center">
      <div class="flex items-center bg-[#070a0e] p-1 rounded-xl border border-white/[0.08] text-xs font-bold">
        <button
          type="button"
          onclick={() => (isTherapyMode = false)}
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer {!isTherapyMode
            ? 'bg-emerald-500/18 text-emerald-200 border border-emerald-400/35'
            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'}"
        >
          <Swords class="w-3.5 h-3.5" />
          <span>Coach</span>
        </button>
        <button
          type="button"
          onclick={() => {
            isTherapyMode = true;
            initTherapyGreeting();
          }}
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer {isTherapyMode
            ? 'bg-teal-500/18 text-teal-200 border border-teal-400/35'
            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'}"
        >
          <HeartHandshake class="w-3.5 h-3.5" />
          <span>Therapy</span>
        </button>
      </div>

      <button
        type="button"
        onclick={clearHistory}
        class="w-9 h-9 rounded-xl bg-white/[0.04] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-400/35 text-zinc-400 hover:text-rose-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        title={isTherapyMode ? 'Wipe Ephemeral Memory' : 'Clear Chat History'}
      >
        <Trash2 class="w-4 h-4" />
      </button>
    </div>
  </div>

  <!-- Ephemeral Privacy Banner -->
  {#if isTherapyMode}
    <div class="mb-3 px-3.5 py-2 rounded-2xl bg-teal-500/[0.08] border border-teal-400/25 flex items-center justify-between text-xs text-teal-200">
      <div class="flex items-center gap-2">
        <Lock class="w-3.5 h-3.5 text-teal-400 shrink-0" />
        <span>Strictly in-memory only. Nothing here is ever saved to SQLite.</span>
      </div>
      <a href="/therapy" class="text-teal-300 hover:text-teal-100 font-bold shrink-0 ml-2 underline">
        CBT Tools →
      </a>
    </div>
  {/if}

  <!-- Messages Scroll Area -->
  <div bind:this={chatScrollContainer} class="flex-1 overflow-y-auto space-y-4 pr-1 pb-4">
    {#each currentDisplayMessages as msg}
      {#if msg.role === 'user'}
        <div class="flex items-end justify-end gap-2.5">
          <div
            class="max-w-lg {isTherapyMode
              ? 'bg-teal-500/20 border border-teal-400/35 text-teal-50'
              : 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white border border-emerald-400/30'} px-4 py-3 rounded-2xl rounded-br-sm shadow-md text-xs md:text-sm font-medium leading-relaxed"
          >
            {msg.content}
          </div>
          <div class="w-8 h-8 rounded-xl {isTherapyMode ? 'bg-teal-600/30 border-teal-400/30 text-teal-200' : 'bg-emerald-500/20 border-emerald-400/30 text-emerald-200'} border flex items-center justify-center shrink-0">
            <User class="w-4 h-4" />
          </div>
        </div>
      {:else}
        <div class="flex items-start gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-[#0e141c] border {isTherapyMode ? 'border-teal-400/35' : 'border-emerald-400/30'} flex items-center justify-center shrink-0 overflow-hidden">
            <img src="/goblin.svg" alt="Gribble" class="w-7 h-7 rounded-lg" />
          </div>
          <div class="max-w-xl cavern-card px-4 py-3.5 rounded-2xl rounded-tl-sm text-xs md:text-sm text-zinc-200 leading-relaxed goblin-prose">
            {@html renderMarkdown(msg.content)}
          </div>
        </div>
      {/if}
    {/each}

    {#if isSending}
      <div class="flex items-center gap-2 text-xs {isTherapyMode ? 'text-teal-300' : 'text-emerald-300'} italic animate-pulse pl-10">
        <Sparkles class="w-3.5 h-3.5" />
        <span>{goblin?.name || 'Gribble'} {isTherapyMode ? 'is listening carefully...' : 'is consulting the cavern runes...'}</span>
      </div>
    {/if}
  </div>

  <!-- Quick Prompt Chips -->
  <div class="flex flex-wrap items-center gap-2 py-2 mb-2">
    {#each currentPrompts as q}
      <button
        type="button"
        onclick={() => sendMessage(q)}
        class="text-xs font-semibold px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] {isTherapyMode
          ? 'hover:border-teal-400/35 text-teal-200/90'
          : 'hover:border-emerald-400/35 text-zinc-300'} transition-colors cursor-pointer"
      >
        {q}
      </button>
    {/each}
  </div>

  <!-- Input Composer -->
  <form
    onsubmit={(e) => {
      e.preventDefault();
      sendMessage();
    }}
    class="flex items-center gap-2 cavern-card rounded-2xl p-2"
  >
    <input
      type="text"
      placeholder={isTherapyMode ? 'Speak openly (ephemeral & private)...' : 'Ask Gribble about training, sleep, or fuel...'}
      bind:value={inputPrompt}
      disabled={isSending}
      class="flex-1 bg-transparent px-3 py-2 text-xs md:text-sm text-zinc-100 focus:outline-none placeholder:text-zinc-500"
    />

    <button
      type="submit"
      disabled={!inputPrompt.trim() || isSending}
      class="w-10 h-10 rounded-xl {isTherapyMode
        ? 'bg-teal-400 hover:bg-teal-300'
        : 'bg-emerald-400 hover:bg-emerald-300'} disabled:opacity-35 text-zinc-950 flex items-center justify-center transition-all cursor-pointer shrink-0 font-bold active:scale-95"
    >
      <Send class="w-4 h-4" />
    </button>
  </form>
</div>
