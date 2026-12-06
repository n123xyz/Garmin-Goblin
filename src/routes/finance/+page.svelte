<script lang="ts">
  import { onMount } from 'svelte';
  import { invoke, convertFileSrc } from '@tauri-apps/api/core';
  import {
    financialState,
    loadFinancialData,
    saveExpense,
    deleteExpense,
    updateBudget,
    analyzeReceiptOcr,
    requestFinancialReframe,
    saveStressRecord,
  } from '$lib/state/finance.svelte';
  import { goblinState, loadGoblinProfile, setGoblinSpeech } from '$lib/state/goblin.svelte';
  import { biometricsState, loadLatestBiometrics } from '$lib/state/biometrics.svelte';
  import { FINANCIAL_CATEGORIES, type ReceiptAnalysisResponse, type FinancialReframeResult } from '$lib/types/finance';
  import { startVoiceRecording, stopVoiceRecording } from '$lib/services/audioRecorder';
  import toast from 'svelte-french-toast';
  import {
    Wallet,
    Receipt,
    Coins,
    Camera,
    Image as ImageIcon,
    Mic,
    Square,
    Sparkles,
    CheckCircle2,
    Trash2,
    Plus,
    Sliders,
    Search,
    Brain,
    HeartHandshake,
    Wind,
    Activity,
    AlertCircle,
    ArrowRight,
    TrendingDown,
    Zap,
    Play,
    Pause,
    RotateCcw,
    ChevronLeft,
    ChevronRight,
    Calendar,
  } from 'lucide-svelte';

  let activeTab = $state<'ledger' | 'ocr' | 'stress' | 'vault'>('ledger');

  // Biometrics & Goblin
  let bio = $derived(biometricsState.current);
  let goblin = $derived(goblinState.profile);
  let summary = $derived(financialState.summary);
  let expenses = $derived(financialState.expenses);
  let budgets = $derived(financialState.budgets);
  let stressRecords = $derived(financialState.stressRecords);

  // Filtered Expenses
  let filteredExpenses = $derived.by(() => {
    let list = expenses;
    if (financialState.selectedCategory !== 'all') {
      list = list.filter((e) => e.category === financialState.selectedCategory);
    }
    if (financialState.searchQuery.trim()) {
      const q = financialState.searchQuery.toLowerCase();
      list = list.filter(
        (e) =>
          e.merchant.toLowerCase().includes(q) ||
          (e.notes && e.notes.toLowerCase().includes(q)) ||
          e.category.toLowerCase().includes(q)
      );
    }
    return list;
  });

  // OCR Scanner State
  let selectedImageUri = $state<string | null>(null);
  let displayImageUrl = $state<string | null>(null);
  let ocrNotes = $state('');
  let isRecordingVoice = $state(false);
  let recordedAudioBase64 = $state<string | null>(null);
  let liveTranscription = $state('');
  let analysisResult = $state<ReceiptAnalysisResponse | null>(null);
  let isAutoLogged = $state(false);
  let ocrElapsedSeconds = $state(0);
  let ocrTimerInterval: ReturnType<typeof setInterval> | null = null;

  // Manual Expense Modal State
  let showAddModal = $state(false);
  let manualMerchant = $state('');
  let manualAmount = $state<number | ''>('');
  let manualCategory = $state('eating_out');
  let manualDate = $state(new Date().toISOString().split('T')[0]);
  let manualNotes = $state('');
  let manualStress = $state(3);
  let manualIsRecurring = $state(false);
  let isSavingExpense = $state(false);

  // Budget Limit Edit State
  let showBudgetModal = $state(false);
  let editingCategory = $state('rent');
  let editingLimit = $state<number | ''>('');

  // Financial Stress Reframe State
  let stressSituation = $state('');
  let stressThought = $state('');
  let stressCategory = $state('rent');
  let stressScore = $state(7);
  let reframeResult = $state<FinancialReframeResult | null>(null);

  // Somatic Calm Breath Routine State
  let isBreathingRunning = $state(false);
  let breathPhase = $state<'Inhale' | 'Hold' | 'Exhale' | 'Rest'>('Inhale');
  let breathSecondsLeft = $state(4);
  let breathTimerInterval: ReturnType<typeof setInterval> | null = null;
  let breathTotalRounds = $state(0);

  onMount(async () => {
    await Promise.all([
      loadGoblinProfile(),
      loadLatestBiometrics(),
      loadFinancialData(),
    ]);
  });

  // --- Month Navigation Helpers ---
  function getCurrentMonthString(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function getMonthDisplayName(monthStr: string): string {
    if (!monthStr) return '';
    const [yStr, mStr] = monthStr.split('-');
    const year = parseInt(yStr, 10);
    const month = parseInt(mStr, 10) - 1;
    if (isNaN(year) || isNaN(month)) return monthStr;
    const date = new Date(year, month, 1);
    return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }

  function changeMonth(delta: number) {
    const current = financialState.selectedMonth || getCurrentMonthString();
    const [yStr, mStr] = current.split('-');
    let year = parseInt(yStr, 10);
    let month = parseInt(mStr, 10) + delta;
    if (month < 1) {
      month = 12;
      year -= 1;
    } else if (month > 12) {
      month = 1;
      year += 1;
    }
    const nextMonth = `${year}-${String(month).padStart(2, '0')}`;
    financialState.selectedMonth = nextMonth;
    loadFinancialData(nextMonth);
  }

  function goToCurrentMonth() {
    const current = getCurrentMonthString();
    financialState.selectedMonth = current;
    loadFinancialData(current);
  }

  // --- OCR Scanner Methods ---
  async function takePhotoWithCamera() {
    try {
      const isAndroid = /Android/i.test(navigator.userAgent);
      if (isAndroid) {
        toast('Opening Camera for Receipt OCR...');
        const response: any = await invoke('plugin:litert|take_camera_photo');
        if (response && response.path) {
          selectedImageUri = response.path;
          displayImageUrl = response.dataUrl || convertFileSrc(response.path) + `?t=${Date.now()}`;
          analysisResult = null;
          isAutoLogged = false;
          toast.success('Receipt photo captured!');
        }
      } else {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.capture = 'environment';
        input.onchange = (e) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (file) {
            displayImageUrl = URL.createObjectURL(file);
            const reader = new FileReader();
            reader.onloadend = () => {
              selectedImageUri = reader.result as string;
              analysisResult = null;
              isAutoLogged = false;
            };
            reader.readAsDataURL(file);
          }
        };
        input.click();
      }
    } catch (e) {
      if (e !== 'Camera capture cancelled by user') {
        toast.error('Camera capture failed: ' + e);
      }
    }
  }

  async function pickFromGallery() {
    try {
      const isAndroid = /Android/i.test(navigator.userAgent);
      if (isAndroid) {
        toast('Opening Gallery...');
        const response: any = await invoke('plugin:litert|pick_gallery_image');
        if (response && response.path) {
          selectedImageUri = response.path;
          displayImageUrl = response.dataUrl || convertFileSrc(response.path) + `?t=${Date.now()}`;
          analysisResult = null;
          isAutoLogged = false;
          toast.success('Receipt image selected!');
        }
      } else {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (file) {
            displayImageUrl = URL.createObjectURL(file);
            const reader = new FileReader();
            reader.onloadend = () => {
              selectedImageUri = reader.result as string;
              analysisResult = null;
              isAutoLogged = false;
            };
            reader.readAsDataURL(file);
          }
        };
        input.click();
      }
    } catch (e) {
      if (e !== 'Image selection cancelled by user') {
        toast.error('Failed to select receipt: ' + e);
      }
    }
  }

  async function toggleVoiceRecording() {
    if (isRecordingVoice) {
      isRecordingVoice = false;
      try {
        const result = await stopVoiceRecording();
        if (result.base64) {
          recordedAudioBase64 = result.base64;
        }
        if (result.transcription) {
          ocrNotes = result.transcription;
        }
        toast.success('🎙️ Voice description recorded!');
      } catch (err: any) {
        toast.error('Failed to stop recording: ' + err.message);
      }
    } else {
      recordedAudioBase64 = null;
      liveTranscription = '';
      try {
        await startVoiceRecording((text) => {
          liveTranscription = text;
          ocrNotes = text;
        });
        isRecordingVoice = true;
        toast('🎙️ Recording voice note... describe the receipt (e.g. dinner with friends $45)');
      } catch (err: any) {
        isRecordingVoice = false;
        toast.error(err.message || 'Microphone access failed');
      }
    }
  }

  async function runReceiptOcrAnalysis() {
    if ((!selectedImageUri && !ocrNotes.trim() && !recordedAudioBase64) || financialState.isAnalyzingReceipt) {
      return;
    }

    if (isRecordingVoice) {
      await toggleVoiceRecording();
    }

    isAutoLogged = false;
    ocrElapsedSeconds = 0;
    if (ocrTimerInterval) clearInterval(ocrTimerInterval);
    ocrTimerInterval = setInterval(() => {
      ocrElapsedSeconds += 1;
    }, 1000);

    toast('Gemma 4 scanning receipt OCR & extracting financial telemetry...');

    const result = await analyzeReceiptOcr(
      selectedImageUri,
      ocrNotes.trim() !== '' ? ocrNotes : null,
      recordedAudioBase64
    );

    if (ocrTimerInterval) {
      clearInterval(ocrTimerInterval);
      ocrTimerInterval = null;
    }

    if (result) {
      analysisResult = result;
      // Automatically log to financial expenses ledger!
      await saveExpense({
        date: result.date || new Date().toISOString().split('T')[0],
        merchant: result.merchant || 'Extracted Vendor',
        category: result.category || 'other',
        amount: result.totalAmount,
        tax: result.tax,
        tip: result.tip,
        notes: `${result.financialAssessment} — ${result.goblinComment}`,
        receiptImagePath: selectedImageUri || undefined,
        items: result.items,
        stressImpact: result.stressImpactLevel,
        sourceType: selectedImageUri ? 'ocr_receipt' : recordedAudioBase64 ? 'voice_receipt' : 'manual',
        confidenceScore: result.confidenceScore,
      });
      isAutoLogged = true;
      toast.success('✓ Auto-Logged to Cavern Treasury Ledger!');
    }
  }

  function resetOcrScanner() {
    if (isRecordingVoice) {
      stopVoiceRecording();
      isRecordingVoice = false;
    }
    if (ocrTimerInterval) {
      clearInterval(ocrTimerInterval);
      ocrTimerInterval = null;
    }
    selectedImageUri = null;
    displayImageUrl = null;
    ocrNotes = '';
    recordedAudioBase64 = null;
    liveTranscription = '';
    analysisResult = null;
    isAutoLogged = false;
    ocrElapsedSeconds = 0;
  }

  // --- Manual Expense Submissions ---
  async function handleAddManualExpense() {
    if (isSavingExpense) return;
    if (!manualMerchant.trim() || manualAmount === '' || Number(manualAmount) <= 0) {
      toast.error('Please enter merchant and valid amount');
      return;
    }

    isSavingExpense = true;
    try {
      const saved = await saveExpense({
        date: manualDate,
        merchant: manualMerchant.trim(),
        category: manualCategory,
        amount: Number(manualAmount),
        notes: manualNotes.trim() || undefined,
        isRecurring: manualIsRecurring,
        stressImpact: manualStress,
        sourceType: 'manual',
      });

      if (saved) {
        showAddModal = false;
        manualMerchant = '';
        manualAmount = '';
        manualNotes = '';
        manualStress = 3;
        manualIsRecurring = false;
      }
    } finally {
      isSavingExpense = false;
    }
  }

  async function handleSaveBudgetLimit() {
    if (editingLimit === '' || Number(editingLimit) < 0) {
      toast.error('Please enter a valid monthly limit');
      return;
    }
    await updateBudget(editingCategory, Number(editingLimit));
    showBudgetModal = false;
  }

  function openEditBudget(catId: string, currentLimit: number) {
    editingCategory = catId;
    editingLimit = currentLimit;
    showBudgetModal = true;
  }

  // --- Financial Stress CBT & Reframe ---
  async function handleRequestReframe() {
    if (!stressSituation.trim() || !stressThought.trim()) {
      toast.error('Please describe the situation and stressful thought');
      return;
    }

    const res = await requestFinancialReframe(stressSituation, stressThought, stressCategory);
    if (res) {
      reframeResult = res;
      setGoblinSpeech(res.goblinAdvice, 8000);
      toast.success('Financial perspective reframed!');
    }
  }

  async function handleSaveStressCheckIn() {
    if (!reframeResult) return;
    await saveStressRecord({
      date: new Date().toISOString().split('T')[0],
      stressScore,
      categoryTrigger: stressCategory,
      situation: stressSituation,
      automaticThought: stressThought,
      reframedPerspective: reframeResult.reframedThought,
      garminStress: bio?.stress_level ?? 25,
      garminHr: bio?.current_hr ?? 70,
      goblinAdvice: reframeResult.goblinAdvice,
    });
    toast.success('Check-in saved to Financial Stress Vault!');
  }

  // --- Somatic Calm Breath Routine ---
  function startBreathingReset() {
    isBreathingRunning = true;
    breathPhase = 'Inhale';
    breathSecondsLeft = 4;
    breathTotalRounds = 0;

    if (breathTimerInterval) clearInterval(breathTimerInterval);
    breathTimerInterval = setInterval(() => {
      breathSecondsLeft -= 1;
      if (breathSecondsLeft <= 0) {
        if (breathPhase === 'Inhale') {
          breathPhase = 'Hold';
          breathSecondsLeft = 4;
        } else if (breathPhase === 'Hold') {
          breathPhase = 'Exhale';
          breathSecondsLeft = 6;
        } else if (breathPhase === 'Exhale') {
          breathPhase = 'Rest';
          breathSecondsLeft = 2;
        } else {
          breathPhase = 'Inhale';
          breathSecondsLeft = 4;
          breathTotalRounds += 1;
          if (breathTotalRounds >= 4) {
            stopBreathingReset();
            toast.success('Cavern hoard calming breath complete!');
          }
        }
      }
    }, 1000);
  }

  function stopBreathingReset() {
    isBreathingRunning = false;
    if (breathTimerInterval) {
      clearInterval(breathTimerInterval);
      breathTimerInterval = null;
    }
    breathPhase = 'Inhale';
    breathSecondsLeft = 4;
  }
