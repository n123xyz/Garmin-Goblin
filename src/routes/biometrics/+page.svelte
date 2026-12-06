<script lang="ts">
  import { onMount } from 'svelte';
  import { invoke } from '@tauri-apps/api/core';
  import {
    biometricsState,
    loadLatestBiometrics,
    loadBiometricsHistory,
    loadActivities,
    loadGpsTracks
  } from '$lib/state/biometrics.svelte';
  import { loadGoblinProfile } from '$lib/state/goblin.svelte';
  import MedGemmaCard from '$lib/components/MedGemmaCard.svelte';
  import BiometricGauge from '$lib/components/BiometricGauge.svelte';
  import LeafletMap from '$lib/components/LeafletMap.svelte';
  import GarminDeviceCard from '$lib/components/GarminDeviceCard.svelte';
  import {
    Activity,
    Moon,
    Zap,
    Flame,
    HeartPulse,
    ShieldCheck,
    Compass,
    Dumbbell,
    RefreshCw,
    PlusCircle,
    CheckCircle2,
    Map,
    Radio,
    ShieldAlert,
    Calendar,
    History,
    TrendingUp,
    ChevronRight
  } from 'lucide-svelte';
  import toast from 'svelte-french-toast';
  import type { GarminActivity, GarminBiometrics } from '$lib/types/garmin';

  let isSyncingActivity = $state(false);
  let showLogModal = $state(false);
  let privacyCloak = $state(true);

  // Quick activity log state
  let newActType = $state('Run');
  let newActTitle = $state('Goblin Cavern 5K');
  let newActDurationMin = $state(28);
  let newActDistanceKm = $state(5.0);
  let newActCalories = $state(380);
  let newActAvgHr = $state(152);
  let newActMaxHr = $state(174);

  let selectedDate = $state<string | null>(null);
  let selectedTrackId = $state<string>('');
  let chartMetric = $state<'steps' | 'sleep_score' | 'body_battery' | 'hrv_rmssd'>('steps');

  function viewTrackOnMap(trackId: string) {
    selectedTrackId = trackId;
    biometricsState.selectedTrackId = trackId;
    const el = document.getElementById('leaflet-map-view');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  let history = $derived(biometricsState.history);
  let activities = $derived(biometricsState.activities);

  function formatDateTitle(dateStr?: string | null): string {
    if (!dateStr) return 'Today';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      }
    }
    return dateStr;
  }

  function formatWeekday(dateStr?: string | null): string {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString(undefined, { weekday: 'short' });
      }
    }
    return '';
  }

  // Deduplicated & strictly descending (latest first) historical days
  let timelineDays = $derived.by(() => {
    const dayMap: Record<string, GarminBiometrics> = {};
    for (const h of biometricsState.history) {
      if (h.date) {
        dayMap[h.date] = h;
      }
    }
    if (biometricsState.current && biometricsState.current.date) {
      const cur = biometricsState.current;
      const existing = dayMap[cur.date];
      if (!existing || (cur.steps ?? 0) >= (existing.steps ?? 0)) {
        dayMap[cur.date] = cur;
      }
    }
    const list: GarminBiometrics[] = Object.values(dayMap).sort((a, b) => b.date.localeCompare(a.date));
    return list;
  });

  let chartDays = $derived([...timelineDays].slice(0, 14).reverse());
  let chartMax = $derived.by(() => {
    if (chartMetric === 'sleep_score' || chartMetric === 'body_battery') return 100;
    const vals = chartDays.map((d) => Number(d[chartMetric] || 0));
    const maxVal = Math.max(...vals, chartMetric === 'steps' ? 10000 : 80);
    return maxVal > 0 ? maxVal : 100;
  });

  let activeBio = $derived.by(() => {
    let raw: GarminBiometrics | null = null;
    if (selectedDate) {
      raw = timelineDays.find(h => h.date === selectedDate) || biometricsState.current;
    } else {
      raw = timelineDays[0] || biometricsState.current;
    }
    if (!raw) return null;
    const cur = biometricsState.current;
    return {
      ...raw,
      resting_hr: raw.resting_hr > 0 ? raw.resting_hr : (cur?.resting_hr || 0),
      body_battery: raw.body_battery > 0 ? raw.body_battery : (cur?.body_battery || 0),
      hrv_rmssd: raw.hrv_rmssd > 0 ? raw.hrv_rmssd : (cur?.hrv_rmssd || 0),
      hrv_status: raw.hrv_status && raw.hrv_status !== 'No Data' ? raw.hrv_status : (cur?.hrv_status || 'Balanced'),
      sleep_score: raw.sleep_score > 0 ? raw.sleep_score : (cur?.sleep_score || 0),
      sleep_duration_sec: raw.sleep_duration_sec > 0 ? raw.sleep_duration_sec : (cur?.sleep_duration_sec || 0),
      sleep_deep_sec: raw.sleep_deep_sec > 0 ? raw.sleep_deep_sec : (cur?.sleep_deep_sec || 0),
      sleep_rem_sec: raw.sleep_rem_sec > 0 ? raw.sleep_rem_sec : (cur?.sleep_rem_sec || 0),
      sleep_light_sec: raw.sleep_light_sec > 0 ? raw.sleep_light_sec : (cur?.sleep_light_sec || 0),
      sleep_awake_sec: raw.sleep_awake_sec > 0 ? raw.sleep_awake_sec : (cur?.sleep_awake_sec || 0),
    };
  });
  let bio = $derived(activeBio);

  onMount(async () => {
    await loadLatestBiometrics();
    await loadBiometricsHistory(30);
    await loadActivities(10);
    await loadGpsTracks();
  });

  async function handleLogActivity() {
    isSyncingActivity = true;
    try {
      const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
      const activity: GarminActivity = {
        id: 0,
        activity_type: newActType,
        title: newActTitle,
        start_time: nowStr,
        duration_sec: Math.round(newActDurationMin * 60),
        distance_meters: newActDistanceKm * 1000,
        calories: Number(newActCalories),
        avg_hr: Number(newActAvgHr),
        max_hr: Number(newActMaxHr),
        aerobic_training_effect: 3.4,
        anaerobic_training_effect: 1.2
      };

      const result: any = await invoke('sync_garmin_activity', { activity });
      toast.success(result.status_message || 'Activity synced successfully!');
      showLogModal = false;
      await loadActivities(10);
      await loadGoblinProfile();
      await loadLatestBiometrics();
    } catch (e) {
      toast.error('Failed to sync activity: ' + e);
    } finally {
      isSyncingActivity = false;
    }
  }

  // Sleep breakdown percentages
  let totalSleepSec = $derived(bio?.sleep_duration_sec || 0);
  let deepPercent = $derived(totalSleepSec > 0 ? Math.round(((bio?.sleep_deep_sec || 0) / totalSleepSec) * 100) : 0);
  let remPercent = $derived(totalSleepSec > 0 ? Math.round(((bio?.sleep_rem_sec || 0) / totalSleepSec) * 100) : 0);
  let lightPercent = $derived(totalSleepSec > 0 ? Math.round(((bio?.sleep_light_sec || 0) / totalSleepSec) * 100) : 0);
  let awakePercent = $derived(totalSleepSec > 0 ? Math.round(((bio?.sleep_awake_sec || 0) / totalSleepSec) * 100) : 0);
