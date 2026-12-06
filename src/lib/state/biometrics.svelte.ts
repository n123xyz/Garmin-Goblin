import { invoke } from '@tauri-apps/api/core';
import type { GarminActivity, GarminBiometrics, GpsRouteTrack, HealthInsight } from '$lib/types/garmin';
import { loadGoblinProfile, loadQuests, setGoblinSpeech, spawnGoblinParticle, triggerGoblinAnimation } from './goblin.svelte';
import toast from 'svelte-french-toast';

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__);
}

function buildBrowserPreviewHistory(): GarminBiometrics[] {
  const days: GarminBiometrics[] = [];
  const today = new Date();
  const sample = [
    { steps: 7420, bb: 81, stress: 26, rhr: 54, hrv: 64, sleep: 84, dur: 27900, deep: 5400, rem: 6300, light: 15000, awake: 1200, im: 32, actCal: 460, totCal: 2240 },
    { steps: 10840, bb: 76, stress: 31, rhr: 55, hrv: 61, sleep: 88, dur: 29400, deep: 6100, rem: 6800, light: 15500, awake: 1000, im: 48, actCal: 640, totCal: 2480 },
    { steps: 6210, bb: 68, stress: 39, rhr: 57, hrv: 55, sleep: 73, dur: 24600, deep: 4200, rem: 5100, light: 13800, awake: 1500, im: 18, actCal: 320, totCal: 2050 },
    { steps: 12350, bb: 86, stress: 22, rhr: 52, hrv: 69, sleep: 91, dur: 30200, deep: 6400, rem: 7200, light: 15600, awake: 1000, im: 62, actCal: 780, totCal: 2690 },
    { steps: 8910, bb: 74, stress: 29, rhr: 54, hrv: 63, sleep: 80, dur: 27000, deep: 5100, rem: 5900, light: 14800, awake: 1200, im: 35, actCal: 510, totCal: 2310 },
    { steps: 5430, bb: 62, stress: 44, rhr: 58, hrv: 51, sleep: 69, dur: 23400, deep: 3900, rem: 4800, light: 13200, awake: 1500, im: 15, actCal: 290, totCal: 1980 },
    { steps: 9640, bb: 79, stress: 27, rhr: 53, hrv: 66, sleep: 85, dur: 28500, deep: 5700, rem: 6500, light: 15200, awake: 1100, im: 41, actCal: 560, totCal: 2390 },
  ];

  for (let i = 0; i < sample.length; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const s = sample[i];
    days.push({
      id: i + 1,
      timestamp: `${dateStr} 08:30:00`,
      date: dateStr,
      body_battery: s.bb,
      body_battery_drain: 32,
      body_battery_charge: 58,
      stress_level: s.stress,
      resting_hr: s.rhr,
      current_hr: s.rhr + 12,
      hrv_status: s.hrv >= 58 ? 'Balanced' : 'Unbalanced',
      hrv_rmssd: s.hrv,
      sleep_score: s.sleep,
      sleep_duration_sec: s.dur,
      sleep_deep_sec: s.deep,
      sleep_rem_sec: s.rem,
      sleep_light_sec: s.light,
      sleep_awake_sec: s.awake,
      steps: s.steps,
      step_goal: 10000,
      active_calories: s.actCal,
      total_calories: s.totCal,
      intensity_minutes: s.im,
      vo2_max: 51.0,
      spo2: 98,
      respiration_rate: 14,
    });
  }
  return days;
}