</script>

<div class="max-w-6xl mx-auto p-4 md:p-6 w-full space-y-6 pb-36">
  <!-- Mode Header & Treasury HUD -->
  <div class="bg-gradient-to-r from-zinc-950 via-zinc-900 to-amber-950/40 border border-amber-500/30 rounded-3xl p-5 md:p-6 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4">
    <div class="flex items-center gap-4">
      <div class="w-13 h-13 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-3xl shrink-0 shadow-[0_0_20px_rgba(245,158,11,0.25)]">
        🪙
      </div>
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-xl md:text-2xl font-black text-zinc-100 tracking-tight">Cavern Treasury & Budget</h1>
          <span class="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
            Stress Mode
          </span>
        </div>
        <p class="text-xs md:text-sm text-zinc-400 mt-0.5">
          Track rent, utilities, eating out & receipts with Garmin stress management.
        </p>
      </div>
    </div>

    <!-- Gold & Biometric Quick Pill -->
    <div class="flex items-center gap-3 bg-zinc-950/80 px-4 py-2.5 rounded-2xl border border-zinc-800 shadow-inner">
      <div class="flex items-center gap-1.5 text-amber-400 font-black">
        <Coins class="w-4 h-4" />
        <span class="font-mono text-base">{goblin?.gold || 0}</span>
        <span class="text-xs text-zinc-400 font-medium">Gold</span>
      </div>
      <div class="w-px h-5 bg-zinc-800"></div>
      <div class="flex items-center gap-1.5 text-emerald-400 font-bold text-xs">
        <Activity class="w-3.5 h-3.5" />
        <span>Stress: {bio?.stress_level ?? 25}/100</span>
      </div>
    </div>
  </div>

  <!-- Navigation Tabs -->
  <div class="flex items-center gap-2 border-b border-zinc-800/80 pb-2 overflow-x-auto no-scrollbar">
    <button
      onclick={() => (activeTab = 'ledger')}
      class="flex items-center gap-2 px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all shrink-0 {activeTab === 'ledger'
        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'}"
    >
      <Wallet class="w-4 h-4" />
      <span>Budget & Ledger</span>
    </button>

    <button
      onclick={() => (activeTab = 'ocr')}
      class="flex items-center gap-2 px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all shrink-0 {activeTab === 'ocr'
        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'}"
    >
      <Receipt class="w-4 h-4" />
      <span>Scan Receipt OCR</span>
      {#if financialState.isAnalyzingReceipt}
        <span class="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
      {/if}
    </button>

    <button
      onclick={() => (activeTab = 'stress')}
      class="flex items-center gap-2 px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all shrink-0 {activeTab === 'stress'
        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'}"
    >
      <HeartHandshake class="w-4 h-4" />
      <span>Money Stress Relief</span>
    </button>

    <button
      onclick={() => (activeTab = 'vault')}
      class="flex items-center gap-2 px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all shrink-0 {activeTab === 'vault'
        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'}"
    >
      <Brain class="w-4 h-4" />
      <span>Stress Vault ({stressRecords.length})</span>
    </button>
  </div>

  <!-- TAB 1: BUDGET & LEDGER -->
  {#if activeTab === 'ledger'}
    <!-- Monthly Metrics Dials -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
      <div class="bg-zinc-900/90 border border-zinc-800/80 rounded-2xl p-4 flex flex-col justify-between">
        <span class="text-xs font-bold text-zinc-400 uppercase tracking-wider">Total Spent{summary?.month ? ` (${summary.month})` : ''}</span>
        <div class="mt-2 text-2xl font-black text-zinc-100 font-mono">
          ${summary?.totalSpent.toFixed(2) ?? '0.00'}
        </div>
        <div class="mt-1 text-[11px] text-zinc-400">
          {#if (summary?.totalBudget ?? 0) > 0}
            {((summary?.totalSpent ?? 0) / summary!.totalBudget * 100).toFixed(0)}% of ${summary?.totalBudget.toFixed(0)} budget
          {:else}
            No budget set yet
          {/if}
        </div>
      </div>

      <div class="bg-zinc-900/90 border border-zinc-800/80 rounded-2xl p-4 flex flex-col justify-between">
        <span class="text-xs font-bold text-zinc-400 uppercase tracking-wider">Remaining Budget</span>
        <div class="mt-2 text-2xl font-black font-mono {Number(summary?.remainingBudget ?? 0) < 0 ? 'text-rose-400' : 'text-emerald-400'}">
          ${summary?.remainingBudget.toFixed(2) ?? '0.00'}
        </div>
        <div class="mt-1 text-[11px] text-zinc-400">
          {#if (summary?.totalBudget ?? 0) > 0}
            Day {summary?.currentDayOfMonth ?? 1} of {summary?.totalDaysInMonth ?? 30} ({summary?.daysRemainingInMonth ?? 0}d left)
          {:else}
            Set category limits below
          {/if}
        </div>
      </div>

      <div class="bg-zinc-900/90 border border-zinc-800/80 rounded-2xl p-4 flex flex-col justify-between">
        <span class="text-xs font-bold text-zinc-400 uppercase tracking-wider">Daily Allowance</span>
        <div class="mt-2 text-2xl font-black text-amber-400 font-mono">
          ${summary?.dailyFlexibleAllowance.toFixed(2) ?? '0.00'}<span class="text-xs font-normal text-zinc-400">/day</span>
        </div>
        <div class="mt-1 text-[11px] text-zinc-400">
          {#if (summary?.flexibleBudget ?? 0) > 0}
            Dining, groceries & fun pace
          {:else}
            Set flexible limits below
          {/if}
        </div>
      </div>

      <div class="bg-zinc-900/90 border border-zinc-800/80 rounded-2xl p-4 flex flex-col justify-between">
        <span class="text-xs font-bold text-zinc-400 uppercase tracking-wider">Fixed Monthly</span>
        <div class="mt-2 text-2xl font-black text-zinc-100 font-mono">
          ${summary?.fixedSpent.toFixed(2) ?? '0.00'}
          {#if (summary?.fixedBudget ?? 0) > 0}
            <span class="text-xs font-normal text-zinc-400">/ ${summary?.fixedBudget.toFixed(0)}</span>
          {/if}
        </div>
        <div class="mt-1 text-[11px] text-zinc-400">
          Rent & Utilities commitments
        </div>
      </div>
    </div>

    <!-- Goblin Treasury Reaction Banner -->
    {#if summary?.goblinFinancialTip}
      <div class="bg-gradient-to-r from-zinc-900 via-amber-950/20 to-zinc-900 border border-amber-500/30 rounded-2xl p-4 flex items-start gap-3.5 shadow-lg">
        <span class="text-2xl shrink-0">👹</span>
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <span class="text-xs font-black uppercase tracking-wider text-amber-300">
              Goblin Hoard Mood: {summary.goblinTreasuryMood}
            </span>
          </div>
          <p class="text-xs md:text-sm text-zinc-300 italic leading-relaxed">
            "{summary.goblinFinancialTip}"
          </p>
        </div>
      </div>
    {/if}

    <!-- Category Budget Tracker Cards -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-sm md:text-base font-bold text-zinc-200 flex items-center gap-2">
          <Sliders class="w-4 h-4 text-amber-400" />
          <span>Category Budgets & Progress</span>
        </h2>
        <span class="text-xs text-zinc-400">Click any card to adjust limit</span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {#each FINANCIAL_CATEGORIES as cat}
          {@const catData = summary?.categories.find((c) => c.category === cat.id)}
          {@const spent = catData?.spent ?? 0}
          {@const limit = catData?.budgetLimit ?? 0}
          {@const pct = catData?.percentage ?? 0}
          {@const isOver = pct > 100}

          <button
            onclick={() => openEditBudget(cat.id, limit)}
            class="text-left bg-zinc-900/70 hover:bg-zinc-900 border {isOver ? 'border-rose-500/40' : 'border-zinc-800'} hover:border-amber-500/40 rounded-2xl p-3.5 transition-all group"
          >
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-bold text-zinc-200 group-hover:text-amber-300 transition-colors">
                {cat.label}
              </span>
              <span class="text-[11px] font-mono font-bold {isOver ? 'text-rose-400' : 'text-zinc-400'}">
                {pct.toFixed(0)}%
              </span>
            </div>

            <!-- Progress Bar -->
            <div class="w-full bg-zinc-800 rounded-full h-2 overflow-hidden mb-2">
              <div
                class="h-full rounded-full transition-all {isOver ? 'bg-rose-500' : pct > 80 ? 'bg-amber-500' : 'bg-emerald-500'}"
                style="width: {Math.min(pct, 100)}%"
              ></div>
            </div>

            <div class="flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>${spent.toFixed(2)}</span>
              <span>/ ${limit.toFixed(0)}</span>
            </div>
          </button>
        {/each}
      </div>
    </div>

    <!-- Expense Ledger Section -->
    <div class="bg-zinc-950/80 border border-zinc-800/80 rounded-3xl p-4 md:p-5 space-y-4">
      <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Receipt class="w-4 h-4 text-emerald-400" />
            <span>Expense Ledger ({filteredExpenses.length})</span>
          </h2>
          <p class="text-xs text-zinc-400">Recorded receipts, utilities, dining & rent entries</p>
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-2 w-full md:w-auto">
          <!-- Responsive Month Navigator -->
          <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-700/80 rounded-xl p-1 shrink-0">
            <button
              type="button"
              onclick={() => changeMonth(-1)}
              class="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors"
              title="Previous Month"
            >
              <ChevronLeft class="w-4 h-4" />
            </button>
            <div class="flex items-center gap-1 px-1.5">
              <Calendar class="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span class="text-xs font-bold text-zinc-200 whitespace-nowrap font-mono">
                {getMonthDisplayName(financialState.selectedMonth)}
              </span>
            </div>
            <button
              type="button"
              onclick={() => changeMonth(1)}
              class="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors"
              title="Next Month"
            >
              <ChevronRight class="w-4 h-4" />
            </button>
            {#if financialState.selectedMonth !== getCurrentMonthString()}
              <button
                type="button"
                onclick={goToCurrentMonth}
                class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 transition-colors shrink-0"
              >
                Today
              </button>
            {/if}
          </div>

          <!-- Log Manual Expense Button -->
          <button
            type="button"
            onclick={() => (showAddModal = true)}
            class="flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-zinc-950 font-black text-xs px-3.5 py-2 rounded-xl shadow-md transition-all shrink-0"
          >
            <Plus class="w-4 h-4" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      <!-- Filters & Search -->
      <div class="flex flex-col sm:flex-row items-center gap-2">
        <div class="relative w-full sm:w-64">
          <Search class="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search merchant or notes..."
            bind:value={financialState.searchQuery}
            class="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div class="flex items-center gap-1.5 overflow-x-auto w-full no-scrollbar">
          <button
            onclick={() => (financialState.selectedCategory = 'all')}
            class="px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 transition-all {financialState.selectedCategory === 'all'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'text-zinc-400 hover:text-zinc-200'}"
          >
            All
          </button>
          {#each FINANCIAL_CATEGORIES as cat}
            <button
              onclick={() => (financialState.selectedCategory = cat.id)}
              class="px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 transition-all {financialState.selectedCategory === cat.id
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-zinc-400 hover:text-zinc-200'}"
            >
              {cat.label}
            </button>
          {/each}
        </div>
      </div>

      <!-- Expenses List -->
      {#if filteredExpenses.length === 0}
        <div class="p-8 text-center text-zinc-500 border border-dashed border-zinc-800 rounded-2xl space-y-2">
          <p class="text-sm font-semibold">No expenses logged in this window.</p>
          <p class="text-xs">Scan a receipt or tap "Add Expense" to start building your cavern hoard ledger.</p>
        </div>
      {:else}
        <div class="space-y-2">
          {#each filteredExpenses as exp (exp.id)}
            {@const catMeta = FINANCIAL_CATEGORIES.find((c) => c.id === exp.category)}
            <div class="bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800/80 rounded-2xl p-3 flex items-center justify-between gap-3 transition-all">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl {catMeta?.bgColor ?? 'bg-zinc-800'} {catMeta?.borderColor ?? 'border-zinc-700'} border flex items-center justify-center text-sm font-bold {catMeta?.color ?? 'text-zinc-300'}">
                  {exp.category === 'rent'
                    ? '🏠'
                    : exp.category === 'utilities'
                    ? '⚡'
                    : exp.category === 'eating_out'
                    ? '🍔'
                    : exp.category === 'groceries'
                    ? '🥦'
                    : exp.category === 'transport'
                    ? '⛽'
                    : exp.category === 'entertainment'
                    ? '🎮'
                    : '🏷️'}
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <span class="text-xs md:text-sm font-bold text-zinc-100">{exp.merchant}</span>
                    <span class="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded {catMeta?.bgColor} {catMeta?.color}">
                      {catMeta?.label ?? exp.category}
                    </span>
                    {#if exp.stressImpact >= 4}
                      <span class="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                        High Stress
                      </span>
                    {/if}
                  </div>
                  <div class="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                    <span>{exp.date}</span>
                    {#if exp.sourceType === 'ocr_receipt'}
                      <span>• 📷 Receipt OCR</span>
                    {/if}
                    {#if exp.notes}
                      <span class="truncate max-w-xs md:max-w-md italic">"{exp.notes}"</span>
                    {/if}
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-3">
                <div class="text-right">
                  <div class="text-sm md:text-base font-black font-mono text-zinc-100">
                    ${exp.amount.toFixed(2)}
                  </div>
                  {#if exp.tax > 0 || exp.tip > 0}
                    <div class="text-[10px] text-zinc-500">
                      Tax/Tip: ${(exp.tax + exp.tip).toFixed(2)}
                    </div>
                  {/if}
                </div>
                <button
                  onclick={() => deleteExpense(exp.id)}
                  class="text-zinc-600 hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/10 transition-colors"
                  title="Delete entry"
                >
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  <!-- TAB 2: RECEIPT OCR SCANNER -->
  {#if activeTab === 'ocr'}
    <div class="bg-zinc-950/80 border border-zinc-800/80 rounded-3xl p-5 md:p-6 space-y-6">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 class="text-lg font-bold text-zinc-100 flex items-center gap-2">
            <Receipt class="w-5 h-5 text-amber-400" />
            <span>On-Device Receipt & Bill OCR</span>
          </h2>
          <p class="text-xs text-zinc-400 mt-1">
            Feed receipt photos, utility statements, or rent invoices to Gemma 4 Multimodal for instant itemization and auto-logging.
          </p>
        </div>
        {#if displayImageUrl || ocrNotes}
          <button
            onclick={resetOcrScanner}
            class="text-xs text-zinc-400 hover:text-zinc-200 px-3 py-1.5 rounded-xl border border-zinc-800 hover:bg-zinc-900"
          >
            Reset
          </button>
        {/if}
      </div>

      <!-- Action Buttons (Camera / Gallery / Voice) -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          onclick={takePhotoWithCamera}
          class="flex items-center justify-center gap-2.5 p-4 rounded-2xl bg-zinc-900/80 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 text-zinc-200 font-bold text-xs transition-all shadow-md"
        >
          <Camera class="w-5 h-5 text-amber-400" />
          <span>Snap Camera Photo</span>
        </button>

        <button
          onclick={pickFromGallery}
          class="flex items-center justify-center gap-2.5 p-4 rounded-2xl bg-zinc-900/80 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 text-zinc-200 font-bold text-xs transition-all shadow-md"
        >
          <ImageIcon class="w-5 h-5 text-emerald-400" />
          <span>Upload Image / Bill</span>
        </button>

        <button
          onclick={toggleVoiceRecording}
          class="flex items-center justify-center gap-2.5 p-4 rounded-2xl border font-bold text-xs transition-all shadow-md {isRecordingVoice
            ? 'bg-rose-500/20 border-rose-500/50 text-rose-300 animate-pulse'
            : 'bg-zinc-900/80 hover:bg-zinc-900 border-zinc-800 text-zinc-200'}"
        >
          {#if isRecordingVoice}
            <Square class="w-5 h-5 text-rose-400" />
            <span>Stop Recording</span>
          {:else}
            <Mic class="w-5 h-5 text-cyan-400" />
            <span>Voice Describe</span>
          {/if}
        </button>
      </div>

      <!-- Image Preview / Live Voice Output -->
      {#if displayImageUrl}
        <div class="relative w-full max-h-72 rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-900/50 flex items-center justify-center">
          <img src={displayImageUrl} alt="Receipt preview" class="max-h-72 object-contain" />
        </div>
      {/if}

      {#if liveTranscription}
        <div class="p-3 bg-cyan-950/20 border border-cyan-500/30 rounded-xl text-xs text-cyan-200 flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
          <span>{liveTranscription}</span>
        </div>
      {/if}

      <!-- Additional Notes or Voice transcription -->
      <div class="space-y-1.5">
        <label for="ocr-notes-input" class="text-xs font-bold text-zinc-300">Notes or Amount Clarification (Optional)</label>
        <textarea
          id="ocr-notes-input"
          bind:value={ocrNotes}
          placeholder="e.g. Paid electric bill via ConEd online portal $85.50 or Lunch with coworkers"
          rows="2"
          class="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-amber-500"
        ></textarea>
      </div>

      <!-- Execute OCR Button -->
      <button
        onclick={runReceiptOcrAnalysis}
        disabled={financialState.isAnalyzingReceipt || (!selectedImageUri && !ocrNotes.trim())}
        class="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-zinc-950 font-black text-sm shadow-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
      >
        {#if financialState.isAnalyzingReceipt}
          <Sparkles class="w-4 h-4 animate-spin text-zinc-950" />
          <span>Multimodal OCR Analyzing ({ocrElapsedSeconds}s)...</span>
        {:else}
          <Sparkles class="w-4 h-4" />
          <span>Analyze Receipt & Ingest to Ledger</span>
        {/if}
      </button>

      <!-- OCR Result Card -->
      {#if analysisResult}
        <div class="bg-zinc-900/90 border border-amber-500/40 rounded-3xl p-5 space-y-4 shadow-2xl animate-in fade-in duration-300">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                {analysisResult.detectedType}
              </span>
              <span class="text-sm font-bold text-zinc-200">{analysisResult.merchant}</span>
            </div>
            <div class="text-xl font-black font-mono text-emerald-400">
              ${analysisResult.totalAmount.toFixed(2)}
            </div>
          </div>

          <!-- Items Breakdown -->
          {#if analysisResult.items && analysisResult.items.length > 0}
            <div class="space-y-1.5 border-t border-zinc-800 pt-3">
              <span class="text-xs font-bold text-zinc-400 uppercase tracking-wider">Itemized Breakdown</span>
              <div class="space-y-1 max-h-40 overflow-y-auto pr-1">
                {#each analysisResult.items as it}
                  <div class="flex items-center justify-between text-xs text-zinc-300 py-0.5">
                    <span>{it.name}</span>
                    <span class="font-mono text-zinc-400">${it.price.toFixed(2)}</span>
                  </div>
                {/each}
              </div>
            </div>
          {/if}

          <!-- Subtotal / Tax / Category -->
          <div class="flex items-center justify-between text-xs text-zinc-400 border-t border-zinc-800 pt-3 font-mono">
            <span>Category: <strong class="text-zinc-200 capitalize">{analysisResult.category}</strong></span>
            <span>Tax: ${analysisResult.tax.toFixed(2)}</span>
            <span>Tip: ${analysisResult.tip.toFixed(2)}</span>
          </div>

          <!-- Goblin Commentary -->
          {#if analysisResult.goblinComment}
            <div class="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3.5 flex items-start gap-3">
              <span class="text-2xl">👹</span>
              <div class="space-y-0.5">
                <span class="text-xs font-bold text-amber-300">Goblin Treasury Reaction</span>
                <p class="text-xs text-zinc-300 italic">"{analysisResult.goblinComment}"</p>
              </div>
            </div>
          {/if}

          {#if isAutoLogged}
            <div class="flex items-center gap-2 text-emerald-400 text-xs font-bold">
              <CheckCircle2 class="w-4 h-4" />
              <span>Auto-logged to Cavern Ledger (+50 XP, +15 Gold)!</span>
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  <!-- TAB 3: FINANCIAL STRESS CBT & SOMATIC RESET -->
  {#if activeTab === 'stress'}
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <!-- Left: Somatic Biometrics & Calming Breath Reset -->
      <div class="bg-zinc-950/80 border border-zinc-800/80 rounded-3xl p-5 md:p-6 space-y-5">
        <div>
          <h2 class="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Activity class="w-4 h-4 text-emerald-400" />
            <span>Garmin Biometric Stress Status</span>
          </h2>
          <p class="text-xs text-zinc-400 mt-0.5">Real-time physiological load during financial decisions</p>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div class="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3 text-center">
            <span class="text-[10px] uppercase font-bold text-zinc-500 block">Stress Index</span>
            <span class="text-xl font-black font-mono {Number(bio?.stress_level ?? 25) > 45 ? 'text-rose-400' : 'text-emerald-400'}">
              {bio?.stress_level ?? 25}/100
            </span>
          </div>

          <div class="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3 text-center">
            <span class="text-[10px] uppercase font-bold text-zinc-500 block">Body Battery</span>
            <span class="text-xl font-black font-mono text-emerald-400">
              {bio?.body_battery ?? 80}%
            </span>
          </div>

          <div class="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3 text-center">
            <span class="text-[10px] uppercase font-bold text-zinc-500 block">HRV RMSSD</span>
            <span class="text-xl font-black font-mono text-cyan-400">
              {bio?.hrv_rmssd ?? 45} ms
            </span>
          </div>
        </div>

        <!-- Somatic Calming Breath Interactive Widget -->
        <div class="bg-zinc-900/80 border border-zinc-800 rounded-3xl p-5 space-y-4 text-center">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
              <Wind class="w-4 h-4 text-cyan-400" />
              <span>Hoard Guardian Calming Breath</span>
            </span>
            <span class="text-[10px] font-mono text-zinc-400">Box Vagal Reset</span>
          </div>

          <!-- Circular Breathing Animation Placeholder -->
          <div class="relative w-36 h-36 mx-auto flex items-center justify-center">
            <div
              class="absolute inset-0 rounded-full border-4 transition-all duration-1000 {isBreathingRunning
                ? breathPhase === 'Inhale'
                  ? 'border-emerald-400 scale-110'
                  : breathPhase === 'Hold'
                  ? 'border-amber-400 scale-110'
                  : 'border-cyan-400 scale-90'
                : 'border-zinc-800'}"
            ></div>
            <div class="space-y-0.5">
              <span class="text-sm font-black text-zinc-100 uppercase tracking-wider block">
                {isBreathingRunning ? breathPhase : 'Ready'}
              </span>
              <span class="text-2xl font-black font-mono text-amber-300 block">
                {isBreathingRunning ? `${breathSecondsLeft}s` : '4-4-6'}
              </span>
            </div>
          </div>

          <p class="text-xs text-zinc-400 leading-relaxed max-w-sm mx-auto">
            Deep diaphragmatic breathing lowers heart rate variability friction and halts financial panic impulses.
          </p>

          <div class="flex items-center justify-center gap-3">
            {#if isBreathingRunning}
              <button
                onclick={stopBreathingReset}
                class="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold"
              >
                <Pause class="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            {:else}
              <button
                onclick={startBreathingReset}
                class="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-zinc-950 text-xs font-black shadow-lg"
              >
                <Play class="w-3.5 h-3.5" />
                <span>Start 60s Breath Reset</span>
              </button>
            {/if}
          </div>
        </div>
      </div>

      <!-- Right: CBT Financial Thought Reframe Form -->
      <div class="bg-zinc-950/80 border border-zinc-800/80 rounded-3xl p-5 md:p-6 space-y-4">
        <div>
          <h2 class="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Brain class="w-4 h-4 text-purple-400" />
            <span>Financial Thought Restructuring</span>
          </h2>
          <p class="text-xs text-zinc-400 mt-0.5">Reframe money anxiety, rent guilt, or dining regrets into empowerments.</p>
        </div>

        <div class="space-y-3">
          <div>
            <label for="stress-category-select" class="text-xs font-bold text-zinc-300 block mb-1">Expense Trigger Category</label>
            <select
              id="stress-category-select"
              bind:value={stressCategory}
              class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
            >
              {#each FINANCIAL_CATEGORIES as cat}
                <option value={cat.id}>{cat.label}</option>
              {/each}
            </select>
          </div>

          <div>
            <label for="stress-situation-input" class="text-xs font-bold text-zinc-300 block mb-1">Situation / Financial Event</label>
            <input
              id="stress-situation-input"
              type="text"
              placeholder="e.g. Rent payment due next week, or spent $70 on eating out with friends"
              bind:value={stressSituation}
              class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label for="stress-thought-input" class="text-xs font-bold text-zinc-300 block mb-1">Automatic Stressful Thought</label>
            <textarea
              id="stress-thought-input"
              rows="2"
              placeholder="e.g. I have no control over my spending and I am failing my budget"
              bind:value={stressThought}
              class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
            ></textarea>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1">
              <label for="distress-slider" class="text-xs font-bold text-zinc-300">Distress Level (1-10)</label>
              <span class="text-xs font-mono font-bold text-rose-400">{stressScore}/10</span>
            </div>
            <input
              id="distress-slider"
              type="range"
              min="1"
              max="10"
              bind:value={stressScore}
              class="w-full accent-rose-500"
            />
          </div>

          <button
            onclick={handleRequestReframe}
            disabled={financialState.isReframing || !stressSituation.trim() || !stressThought.trim()}
            class="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-zinc-100 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
          >
            {#if financialState.isReframing}
              <Sparkles class="w-3.5 h-3.5 animate-spin" />
              <span>Untangling Financial Stress...</span>
            {:else}
              <Sparkles class="w-3.5 h-3.5" />
              <span>Reframe Financial Thought</span>
            {/if}
          </button>
        </div>

        <!-- Reframed Output Card -->
        {#if reframeResult}
          <div class="bg-zinc-900/90 border border-purple-500/40 rounded-2xl p-4 space-y-3 mt-4 animate-in fade-in duration-300">
            <span class="text-xs font-bold text-purple-300 uppercase tracking-wider">Reframed Perspective</span>
            <p class="text-xs text-zinc-200 leading-relaxed">
              {reframeResult.reframedThought}
            </p>

            {#if reframeResult.actionableBudgetSteps.length > 0}
              <div class="space-y-1">
                <span class="text-[11px] font-bold text-zinc-400 uppercase">Actionable Micro-Steps:</span>
                <ul class="text-xs text-zinc-300 space-y-0.5 list-disc list-inside">
                  {#each reframeResult.actionableBudgetSteps as step}
                    <li>{step}</li>
                  {/each}
                </ul>
              </div>
            {/if}

            <div class="bg-purple-500/10 border border-purple-500/30 rounded-xl p-3 flex items-start gap-2.5">
              <span class="text-xl">👹</span>
              <p class="text-xs text-zinc-300 italic">
                "{reframeResult.goblinAdvice}"
              </p>
            </div>

            <button
              onclick={handleSaveStressCheckIn}
              class="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs transition-all"
            >
              Save to Stress Vault (+35 XP, +10 Gold)
            </button>
          </div>
        {/if}
      </div>
    </div>
  {/if}

  <!-- TAB 4: FINANCIAL STRESS VAULT -->
  {#if activeTab === 'vault'}
    <div class="bg-zinc-950/80 border border-zinc-800/80 rounded-3xl p-5 md:p-6 space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Brain class="w-4 h-4 text-purple-400" />
            <span>Financial Stress Records Vault</span>
          </h2>
          <p class="text-xs text-zinc-400">Historical record of money anxiety untangled with somatic Garmin telemetry</p>
        </div>
      </div>

      {#if stressRecords.length === 0}
        <div class="p-8 text-center text-zinc-500 border border-dashed border-zinc-800 rounded-2xl">
          <p class="text-sm font-semibold">No stress check-ins logged yet.</p>
          <p class="text-xs mt-1">Use the "Money Stress Relief" tab when you feel financial friction or anxiety.</p>
        </div>
      {:else}
        <div class="space-y-3">
          {#each stressRecords as rec (rec.id)}
            <div class="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4 space-y-2">
              <div class="flex items-center justify-between text-xs">
                <div class="flex items-center gap-2">
                  <span class="font-bold text-zinc-200 capitalize">{rec.categoryTrigger}</span>
                  <span class="text-zinc-500">•</span>
                  <span class="text-zinc-400">{rec.date}</span>
                </div>
                <div class="flex items-center gap-2 font-mono text-xs">
                  <span class="text-rose-400">Stress: {rec.stressScore}/10</span>
                  <span class="text-zinc-500">•</span>
                  <span class="text-emerald-400">Garmin: {rec.garminStress}/100</span>
                </div>
              </div>

              <p class="text-xs text-zinc-400 italic">"{rec.situation}"</p>
              <div class="bg-zinc-950/60 border border-zinc-800/60 rounded-xl p-3 text-xs text-zinc-200">
                <strong class="text-purple-300 block mb-1">Reframed Perspective:</strong>
                {rec.reframedPerspective}
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

<!-- Modal: Add Manual Expense -->
{#if showAddModal}
  <div class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="bg-zinc-950 border border-zinc-800 rounded-3xl p-5 md:p-6 w-full max-w-md space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-bold text-zinc-100 flex items-center gap-2">
          <Plus class="w-4 h-4 text-emerald-400" />
          <span>Log Expense Entry</span>
        </h3>
        <button onclick={() => (showAddModal = false)} class="text-zinc-400 hover:text-zinc-200 text-sm font-bold">
          ✕
        </button>
      </div>

      <div class="space-y-3 text-xs">
        <div>
          <label for="manual-merchant-input" class="font-bold text-zinc-300 block mb-1">Merchant / Vendor</label>
          <input
            id="manual-merchant-input"
            type="text"
            placeholder="e.g. Trader Joe's, Landlord, Electric Utility"
            bind:value={manualMerchant}
            class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="manual-amount-input" class="font-bold text-zinc-300 block mb-1">Amount ($)</label>
            <input
              id="manual-amount-input"
              type="number"
              step="0.01"
              placeholder="0.00"
              bind:value={manualAmount}
              class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-amber-500 font-mono"
            />
          </div>

          <div>
            <label for="manual-date-input" class="font-bold text-zinc-300 block mb-1">Date</label>
            <input
              id="manual-date-input"
              type="date"
              bind:value={manualDate}
              class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div>
          <label for="manual-category-select" class="font-bold text-zinc-300 block mb-1">Category</label>
          <select
            id="manual-category-select"
            bind:value={manualCategory}
            class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-amber-500"
          >
            {#each FINANCIAL_CATEGORIES as cat}
              <option value={cat.id}>{cat.label}</option>
            {/each}
          </select>
        </div>

        <div>
          <label for="manual-notes-input" class="font-bold text-zinc-300 block mb-1">Notes (Optional)</label>
          <input
            id="manual-notes-input"
            type="text"
            placeholder="Details, items or purpose"
            bind:value={manualNotes}
            class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div class="flex items-center justify-between pt-1">
          <span class="text-zinc-300 font-bold">Stress Impact</span>
          <div class="flex items-center gap-2">
            {#each [1, 2, 3, 4, 5] as lvl}
              <button
                type="button"
                onclick={() => (manualStress = lvl)}
                class="w-7 h-7 rounded-lg font-bold font-mono text-xs transition-all {manualStress === lvl
                  ? 'bg-amber-500 text-zinc-950 font-black'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'}"
              >
                {lvl}
              </button>
            {/each}
          </div>
        </div>
      </div>

      <div class="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
        <button
          type="button"
          onclick={() => (showAddModal = false)}
          disabled={isSavingExpense}
          class="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-zinc-200"
        >
          Cancel
        </button>
        <button
          type="button"
          onclick={handleAddManualExpense}
          disabled={isSavingExpense}
          class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-zinc-950 font-black text-xs shadow-md transition-all {isSavingExpense ? 'opacity-50 cursor-not-allowed' : ''}"
        >
          {isSavingExpense ? 'Saving...' : 'Save to Ledger'}
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- Modal: Edit Category Budget Limit -->
{#if showBudgetModal}
  <div class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="bg-zinc-950 border border-zinc-800 rounded-3xl p-5 md:p-6 w-full max-w-sm space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-bold text-zinc-100 flex items-center gap-2">
          <Sliders class="w-4 h-4 text-amber-400" />
          <span>Adjust Monthly Budget</span>
        </h3>
        <button onclick={() => (showBudgetModal = false)} class="text-zinc-400 hover:text-zinc-200 text-sm font-bold">
          ✕
        </button>
      </div>

      <div class="space-y-3 text-xs">
        <div>
          <span class="text-zinc-400 block mb-1">Category</span>
          <span class="text-sm font-bold text-zinc-100 capitalize">
            {FINANCIAL_CATEGORIES.find((c) => c.id === editingCategory)?.label ?? editingCategory}
          </span>
        </div>

        <div>
          <label for="monthly-limit-input" class="font-bold text-zinc-300 block mb-1">Monthly Budget Limit ($)</label>
          <input
            id="monthly-limit-input"
            type="number"
            step="10"
            bind:value={editingLimit}
            class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-amber-500 font-mono text-sm"
          />
        </div>
      </div>

      <div class="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
        <button
          onclick={() => (showBudgetModal = false)}
          class="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-zinc-200"
        >
          Cancel
        </button>
        <button
          onclick={handleSaveBudgetLimit}
          class="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs shadow-md transition-all"
        >
          Update Limit
        </button>
      </div>
    </div>
  </div>
{/if}