</script>

<div class="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 w-full max-w-full overflow-x-hidden space-y-6 pb-12">
  <!-- Header -->
  <div class="flex flex-col md:flex-row md:items-end justify-between gap-3">
    <div>
      <p class="text-xs font-bold uppercase tracking-[0.16em] text-emerald-400/90">Watch Telemetry</p>
      <h1 class="font-display text-2xl md:text-3xl font-bold text-zinc-50 mt-0.5">
        Vitals & GPS Routes
      </h1>
      <p class="text-xs md:text-sm text-zinc-400 mt-1">
        Direct Garmin BLE & USB FIT synchronization, multi-day recovery curves, and private GPS route mapping.
      </p>
    </div>

    <div class="flex items-center gap-2">
      <span class="text-xs px-3 py-1.5 rounded-xl font-bold cavern-card text-zinc-300 flex items-center gap-1.5">
        <ShieldCheck class="w-4 h-4 text-emerald-400" />
        100% Local SQLite
      </span>
    </div>
  </div>

  <!-- Garmin BLE Device Pairing & Sync/Offload Control Hub -->
  <GarminDeviceCard />

  <!-- Historical Days Timeline & Multi-Day Visual Trend Chart -->
  <div class="cavern-card rounded-3xl p-5 md:p-6 space-y-5">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.07] pb-3.5">
      <div class="flex items-center gap-2.5">
        <History class="w-5 h-5 text-emerald-400" />
        <h3 class="font-display text-base md:text-lg font-bold text-zinc-50">Vitality Timeline & Trends</h3>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div class="inline-flex items-center p-1 rounded-xl bg-[#070a0e] border border-white/[0.08] text-[11px] font-bold">
          {#each [
            { id: 'steps', label: 'Steps' },
            { id: 'sleep_score', label: 'Sleep' },
            { id: 'body_battery', label: 'Battery' },
            { id: 'hrv_rmssd', label: 'HRV' },
          ] as m}
            <button
              type="button"
              onclick={() => (chartMetric = m.id as typeof chartMetric)}
              class="px-2.5 py-1 rounded-lg transition-all cursor-pointer {chartMetric === m.id
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'}"
            >
              {m.label}
            </button>
          {/each}
        </div>

        {#if selectedDate && selectedDate !== timelineDays[0]?.date}
          <button
            onclick={() => (selectedDate = null)}
            class="text-xs px-3 py-1.5 rounded-xl font-bold bg-emerald-500/18 hover:bg-emerald-500/28 text-emerald-200 border border-emerald-400/35 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Calendar class="w-3.5 h-3.5" />
            <span>Latest</span>
          </button>
        {/if}
      </div>
    </div>

    <!-- Interactive Visual Bar Chart -->
    {#if chartDays.length > 0}
      <div class="cavern-inset rounded-2xl p-4">
        <div class="flex items-end justify-between gap-2 h-36 pt-4">
          {#each chartDays as day (day.date)}
            {@const val = Number(day[chartMetric] || 0)}
            {@const pct = Math.max(8, Math.min(100, Math.round((val / chartMax) * 100)))}
            {@const isSelected = selectedDate === day.date || (selectedDate === null && day.date === timelineDays[0]?.date)}
            <button
              type="button"
              onclick={() => (selectedDate = day.date === timelineDays[0]?.date ? null : day.date)}
              class="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
              title="{formatDateTitle(day.date)}: {val.toLocaleString()}"
            >
              <span class="text-[10px] font-mono font-bold transition-colors {isSelected ? 'text-emerald-300' : 'text-zinc-500 group-hover:text-zinc-300'}">
                {chartMetric === 'steps' ? (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val) : val || '—'}
              </span>
              <div class="w-full max-w-[36px] flex-1 flex items-end">
                <div
                  class="w-full rounded-t-xl transition-all duration-500 {isSelected
                    ? chartMetric === 'sleep_score'
                      ? 'bg-gradient-to-t from-indigo-600 to-indigo-300 shadow-[0_0_16px_rgba(129,140,248,0.45)]'
                      : chartMetric === 'body_battery'
                        ? 'bg-gradient-to-t from-amber-600 to-amber-300 shadow-[0_0_16px_rgba(245,166,35,0.4)]'
                        : 'bg-gradient-to-t from-emerald-600 to-emerald-300 shadow-[0_0_16px_rgba(45,212,160,0.45)]'
                    : 'bg-white/[0.1] group-hover:bg-white/[0.2]'}"
                  style="height: {pct}%;"
                ></div>
              </div>
              <span class="text-[10px] font-mono {isSelected ? 'text-zinc-100 font-bold' : 'text-zinc-500'}">
                {formatWeekday(day.date) || formatDateTitle(day.date)}
              </span>
            </button>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Horizontal Day Scroller (Strictly Linear & Descending) -->
    {#if timelineDays && timelineDays.length > 0}
      <div class="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
        {#each timelineDays as day, i (day.date || i)}
          {@const isSelected = (selectedDate === day.date) || (selectedDate === null && i === 0)}
          {@const isLatest = (i === 0)}
          <button
            onclick={() => selectedDate = (i === 0 ? null : day.date)}
            class="px-3.5 py-2 rounded-2xl border text-xs font-bold shrink-0 transition-all flex flex-col items-start gap-0.5 cursor-pointer {isSelected ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-md shadow-emerald-500/10' : 'bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'}"
          >
            <div class="flex items-center gap-1.5">
              {#if isLatest}
                <span class="text-[10px] uppercase font-mono font-black text-emerald-400">Latest</span>
              {:else if formatWeekday(day.date)}
                <span class="text-[10px] uppercase font-mono text-zinc-500">{formatWeekday(day.date)}</span>
              {/if}
              <span class="text-[10px] uppercase font-mono tracking-wider {isSelected ? 'text-emerald-400 font-bold' : 'text-zinc-400'}">
                {formatDateTitle(day.date)}
              </span>
            </div>
            <span class="text-xs font-mono font-black text-zinc-200">{day.steps > 0 ? `${day.steps.toLocaleString()} steps` : '0 steps'}</span>
            <span class="text-[10px] text-zinc-500 font-mono">
              {#if day.resting_hr > 0}
                {day.resting_hr} bpm rhr
              {:else if day.sleep_score > 0}
                Sleep: {day.sleep_score}
              {:else if day.body_battery > 0}
                Battery: {day.body_battery}%
              {:else}
                Synced
              {/if}
            </span>
          </button>
        {/each}
      </div>
    {:else}
      <p class="text-xs text-zinc-500 italic">No historical partitions loaded yet. Sync your watch to build daily records.</p>
    {/if}

    <!-- Active Partition Indicator Banner -->
    <div class="bg-zinc-950/70 border border-zinc-800/90 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <Calendar class="w-4 h-4 text-emerald-400" />
        <span class="text-xs text-zinc-400 font-medium">Viewing Partition:</span>
        <span class="text-xs font-black font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-lg">
          {bio?.date ? `${formatDateTitle(bio.date)} (${bio.date})` : 'Today'}
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-zinc-400">
        <span>Steps: <strong class="text-zinc-200">{(bio?.steps || 0).toLocaleString()}</strong></span>
        <span>Resting HR: <strong class="text-rose-300">{bio?.resting_hr ? `${bio.resting_hr} bpm` : 'N/A'}</strong></span>
        <span>Sleep: <strong class="text-indigo-300">{bio?.sleep_score ? `${bio.sleep_score}/100` : 'N/A'}</strong></span>
        <span>HRV: <strong class="text-emerald-300">{bio?.hrv_rmssd ? `${bio.hrv_rmssd} ms (${bio.hrv_status})` : 'N/A'}</strong></span>
      </div>
    </div>
  </div>

  <!-- Primary Metric Gauges -->
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
    <BiometricGauge
      label="Sleep Score"
      value={bio?.sleep_score || 0}
      max={100}
      unit="/100"
      subtitle={bio && bio.sleep_score > 0 ? "Overnight Recovery" : "No Sync Data"}
      color="purple"
      icon="🌙"
    />

    <BiometricGauge
      label="Resting HR"
      value={bio?.resting_hr || 0}
      max={120}
      unit="bpm"
      subtitle={bio && bio.resting_hr > 0 ? "Daily Basal HR" : "No Sync Data"}
      color="rose"
      icon="💓"
    />

    <BiometricGauge
      label="HRV RMSSD"
      value={bio?.hrv_rmssd || 0}
      max={120}
      unit="ms"
      subtitle={bio && bio.hrv_rmssd > 0 ? (bio.hrv_status || 'Balanced') : 'No Sync Data'}
      color="emerald"
      icon="⚡"
    />

    <BiometricGauge
      label="Stress Score"
      value={bio?.stress_level || 0}
      max={100}
      subtitle={bio && bio.stress_level > 0 ? "Resting Autonomic Tone" : "No Sync Data"}
      color={bio && bio.stress_level > 50 ? 'rose' : 'cyan'}
      icon="🧘"
    />
  </div>

  <!-- Sleep Architecture Breakdown & Physical Load -->
  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
    <!-- Sleep Architecture Breakdown -->
    <div class="cavern-card rounded-3xl p-5 md:p-6 space-y-4">
      <div class="flex items-center justify-between border-b border-white/[0.07] pb-3">
        <a href="/sleep" class="flex items-center gap-2 group cursor-pointer">
          <Moon class="w-5 h-5 text-indigo-400 group-hover:scale-110 transition-transform" />
          <h3 class="font-display text-base font-bold text-zinc-50 group-hover:text-indigo-300 transition-colors">Sleep Activity Breakdown</h3>
          <ChevronRight class="w-4 h-4 text-indigo-400" />
        </a>
        <a href="/sleep" class="text-xs px-2.5 py-0.5 rounded-full font-bold bg-indigo-500/18 text-indigo-300 border border-indigo-400/30 hover:bg-indigo-500/25 transition-colors">
          Score: {bio?.sleep_score ? `${bio.sleep_score}/100` : 'No Data'}
        </a>
      </div>

      <div class="space-y-3">
        <div class="flex justify-between items-baseline">
          <span class="text-xs text-zinc-400 font-semibold">Total Duration</span>
          <span class="text-lg font-extrabold text-zinc-100 font-mono">
            {bio && bio.sleep_duration_sec > 0 ? `${Math.floor(bio.sleep_duration_sec / 3600)}h ${Math.round((bio.sleep_duration_sec % 3600) / 60)}m` : 'No Sync Data'}
          </span>
        </div>

        {#if totalSleepSec > 0}
        <div class="w-full h-3.5 bg-[#070a0e] rounded-full overflow-hidden flex border border-white/[0.07]">
          <div class="h-full bg-indigo-500" style="width: {deepPercent}%;" title="Deep: {deepPercent}%"></div>
          <div class="h-full bg-purple-500" style="width: {remPercent}%;" title="REM: {remPercent}%"></div>
          <div class="h-full bg-sky-500" style="width: {lightPercent}%;" title="Light: {lightPercent}%"></div>
          <div class="h-full bg-rose-500" style="width: {awakePercent}%;" title="Awake: {awakePercent}%"></div>
        </div>

        <div class="grid grid-cols-4 gap-2 pt-2 text-center text-xs font-mono">
          <div class="cavern-inset p-2 rounded-xl">
            <span class="text-[10px] text-indigo-400 block font-bold">DEEP</span>
            <span class="font-bold text-zinc-200">{deepPercent}%</span>
          </div>
          <div class="cavern-inset p-2 rounded-xl">
            <span class="text-[10px] text-purple-400 block font-bold">REM</span>
            <span class="font-bold text-zinc-200">{remPercent}%</span>
          </div>
          <div class="cavern-inset p-2 rounded-xl">
            <span class="text-[10px] text-sky-400 block font-bold">LIGHT</span>
            <span class="font-bold text-zinc-200">{lightPercent}%</span>
          </div>
          <div class="cavern-inset p-2 rounded-xl">
            <span class="text-[10px] text-rose-400 block font-bold">AWAKE</span>
            <span class="font-bold text-zinc-200">{awakePercent}%</span>
          </div>
        </div>
        {:else}
        <div class="p-3 cavern-inset rounded-xl text-center text-xs text-zinc-400">
          No sleep stage breakdown recorded for this day.
        </div>
        {/if}
      </div>
    </div>

    <!-- Daily Strain & Calorie Vigor (Fixed: uses actual biometric values!) -->
    <div class="cavern-card rounded-3xl p-5 md:p-6 space-y-4">
      <div class="flex items-center justify-between border-b border-white/[0.07] pb-3">
        <div class="flex items-center gap-2">
          <Flame class="w-5 h-5 text-amber-400" />
          <h3 class="font-display text-base font-bold text-zinc-50">Daily Movement & Load</h3>
        </div>
        <span class="text-xs px-2.5 py-0.5 rounded-full font-bold font-mono bg-amber-500/15 text-amber-300 border border-amber-400/25">
          {(bio?.steps ?? 0).toLocaleString()} / {(bio?.step_goal || 10000).toLocaleString()}
        </span>
      </div>

      <div class="space-y-2">
        <div class="flex justify-between text-xs text-zinc-400 font-semibold">
          <span>Step Goal Progress</span>
          <span class="font-mono text-emerald-300 font-bold">
            {Math.min(100, Math.round(((bio?.steps ?? 0) / (bio?.step_goal || 10000)) * 100))}%
          </span>
        </div>
        <div class="w-full bg-[#070a0e] h-3 rounded-full overflow-hidden border border-white/[0.07]">
          <div
            class="h-full bg-gradient-to-r from-amber-500 to-emerald-400 rounded-full transition-all duration-500"
            style="width: {Math.min(100, ((bio?.steps ?? 0) / (bio?.step_goal || 10000)) * 100)}%;"
          ></div>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 pt-2">
        <div class="cavern-inset p-3 rounded-xl">
          <span class="text-xs text-zinc-400 font-semibold block">Intensity Minutes</span>
          <span class="text-xl font-extrabold text-amber-300 font-mono">{bio?.intensity_minutes ?? 0} <span class="text-xs text-zinc-500">/ 150m</span></span>
          <span class="text-[10px] text-zinc-500 block">Weekly Target</span>
        </div>

        <div class="cavern-inset p-3 rounded-xl">
          <span class="text-xs text-zinc-400 font-semibold block">Total Burn</span>
          <span class="text-xl font-extrabold text-emerald-300 font-mono">{(bio?.total_calories ?? 0).toLocaleString()} <span class="text-xs text-zinc-500">kcal</span></span>
          <span class="text-[10px] text-zinc-500 block">{(bio?.active_calories ?? 0).toLocaleString()} Active</span>
        </div>
      </div>
    </div>
  </div>

  <!-- Interactive Leaflet GPS Activity Route Visualizer with Privacy Cloaking -->
  <LeafletMap tracks={biometricsState.gpsTracks} {selectedTrackId} />



  <!-- Synced Garmin Activity History -->
  <div class="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
    <div class="flex items-center justify-between border-b border-zinc-800/80 pb-3">
      <div class="flex items-center gap-2">
        <Dumbbell class="w-5 h-5 text-amber-400" />
        <h3 class="text-base font-bold text-zinc-100">Synced Garmin Activities</h3>
      </div>
      <button
        onclick={() => showLogModal = !showLogModal}
        class="text-xs px-3 py-1.5 rounded-xl font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 flex items-center gap-1 cursor-pointer transition-colors"
      >
        <PlusCircle class="w-3.5 h-3.5" />
        <span>Log Workout</span>
      </button>
    </div>

    <!-- Manual Activity Log Modal -->
    {#if showLogModal}
      <div class="bg-zinc-950 border border-amber-500/30 rounded-2xl p-4 space-y-3">
        <h4 class="text-xs font-bold text-amber-300 uppercase tracking-wider">Log & Ingest Garmin FIT Activity</h4>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label for="actTypeSelect" class="text-[10px] text-zinc-500 block">Activity Type</label>
            <select id="actTypeSelect" bind:value={newActType} class="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-200">
              <option>Run</option>
              <option>Trail Run</option>
              <option>Cycling</option>
              <option>Strength</option>
              <option>HIIT</option>
              <option>Walk</option>
            </select>
          </div>
          <div>
            <label for="actTitleInput" class="text-[10px] text-zinc-500 block">Title</label>
            <input id="actTitleInput" type="text" bind:value={newActTitle} class="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-200" />
          </div>
          <div>
            <label for="actDurationInput" class="text-[10px] text-zinc-500 block">Duration (min)</label>
            <input id="actDurationInput" type="number" bind:value={newActDurationMin} class="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-200 font-mono" />
          </div>
          <div>
            <label for="actCaloriesInput" class="text-[10px] text-zinc-500 block">Calories (kcal)</label>
            <input id="actCaloriesInput" type="number" bind:value={newActCalories} class="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-200 font-mono" />
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button onclick={() => showLogModal = false} class="px-3 py-1 text-xs text-zinc-400 hover:text-zinc-200">Cancel</button>
          <button onclick={handleLogActivity} class="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs">
            Ingest & Grant XP
          </button>
        </div>
      </div>
    {/if}

    {#if activities.length === 0}
      <div class="p-8 text-center bg-zinc-950/60 rounded-2xl border border-zinc-800 text-zinc-500 space-y-2">
        <Dumbbell class="w-8 h-8 mx-auto text-zinc-600 mb-1" />
        <p class="text-sm font-bold text-zinc-400">No Synced Garmin Activities Yet</p>
        <p class="text-xs text-zinc-500 max-w-sm mx-auto">Pair your Garmin watch over Bluetooth Low Energy and tap "Sync & Offload Watch" above to ingest your recorded workouts and earn Goblin XP!</p>
      </div>
    {:else}
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {#each activities as act (act.id)}
          {@const hasGpsTrack = act.has_gps || biometricsState.gpsTracks.some(t => t.id === act.id.toString())}
          <div
            class="bg-zinc-950/80 border rounded-2xl p-4 space-y-2 transition-all {selectedTrackId === act.id.toString() ? 'border-emerald-500/80 shadow-[0_0_15px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/50' : 'border-zinc-800/80 hover:border-zinc-700'}"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {act.activity_type}
              </span>
              <div class="flex items-center gap-1.5">
                {#if hasGpsTrack}
                  <button
                    onclick={() => viewTrackOnMap(act.id.toString())}
                    class="text-[10px] px-2 py-0.5 rounded-lg font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 flex items-center gap-1 cursor-pointer transition-colors"
                    title="View route on Leaflet Map"
                  >
                    <Map class="w-3 h-3 text-emerald-400" />
                    <span>GPS Route</span>
                  </button>
                {/if}
                <span class="text-xs text-zinc-500 font-mono">{act.start_time.split(' ')[0]}</span>
              </div>
            </div>

            <h4 class="text-sm font-bold text-zinc-200">{act.title}</h4>

            <div class="grid grid-cols-3 gap-1 pt-1 border-t border-zinc-900 text-center font-mono">
              <div>
                <span class="text-[10px] text-zinc-500 block">TIME</span>
                <span class="text-xs font-bold text-zinc-300">{Math.round(act.duration_sec / 60)}m</span>
              </div>
              <div>
                <span class="text-[10px] text-zinc-500 block">KCAL</span>
                <span class="text-xs font-bold text-amber-400">{act.calories}</span>
              </div>
              <div>
                <span class="text-[10px] text-zinc-500 block">AVG HR</span>
                <span class="text-xs font-bold text-rose-400">{act.avg_hr} bpm</span>
              </div>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <!-- Multi-Day Biometrics Trends Ledger -->
  {#if timelineDays && timelineDays.length > 0}
    <div class="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
      <div class="flex items-center justify-between border-b border-zinc-800/80 pb-3">
        <div class="flex items-center gap-2">
          <TrendingUp class="w-5 h-5 text-emerald-400" />
          <h3 class="text-base font-bold text-zinc-100">Multi-Day Biometrics Trends</h3>
        </div>
        <span class="text-xs px-2.5 py-0.5 rounded-full font-bold bg-zinc-800 text-zinc-300">
          {timelineDays.length} Daily Partitions Synced
        </span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs font-mono">
          <thead>
            <tr class="border-b border-zinc-800 text-zinc-500 text-[11px] uppercase tracking-wider">
              <th class="pb-2.5 font-semibold">Date</th>
              <th class="pb-2.5 font-semibold">Steps</th>
              <th class="pb-2.5 font-semibold">Resting HR</th>
              <th class="pb-2.5 font-semibold">Sleep Score</th>
              <th class="pb-2.5 font-semibold">Sleep Duration</th>
              <th class="pb-2.5 font-semibold">HRV RMSSD</th>
              <th class="pb-2.5 font-semibold">Calories</th>
              <th class="pb-2.5 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-800/50">
            {#each timelineDays as item, i (item.date || i)}
              {@const isSelected = (selectedDate === item.date) || (selectedDate === null && i === 0)}
              <tr class="hover:bg-zinc-800/30 transition-colors {isSelected ? 'bg-emerald-500/10' : ''}">
                <td class="py-3 font-bold text-zinc-200 flex items-center gap-1.5">
                  {#if i === 0}
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  {/if}
                  <span>{formatDateTitle(item.date)}</span>
                  <span class="text-[10px] text-zinc-500 font-normal">({item.date})</span>
                </td>
                <td class="py-3">
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-emerald-400">{item.steps.toLocaleString()}</span>
                    <div class="w-16 bg-zinc-950 h-1.5 rounded-full overflow-hidden hidden sm:block">
                      <div class="h-full bg-emerald-400" style="width: {Math.min(100, (item.steps / 10000) * 100)}%;"></div>
                    </div>
                  </div>
                </td>
                <td class="py-3 text-rose-300 font-bold">{item.resting_hr > 0 ? `${item.resting_hr} bpm` : '—'}</td>
                <td class="py-3">
                  {#if item.sleep_score > 0}
                    <span class="px-2 py-0.5 rounded-md font-bold {item.sleep_score >= 80 ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'bg-zinc-800 text-zinc-300'}">
                      {item.sleep_score}/100
                    </span>
                  {:else}
                    <span class="text-zinc-600">—</span>
                  {/if}
                </td>
                <td class="py-3 text-zinc-300">
                  {item.sleep_duration_sec > 0 ? `${Math.floor(item.sleep_duration_sec / 3600)}h ${Math.round((item.sleep_duration_sec % 3600) / 60)}m` : '—'}
                </td>
                <td class="py-3">
                  {#if item.hrv_rmssd > 0}
                    <span class="text-emerald-300 font-bold">{item.hrv_rmssd} ms</span>
                    <span class="text-[10px] text-zinc-500 block">{item.hrv_status}</span>
                  {:else}
                    <span class="text-zinc-600">—</span>
                  {/if}
                </td>
                <td class="py-3 text-amber-400 font-bold">{item.total_calories > 0 ? `${item.total_calories} kcal` : '—'}</td>
                <td class="py-3 text-right">
                  <button
                    onclick={() => selectedDate = (i === 0 ? null : item.date)}
                    class="text-[11px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer {isSelected ? 'bg-emerald-500 text-zinc-950 font-black border-emerald-400' : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border-zinc-700'}"
                  >
                    {isSelected ? 'Viewing' : 'Inspect'}
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  {/if}

  <!-- MedGemma Health Reasoning Assessment -->
  <MedGemmaCard />
</div>