function buildBrowserPreviewActivities(): GarminActivity[] {
  const today = new Date();
  const fmt = (daysAgo: number, time: string) => {
    const d = new Date(today);
    d.setDate(today.getDate() - daysAgo);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${time}`;
  };
  return [
    {
      id: 1,
      activity_type: 'Trail Run',
      title: 'Pine Ridge Tempo Loop',
      start_time: fmt(0, '07:15:00'),
      duration_sec: 1920,
      distance_meters: 5820,
      calories: 412,
      avg_hr: 154,
      max_hr: 176,
      aerobic_training_effect: 3.6,
      anaerobic_training_effect: 1.4,
    },
    {
      id: 2,
      activity_type: 'Strength',
      title: 'Kettlebell & Mobility Circuit',
      start_time: fmt(1, '18:10:00'),
      duration_sec: 2400,
      distance_meters: 0,
      calories: 325,
      avg_hr: 128,
      max_hr: 158,
      aerobic_training_effect: 2.4,
      anaerobic_training_effect: 2.1,
    },
  ];
}

export const biometricsState = $state<{
  current: GarminBiometrics | null;
  history: GarminBiometrics[];
  activities: GarminActivity[];
  gpsTracks: GpsRouteTrack[];
  selectedTrackId: string;
  insights: HealthInsight[];
  isAnalyzing: boolean;
}>({
  current: null,
  history: [],
  activities: [],
  gpsTracks: [],
  selectedTrackId: '',
  insights: [],
  isAnalyzing: false,
});

export async function loadLatestBiometrics() {
  try {
    if (isTauriRuntime()) {
      const bio = await invoke<GarminBiometrics>('get_latest_biometrics');
      biometricsState.current = bio;
    } else if (!biometricsState.current) {
      const hist = buildBrowserPreviewHistory();
      biometricsState.current = hist[0];
    }
  } catch (e) {
    console.error('Failed to load latest biometrics:', e);
  }
}

export async function loadBiometricsHistory(limit = 30) {
  try {
    if (isTauriRuntime()) {
      const history = await invoke<GarminBiometrics[]>('get_biometrics_history', { limit });
      biometricsState.history = history || [];
    } else if (biometricsState.history.length === 0) {
      biometricsState.history = buildBrowserPreviewHistory();
    }
  } catch (e) {
    console.error('Failed to load biometrics history:', e);
  }
}

export async function loadActivities(limit = 20) {
  try {
    if (isTauriRuntime()) {
      const acts = await invoke<GarminActivity[]>('get_activities', { limit });
      biometricsState.activities = acts || [];
      await loadGpsTracks();
    } else if (biometricsState.activities.length === 0) {
      biometricsState.activities = buildBrowserPreviewActivities();
    }
  } catch (e) {
    console.error('Failed to load activities:', e);
  }
}

export async function loadGpsTracks() {
  try {
    if (!isTauriRuntime()) return;
    const tracks = await invoke<GpsRouteTrack[]>('get_activity_gps_tracks');
    biometricsState.gpsTracks = tracks || [];
    if (tracks && tracks.length > 0 && !biometricsState.selectedTrackId) {
      biometricsState.selectedTrackId = tracks[0].id;
    }
  } catch (e) {
    console.error('Failed to load GPS tracks:', e);
  }
}

export async function loadHealthInsights(limit = 10) {
  try {
    if (isTauriRuntime()) {
      const list = await invoke<HealthInsight[]>('get_latest_health_insights', { limit });
      biometricsState.insights = list || [];
    } else if (biometricsState.insights.length === 0) {
      biometricsState.insights = [
        {
          id: 1,
          created_at: new Date().toISOString(),
          category: 'Daily Readiness',
          readiness_score: 84,
          readiness_state: 'PRIMED FOR QUESTS',
          clinical_summary:
            'Overnight HRV (64 ms RMSSD) sits solidly in your balanced baseline with 7h 45m of consolidated sleep and a low 54 bpm resting heart rate. Autonomic tone indicates strong capacity for moderate-to-high aerobic load today.',
          goblin_reaction:
            'HEHE! That HRV is gleaming like polished cavern gold! Lace up and crush a tempo run before the afternoon slump catches us!',
          actionable_tips:
            '• Prime window for 30–45 min Zone 2–3 aerobic work\n• Hydrate 500 ml within 60 min of waking\n• Wind down screens 45 min before sleep to protect REM cycles',
        },
      ];
    }
  } catch (e) {
    console.error('Failed to load health insights:', e);
  }
}

export async function logQuickVitalityCheckin(input: {
  body_battery: number;
  steps: number;
  sleep_score: number;
  stress_level: number;
  resting_hr: number;
}) {
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const cur = biometricsState.current;
  const payload: GarminBiometrics = {
    id: cur?.id || 0,
    timestamp: now.toISOString(),
    date: dateStr,
    body_battery: Math.max(0, Math.min(100, Math.round(input.body_battery))),
    body_battery_drain: cur?.body_battery_drain || 20,
    body_battery_charge: cur?.body_battery_charge || 50,
    stress_level: Math.max(0, Math.min(100, Math.round(input.stress_level))),
    resting_hr: Math.max(35, Math.min(130, Math.round(input.resting_hr))),
    current_hr: Math.max(40, Math.round(input.resting_hr) + 12),
    hrv_status: input.stress_level <= 35 ? 'Balanced' : 'Strained',
    hrv_rmssd: cur?.hrv_rmssd && cur.hrv_rmssd > 0 ? cur.hrv_rmssd : Math.max(25, 78 - Math.round(input.stress_level * 0.5)),
    sleep_score: Math.max(0, Math.min(100, Math.round(input.sleep_score))),
    sleep_duration_sec: cur?.sleep_duration_sec && cur.sleep_duration_sec > 0 ? cur.sleep_duration_sec : Math.round((input.sleep_score / 100) * 8.2 * 3600),
    sleep_deep_sec: cur?.sleep_deep_sec || 5100,
    sleep_rem_sec: cur?.sleep_rem_sec || 6000,
    sleep_light_sec: cur?.sleep_light_sec || 14400,
    sleep_awake_sec: cur?.sleep_awake_sec || 900,
    steps: Math.max(0, Math.round(input.steps)),
    step_goal: cur?.step_goal || 10000,
    active_calories: Math.round(input.steps * 0.045),
    total_calories: 1750 + Math.round(input.steps * 0.045),
    intensity_minutes: cur?.intensity_minutes || Math.round(input.steps / 280),
    vo2_max: cur?.vo2_max || 48.0,
    spo2: cur?.spo2 || 98,
    respiration_rate: cur?.respiration_rate || 14,
  };

  try {
    if (isTauriRuntime()) {
      const updated = await invoke<GarminBiometrics>('update_biometrics', { biometrics: payload });
      biometricsState.current = updated;
      await Promise.all([loadBiometricsHistory(30), loadGoblinProfile(), loadQuests()]);
    } else {
      biometricsState.current = payload;
      biometricsState.history = [payload, ...biometricsState.history.filter((h) => h.date !== payload.date)];
    }
    triggerGoblinAnimation('hop');
    spawnGoblinParticle('Vitals Synced!', 'jade');
    setGoblinSpeech(`Vitals locked in! ${payload.steps.toLocaleString()} steps & ${payload.body_battery}% Body Battery!`);
    toast.success('Daily vitals updated!');
  } catch (e) {
    toast.error('Failed to update vitals: ' + e);
  }
}

export async function generateMedGemmaInsight() {
  biometricsState.isAnalyzing = true;
  try {
    toast('MedGemma analyzing Garmin biometrics...');
    if (isTauriRuntime()) {
      const insight = await invoke<HealthInsight>('generate_medgemma_health_insight');
      biometricsState.insights = [insight, ...biometricsState.insights];
      setGoblinSpeech(insight.goblin_reaction);
      toast.success('MedGemma Clinical Briefing Ready!');
    } else {
      await new Promise((r) => setTimeout(r, 600));
      const bio = biometricsState.current;
      const score = bio ? Math.min(99, Math.max(45, Math.round((bio.body_battery + bio.sleep_score + (100 - bio.stress_level)) / 3))) : 80;
      const insight: HealthInsight = {
        id: Date.now(),
        created_at: new Date().toISOString(),
        category: 'Daily Readiness',
        readiness_score: score,
        readiness_state: score >= 80 ? 'PEAK READINESS' : score >= 65 ? 'STEADY CRUISE' : 'RECOVERY FOCUS',
        clinical_summary: `Current Body Battery (${bio?.body_battery ?? 80}%), Sleep Score (${bio?.sleep_score ?? 82}/100), and Stress Index (${bio?.stress_level ?? 26}) reflect ${score >= 75 ? 'strong parasympathetic recovery and readiness for aerobic effort.' : 'elevated autonomic demand favoring lighter mobility and hydration.'}`,
        goblin_reaction: score >= 75 ? 'GRAH! Your vitals are humming! Time to claim a quest and raid the trail!' : 'Easy there, warrior—sip some water, take 5 slow breaths, and recharge the cavern!',
        actionable_tips: '• Keep hydration steady (+500 ml before noon)\n• Aim for 10 min daylight walk to anchor circadian rhythm\n• Prioritize a consistent bedtime window tonight',
      };
      biometricsState.insights = [insight, ...biometricsState.insights];
      setGoblinSpeech(insight.goblin_reaction);
      toast.success('Readiness briefing refreshed!');
    }
  } catch (e) {
    toast.error('MedGemma analysis failed: ' + e);
  } finally {
    biometricsState.isAnalyzing = false;
  }
}
