import { invoke } from '@tauri-apps/api/core';
import type {
  FinancialExpense,
  FinancialExpenseInput,
  FinancialBudget,
  FinancialSummary,
  ReceiptAnalysisResponse,
  FinancialStressRecord,
  FinancialStressRecordInput,
  FinancialReframeResult,
} from '$lib/types/finance';
import { loadGoblinProfile, setGoblinSpeech } from '$lib/state/goblin.svelte';
import toast from 'svelte-french-toast';

function getCurrentMonthString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export const financialState = $state<{
  summary: FinancialSummary | null;
  expenses: FinancialExpense[];
  budgets: FinancialBudget[];
  stressRecords: FinancialStressRecord[];
  selectedMonth: string;
  selectedCategory: string;
  searchQuery: string;
  isLoading: boolean;
  isAnalyzingReceipt: boolean;
  isReframing: boolean;
}>({
  summary: null,
  expenses: [],
  budgets: [],
  stressRecords: [],
  selectedMonth: getCurrentMonthString(),
  selectedCategory: 'all',
  searchQuery: '',
  isLoading: false,
  isAnalyzingReceipt: false,
  isReframing: false,
});

export async function loadFinancialData(month?: string, category?: string): Promise<void> {
  financialState.isLoading = true;
  const targetMonth = month || financialState.selectedMonth;
  const targetCategory = category || financialState.selectedCategory;

  try {
    const [summary, expenses, budgets, stressRecords] = await Promise.all([
      invoke<FinancialSummary>('get_financial_summary', { month: targetMonth }),
      invoke<FinancialExpense[]>('get_financial_expenses', {
        month: targetMonth,
        category: targetCategory === 'all' ? null : targetCategory,
        limit: 200,
      }),
      invoke<FinancialBudget[]>('get_financial_budgets'),
      invoke<FinancialStressRecord[]>('get_financial_stress_records', { limit: 20 }),
    ]);

    financialState.summary = summary;
    financialState.expenses = expenses;
    financialState.budgets = budgets;
    financialState.stressRecords = stressRecords;
    financialState.selectedMonth = targetMonth;
    financialState.selectedCategory = targetCategory;
  } catch (err: any) {
    console.error('Failed to load financial data:', err);
    toast.error('Failed to load financial records: ' + (err?.message || err));
  } finally {
    financialState.isLoading = false;
  }
}

export async function saveExpense(input: FinancialExpenseInput): Promise<FinancialExpense | null> {
  try {
    const saved = await invoke<FinancialExpense>('save_financial_expense', { input });
    toast.success(`✓ Logged $${saved.amount.toFixed(2)} to ${saved.category}`);
    await Promise.all([
      loadFinancialData(financialState.selectedMonth, financialState.selectedCategory),
      loadGoblinProfile(),
    ]);
    return saved;
  } catch (err: any) {
    console.error('Failed to save expense:', err);
    toast.error('Failed to save expense: ' + (err?.message || err));
    return null;
  }
}

export async function deleteExpense(id: number): Promise<boolean> {
  try {
    const success = await invoke<boolean>('delete_financial_expense', { id });
    if (success) {
      toast.success('Expense deleted from ledger');
      await loadFinancialData(financialState.selectedMonth, financialState.selectedCategory);
      return true;
    }
    return false;
  } catch (err: any) {
    console.error('Failed to delete expense:', err);
    toast.error('Failed to delete expense: ' + (err?.message || err));
    return false;
  }
}

export async function updateBudget(category: string, monthlyLimit: number): Promise<boolean> {
  try {
    await invoke<FinancialBudget>('set_financial_budget', {
      category,
      monthlyLimit,
    });
    toast.success(`Budget for ${category} updated to $${monthlyLimit}`);
    await loadFinancialData(financialState.selectedMonth, financialState.selectedCategory);
    return true;
  } catch (err: any) {
    console.error('Failed to update budget:', err);
    toast.error('Failed to update budget: ' + (err?.message || err));
    return false;
  }
}

export async function analyzeReceiptOcr(
  imageUri: string | null,
  userNotes: string | null,
  audioBase64: string | null
): Promise<ReceiptAnalysisResponse | null> {
  financialState.isAnalyzingReceipt = true;
  try {
    const result = await invoke<ReceiptAnalysisResponse>('analyze_receipt_ocr', {
      imageUri,
      userNotes,
      audioBase64,
    });

    if (result.goblinComment) {
      setGoblinSpeech(result.goblinComment, 7000);
    }
    await loadGoblinProfile();
    return result;
  } catch (err: any) {
    console.error('Receipt OCR analysis failed:', err);
    toast.error('Receipt analysis failed: ' + (err?.message || err));
    return null;
  } finally {
    financialState.isAnalyzingReceipt = false;
  }
}

export async function requestFinancialReframe(
  situation: string,
  automaticThought: string,
  category: string
): Promise<FinancialReframeResult | null> {
  financialState.isReframing = true;
  try {
    const result = await invoke<FinancialReframeResult>('reframe_financial_stress', {
      situation,
      automaticThought,
      category,
    });
    return result;
  } catch (err: any) {
    console.error('Financial reframe failed:', err);
    toast.error('Financial reframe failed: ' + (err?.message || err));
    return null;
  } finally {
    financialState.isReframing = false;
  }
}

export async function saveStressRecord(
  input: FinancialStressRecordInput
): Promise<FinancialStressRecord | null> {
  try {
    const saved = await invoke<FinancialStressRecord>('save_financial_stress_record', { input });
    toast.success('Financial stress check-in saved');
    await Promise.all([
      loadFinancialData(financialState.selectedMonth, financialState.selectedCategory),
      loadGoblinProfile(),
    ]);
    return saved;
  } catch (err: any) {
    console.error('Failed to save financial stress record:', err);
    toast.error('Failed to save stress check-in: ' + (err?.message || err));
    return null;
  }
}
