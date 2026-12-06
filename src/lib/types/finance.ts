export interface ReceiptItem {
  name: string;
  price: number;
  quantity?: number;
}

export interface ReceiptAnalysisResponse {
  detectedType: string;
  merchant: string;
  date: string;
  category: string;
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  tip: number;
  totalAmount: number;
  confidenceScore: number;
  financialAssessment: string;
  stressImpactLevel: number;
  goblinComment: string;
  goblinXpAwarded: number;
  goblinGoldAwarded: number;
}

export interface FinancialExpense {
  id: number;
  date: string;
  timestamp: string;
  merchant: string;
  category: string;
  amount: number;
  tax: number;
  tip: number;
  notes?: string;
  receiptImagePath?: string;
  items: ReceiptItem[];
  isRecurring: boolean;
  stressImpact: number;
  sourceType: string;
  confidenceScore?: number;
}

export interface FinancialExpenseInput {
  id?: number;
  date: string;
  merchant: string;
  category: string;
  amount: number;
  tax?: number;
  tip?: number;
  notes?: string;
  receiptImagePath?: string;
  items?: ReceiptItem[];
  isRecurring?: boolean;
  stressImpact?: number;
  sourceType?: string;
  confidenceScore?: number;
}

export interface FinancialBudget {
  category: string;
  monthlyLimit: number;
  updatedAt: string;
}

export interface CategorySpending {
  category: string;
  spent: number;
  budgetLimit: number;
  percentage: number;
  transactionCount: number;
}

export interface FinancialSummary {
  month: string;
  totalSpent: number;
  totalBudget: number;
  remainingBudget: number;
  fixedBudget: number;
  fixedSpent: number;
  flexibleBudget: number;
  flexibleSpent: number;
  dailyBudgetRemaining: number;
  dailyFlexibleAllowance: number;
  daysRemainingInMonth: number;
  totalDaysInMonth: number;
  currentDayOfMonth: number;
  categories: CategorySpending[];
  recentExpenses: FinancialExpense[];
  currentGarminStress: number;
  currentGarminHr: number;
  highStressExpensesCount: number;
  goblinTreasuryMood: string;
  goblinFinancialTip: string;
}

export interface FinancialStressRecord {
  id: number;
  date: string;
  timestamp: string;
  stressScore: number;
  categoryTrigger: string;
  situation: string;
  automaticThought: string;
  reframedPerspective: string;
  garminStress: number;
  garminHr: number;
  goblinAdvice?: string;
}

export interface FinancialStressRecordInput {
  date: string;
  stressScore: number;
  categoryTrigger: string;
  situation: string;
  automaticThought: string;
  reframedPerspective: string;
  garminStress?: number;
  garminHr?: number;
  goblinAdvice?: string;
}

export interface FinancialReframeResult {
  reframedThought: string;
  actionableBudgetSteps: string[];
  goblinAdvice: string;
  somaticCalmingTip: string;
}

export interface CategoryMeta {
  id: string;
  label: string;
  iconName: string;
  color: string;
  bgColor: string;
  borderColor: string;
  description: string;
}

export const FINANCIAL_CATEGORIES: CategoryMeta[] = [
  {
    id: 'rent',
    label: 'Rent & Housing',
    iconName: 'Home',
    color: 'text-indigo-400',
    bgColor: 'bg-indigo-500/10',
    borderColor: 'border-indigo-500/30',
    description: 'Apartment lease, mortgage, landlord fees & housing maintenance',
  },
  {
    id: 'utilities',
    label: 'Utilities & Bills',
    iconName: 'Zap',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/30',
    description: 'Electric, water, gas, high-speed internet & trash/sewer',
  },
  {
    id: 'eating_out',
    label: 'Eating Out & Dining',
    iconName: 'Utensils',
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/30',
    description: 'Restaurants, cafes, takeout, fast food & morning coffee',
  },
  {
    id: 'groceries',
    label: 'Groceries & Market',
    iconName: 'ShoppingBag',
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/30',
    description: 'Supermarket food supply, fresh produce, bulk staples',
  },
  {
    id: 'transport',
    label: 'Transit & Fuel',
    iconName: 'Car',
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/30',
    description: 'Gas station fuel, subway/bus transit, rideshare & parking',
  },
  {
    id: 'entertainment',
    label: 'Entertainment',
    iconName: 'Sparkles',
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/30',
    description: 'Subscriptions, games, movies, concerts & dungeon hobbies',
  },
  {
    id: 'healthcare',
    label: 'Health & Wellness',
    iconName: 'HeartPulse',
    color: 'text-rose-400',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/30',
    description: 'Pharmacy, medicine, dental, therapy, vitamins & recovery',
  },
  {
    id: 'other',
    label: 'Miscellaneous',
    iconName: 'Tag',
    color: 'text-zinc-400',
    bgColor: 'bg-zinc-500/10',
    borderColor: 'border-zinc-500/30',
    description: 'Shopping, supplies, unexpected costs & other items',
  },
];
