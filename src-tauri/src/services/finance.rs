use chrono::{Datelike, Local, NaiveDate};
use rusqlite::{params, Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReceiptItem {
    pub name: String,
    pub price: f64,
    pub quantity: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReceiptAnalysisResponse {
    pub detected_type: String,
    pub merchant: String,
    pub date: String,
    pub category: String,
    pub items: Vec<ReceiptItem>,
    pub subtotal: f64,
    pub tax: f64,
    pub tip: f64,
    pub total_amount: f64,
    pub confidence_score: f64,
    pub financial_assessment: String,
    pub stress_impact_level: i32,
    pub goblin_comment: String,
    pub goblin_xp_awarded: i32,
    pub goblin_gold_awarded: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FinancialExpense {
    pub id: i64,
    pub date: String,
    pub timestamp: String,
    pub merchant: String,
    pub category: String,
    pub amount: f64,
    pub tax: f64,
    pub tip: f64,
    pub notes: Option<String>,
    pub receipt_image_path: Option<String>,
    pub items: Vec<ReceiptItem>,
    pub is_recurring: bool,
    pub stress_impact: i32,
    pub source_type: String,
    pub confidence_score: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FinancialExpenseInput {
    pub id: Option<i64>,
    pub date: String,
    pub merchant: String,
    pub category: String,
    pub amount: f64,
    pub tax: Option<f64>,
    pub tip: Option<f64>,
    pub notes: Option<String>,
    pub receipt_image_path: Option<String>,
    pub items: Option<Vec<ReceiptItem>>,
    pub is_recurring: Option<bool>,
    pub stress_impact: Option<i32>,
    pub source_type: Option<String>,
    pub confidence_score: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FinancialBudget {
    pub category: String,
    pub monthly_limit: f64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CategorySpending {
    pub category: String,
    pub spent: f64,
    pub budget_limit: f64,
    pub percentage: f64,
    pub transaction_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FinancialSummary {
    pub month: String,
    pub total_spent: f64,
    pub total_budget: f64,
    pub remaining_budget: f64,
    pub fixed_budget: f64,
    pub fixed_spent: f64,
    pub flexible_budget: f64,
    pub flexible_spent: f64,
    pub daily_budget_remaining: f64,
    pub daily_flexible_allowance: f64,
    pub days_remaining_in_month: i32,
    pub total_days_in_month: i32,
    pub current_day_of_month: i32,
    pub categories: Vec<CategorySpending>,
    pub recent_expenses: Vec<FinancialExpense>,
    pub current_garmin_stress: i32,
    pub current_garmin_hr: i32,
    pub high_stress_expenses_count: usize,
    pub goblin_treasury_mood: String,
    pub goblin_financial_tip: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FinancialStressRecord {
    pub id: i64,
    pub date: String,
    pub timestamp: String,
    pub stress_score: i32,
    pub category_trigger: String,
    pub situation: String,
    pub automatic_thought: String,
    pub reframed_perspective: String,
    pub garmin_stress: i32,
    pub garmin_hr: i32,
    pub goblin_advice: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FinancialStressRecordInput {
    pub date: String,
    pub stress_score: i32,
    pub category_trigger: String,
    pub situation: String,
    pub automatic_thought: String,
    pub reframed_perspective: String,
    pub garmin_stress: Option<i32>,
    pub garmin_hr: Option<i32>,
    pub goblin_advice: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FinancialReframeResult {
    pub reframed_thought: String,
    pub actionable_budget_steps: Vec<String>,
    pub goblin_advice: String,
    pub somatic_calming_tip: String,
}

pub struct FinanceService;

impl FinanceService {
    pub fn get_expenses(
        conn: &Connection,
        month: Option<String>,
        category: Option<String>,
        limit: Option<usize>,
    ) -> SqlResult<Vec<FinancialExpense>> {
        let max_rows = limit.unwrap_or(100);
        let mut query = "SELECT id, date, timestamp, merchant, category, amount, tax, tip, notes, receipt_image_path, items_json, is_recurring, stress_impact, source_type, confidence_score FROM financial_expenses WHERE 1=1".to_string();
        let mut params_vec: Vec<Box<dyn rusqlite::ToSql>> = Vec::new();

        if let Some(m) = month {
            query.push_str(" AND date LIKE ?");
            params_vec.push(Box::new(format!("{}%", m)));
        }

        if let Some(c) = category {
            if !c.is_empty() && c != "all" {
                query.push_str(" AND category = ?");
                params_vec.push(Box::new(c));
            }
        }

        query.push_str(" ORDER BY date DESC, timestamp DESC, id DESC LIMIT ?");
        params_vec.push(Box::new(max_rows as i64));

        let mut stmt = conn.prepare(&query)?;
        let param_refs: Vec<&dyn rusqlite::ToSql> = params_vec.iter().map(|p| p.as_ref()).collect();

        let rows = stmt.query_map(&param_refs[..], |row| {
            let items_json: String = row.get(10)?;
            let items: Vec<ReceiptItem> = serde_json::from_str(&items_json).unwrap_or_default();
            let is_recurring_int: i32 = row.get(11)?;

            Ok(FinancialExpense {
                id: row.get(0)?,
                date: row.get(1)?,
                timestamp: row.get(2)?,
                merchant: row.get(3)?,
                category: row.get(4)?,
                amount: row.get(5)?,
                tax: row.get(6)?,
                tip: row.get(7)?,
                notes: row.get(8)?,
                receipt_image_path: row.get(9)?,
                items,
                is_recurring: is_recurring_int != 0,
                stress_impact: row.get(12)?,
                source_type: row.get(13)?,
                confidence_score: row.get(14)?,
            })
        })?;

        let mut list = Vec::new();
        for r in rows {
            list.push(r?);
        }
        Ok(list)
    }

    pub fn save_expense(
        conn: &Connection,
        input: FinancialExpenseInput,
    ) -> Result<FinancialExpense, String> {
        let items_json = serde_json::to_string(&input.items.unwrap_or_default())
            .unwrap_or_else(|_| "[]".to_string());
        let is_recurring = if input.is_recurring.unwrap_or(false) { 1 } else { 0 };
        let stress = input.stress_impact.unwrap_or(3);
        let tax = input.tax.unwrap_or(0.0);
        let tip = input.tip.unwrap_or(0.0);
        let source_type = input.source_type.unwrap_or_else(|| "manual".to_string());

        let id = if let Some(existing_id) = input.id {
            conn.execute(
                "UPDATE financial_expenses SET 
                    date = ?1, merchant = ?2, category = ?3, amount = ?4, tax = ?5, tip = ?6,
                    notes = ?7, receipt_image_path = ?8, items_json = ?9, is_recurring = ?10,
                    stress_impact = ?11, source_type = ?12, confidence_score = ?13
                 WHERE id = ?14",
                params![
                    &input.date,
                    &input.merchant,
                    &input.category,
                    input.amount,
                    tax,
                    tip,
                    &input.notes,
                    &input.receipt_image_path,
                    &items_json,
                    is_recurring,
                    stress,
                    &source_type,
                    input.confidence_score,
                    existing_id,
                ],
            )
            .map_err(|e| format!("Failed to update expense: {}", e))?;
            existing_id
        } else {
            conn.execute(
                "INSERT INTO financial_expenses (
                    date, merchant, category, amount, tax, tip, notes,
                    receipt_image_path, items_json, is_recurring, stress_impact,
                    source_type, confidence_score
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
                params![
                    &input.date,
                    &input.merchant,
                    &input.category,
                    input.amount,
                    tax,
                    tip,
                    &input.notes,
                    &input.receipt_image_path,
                    &items_json,
                    is_recurring,
                    stress,
                    &source_type,
                    input.confidence_score,
                ],
            )
            .map_err(|e| format!("Failed to insert expense: {}", e))?;
            conn.last_insert_rowid()
        };

        // Update financial quest progress if any
        let _ = conn.execute(
            "UPDATE goblin_quests 
             SET current_value = MIN(target_value, current_value + 1),
                 is_completed = CASE WHEN current_value + 1 >= target_value THEN 1 ELSE is_completed END
             WHERE target_metric = 'financial_logs' AND is_completed = 0",
            [],
        );

        let (timestamp,): (String,) = conn
            .query_row(
                "SELECT timestamp FROM financial_expenses WHERE id = ?1",
                params![id],
                |row| Ok((row.get(0)?,)),
            )
            .unwrap_or_else(|_| (input.date.clone(),));

        let items: Vec<ReceiptItem> = serde_json::from_str(&items_json).unwrap_or_default();

        Ok(FinancialExpense {
            id,
            date: input.date,
            timestamp,
            merchant: input.merchant,
            category: input.category,
            amount: input.amount,
            tax,
            tip,
            notes: input.notes,
            receipt_image_path: input.receipt_image_path,
            items,
            is_recurring: is_recurring != 0,
            stress_impact: stress,
            source_type,
            confidence_score: input.confidence_score,
        })
    }

    pub fn delete_expense(conn: &Connection, id: i64) -> Result<bool, String> {
        let rows = conn
            .execute("DELETE FROM financial_expenses WHERE id = ?1", params![id])
            .map_err(|e| format!("Failed to delete expense: {}", e))?;
        Ok(rows > 0)
    }

    pub fn get_budgets(conn: &Connection) -> SqlResult<Vec<FinancialBudget>> {
        let mut stmt = conn.prepare("SELECT category, monthly_limit, updated_at FROM financial_budgets ORDER BY category ASC")?;
        let rows = stmt.query_map([], |row| {
            Ok(FinancialBudget {
                category: row.get(0)?,
                monthly_limit: row.get(1)?,
                updated_at: row.get(2)?,
            })
        })?;

        let mut list = Vec::new();
        for r in rows {
            list.push(r?);
        }
        Ok(list)
    }

    pub fn set_budget(conn: &Connection, category: &str, limit: f64) -> Result<FinancialBudget, String> {
        conn.execute(
            "INSERT INTO financial_budgets (category, monthly_limit, updated_at)
             VALUES (?1, ?2, datetime('now'))
             ON CONFLICT(category) DO UPDATE SET 
                monthly_limit = excluded.monthly_limit,
                updated_at = datetime('now')",
            params![category, limit],
        )
        .map_err(|e| format!("Failed to set budget for {}: {}", category, e))?;

        let updated_at: String = conn
            .query_row(
                "SELECT updated_at FROM financial_budgets WHERE category = ?1",
                params![category],
                |row| row.get(0),
            )
            .unwrap_or_else(|_| "now".to_string());

        Ok(FinancialBudget {
            category: category.to_string(),
            monthly_limit: limit,
            updated_at,
        })
    }

    pub fn get_financial_summary(
        conn: &Connection,
        month_opt: Option<String>,
        garmin_stress: i32,
        garmin_hr: i32,
    ) -> Result<FinancialSummary, String> {
        let now = Local::now();
        let current_month_str = format!("{:04}-{:02}", now.year(), now.month());
        let month = month_opt.unwrap_or(current_month_str);

        let budgets = Self::get_budgets(conn).map_err(|e| e.to_string())?;
        let expenses = Self::get_expenses(conn, Some(month.clone()), None, Some(500))
            .map_err(|e| e.to_string())?;

        let total_spent: f64 = expenses.iter().map(|e| e.amount).sum();
        let total_budget: f64 = budgets.iter().map(|b| b.monthly_limit).sum();
        let remaining_budget = total_budget - total_spent;

        // Calculate days remaining in target month
        let parts: Vec<&str> = month.split('-').collect();
        let (y, m) = if parts.len() == 2 {
            (
                parts[0].parse::<i32>().unwrap_or(now.year()),
                parts[1].parse::<u32>().unwrap_or(now.month()),
            )
        } else {
            (now.year(), now.month())
        };

        let is_current_month = y == now.year() && m == now.month();
        let days_in_month = if m == 12 {
            31
        } else {
            NaiveDate::from_ymd_opt(y, m + 1, 1)
                .and_then(|d| d.pred_opt())
                .map(|d| d.day() as i32)
                .unwrap_or(30)
        };

        let days_remaining_in_month = if is_current_month {
            (days_in_month - (now.day() as i32) + 1).max(1)
        } else {
            days_in_month
        };

        let daily_budget_remaining = if remaining_budget > 0.0 {
            remaining_budget / (days_remaining_in_month as f64)
        } else {
            0.0
        };

        // Standard categories to present cleanly
        let standard_categories = [
            "rent",
            "utilities",
            "eating_out",
            "groceries",
            "transport",
            "entertainment",
            "healthcare",
            "other",
        ];

        let mut fixed_budget = 0.0;
        let mut flexible_budget = 0.0;
        let mut fixed_spent = 0.0;
        let mut flexible_spent = 0.0;

        let mut categories = Vec::new();
        for cat in standard_categories {
            let cat_budget = budgets
                .iter()
                .find(|b| b.category == cat)
                .map(|b| b.monthly_limit)
                .unwrap_or(0.0);

            let cat_expenses: Vec<&FinancialExpense> =
                expenses.iter().filter(|e| e.category == cat).collect();
            let cat_spent: f64 = cat_expenses.iter().map(|e| e.amount).sum();
            let count = cat_expenses.len();
            let percentage = if cat_budget > 0.0 {
                (cat_spent / cat_budget) * 100.0
            } else if cat_spent > 0.0 {
                100.0
            } else {
                0.0
            };

            if cat == "rent" || cat == "utilities" {
                fixed_budget += cat_budget;
                fixed_spent += cat_spent;
            } else {
                flexible_budget += cat_budget;
                flexible_spent += cat_spent;
            }

            categories.push(CategorySpending {
                category: cat.to_string(),
                spent: (cat_spent * 100.0).round() / 100.0,
                budget_limit: cat_budget,
                percentage: (percentage * 10.0).round() / 10.0,
                transaction_count: count,
            });
        }

        let remaining_flexible = (flexible_budget - flexible_spent).max(0.0);
        let daily_flexible_allowance = if days_remaining_in_month > 0 {
            remaining_flexible / (days_remaining_in_month as f64)
        } else {
            0.0
        };
        let current_day_of_month = if is_current_month { now.day() as i32 } else { 1 };

        let high_stress_expenses_count = expenses.iter().filter(|e| e.stress_impact >= 4).count();

        // Calculate Goblin Treasury Mood & Financial Guidance Tip
        let budget_ratio = if total_budget > 0.0 {
            total_spent / total_budget
        } else {
            0.0
        };

        let (goblin_treasury_mood, goblin_financial_tip) = if total_budget == 0.0 {
            (
                "Awakening".to_string(),
                "Cavern treasury initialized! Tap any category below to set your monthly budget targets and calculate your daily spending allowance.".to_string(),
            )
        } else if budget_ratio > 1.0 {
            (
                "Terrified".to_string(),
                format!(
                    "Hoard breach! You have exceeded your monthly gold limit by ${:.2}. Time to freeze luxury spending and down-regulate your stress with a Cavern breath reset!",
                    (total_spent - total_budget).abs()
                ),
            )
        } else if budget_ratio > 0.85 {
            (
                "Anxious".to_string(),
                format!(
                    "The cavern vault is running thin ({:.1}% spent). Safeguard the remaining ${:.2} for rent and essential utilities!",
                    budget_ratio * 100.0,
                    remaining_budget.max(0.0)
                ),
            )
        } else if garmin_stress > 45 {
            (
                "Protective".to_string(),
                format!(
                    "Your Garmin stress index is elevated ({}). Avoid emotional retail therapy; your flexible spending pace is ${:.2}/day across the next {} days.",
                    garmin_stress,
                    daily_flexible_allowance,
                    days_remaining_in_month
                ),
            )
        } else {
            (
                "Greedy & Proud".to_string(),
                format!(
                    "Cavern hoard on track! You have ${:.2} remaining in flexible spending (${:.2}/day allowance for dining, groceries & fun across {} days).",
                    remaining_flexible,
                    daily_flexible_allowance,
                    days_remaining_in_month
                ),
            )
        };

        let recent_expenses: Vec<FinancialExpense> = expenses.into_iter().take(15).collect();

        Ok(FinancialSummary {
            month,
            total_spent: (total_spent * 100.0).round() / 100.0,
            total_budget,
            remaining_budget: (remaining_budget * 100.0).round() / 100.0,
            fixed_budget: (fixed_budget * 100.0).round() / 100.0,
            fixed_spent: (fixed_spent * 100.0).round() / 100.0,
            flexible_budget: (flexible_budget * 100.0).round() / 100.0,
            flexible_spent: (flexible_spent * 100.0).round() / 100.0,
            daily_budget_remaining: (daily_budget_remaining * 100.0).round() / 100.0,
            daily_flexible_allowance: (daily_flexible_allowance * 100.0).round() / 100.0,
            days_remaining_in_month,
            total_days_in_month: days_in_month,
            current_day_of_month,
            categories,
            recent_expenses,
            current_garmin_stress: garmin_stress,
            current_garmin_hr: garmin_hr,
            high_stress_expenses_count,
            goblin_treasury_mood,
            goblin_financial_tip,
        })
    }

    pub fn save_financial_stress_record(
        conn: &Connection,
        input: FinancialStressRecordInput,
    ) -> Result<FinancialStressRecord, String> {
        let stress = input.garmin_stress.unwrap_or(0);
        let hr = input.garmin_hr.unwrap_or(0);

        conn.execute(
            "INSERT INTO financial_stress_records (
                date, stress_score, category_trigger, situation,
                automatic_thought, reframed_perspective, garmin_stress,
                garmin_hr, goblin_advice
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                &input.date,
                input.stress_score,
                &input.category_trigger,
                &input.situation,
                &input.automatic_thought,
                &input.reframed_perspective,
                stress,
                hr,
                &input.goblin_advice,
            ],
        )
        .map_err(|e| format!("Failed to save financial stress record: {}", e))?;

        let id = conn.last_insert_rowid();
        let (timestamp,): (String,) = conn
            .query_row(
                "SELECT timestamp FROM financial_stress_records WHERE id = ?1",
                params![id],
                |row| Ok((row.get(0)?,)),
            )
            .unwrap_or_else(|_| (input.date.clone(),));

        Ok(FinancialStressRecord {
            id,
            date: input.date,
            timestamp,
            stress_score: input.stress_score,
            category_trigger: input.category_trigger,
            situation: input.situation,
            automatic_thought: input.automatic_thought,
            reframed_perspective: input.reframed_perspective,
            garmin_stress: stress,
            garmin_hr: hr,
            goblin_advice: input.goblin_advice,
        })
    }

    pub fn get_financial_stress_records(
        conn: &Connection,
        limit: Option<usize>,
    ) -> SqlResult<Vec<FinancialStressRecord>> {
        let max_rows = limit.unwrap_or(30);
        let mut stmt = conn.prepare(
            "SELECT id, date, timestamp, stress_score, category_trigger, situation, automatic_thought, reframed_perspective, garmin_stress, garmin_hr, goblin_advice
             FROM financial_stress_records
             ORDER BY timestamp DESC, id DESC
             LIMIT ?1"
        )?;

        let rows = stmt.query_map(params![max_rows as i64], |row| {
            Ok(FinancialStressRecord {
                id: row.get(0)?,
                date: row.get(1)?,
                timestamp: row.get(2)?,
                stress_score: row.get(3)?,
                category_trigger: row.get(4)?,
                situation: row.get(5)?,
                automatic_thought: row.get(6)?,
                reframed_perspective: row.get(7)?,
                garmin_stress: row.get(8)?,
                garmin_hr: row.get(9)?,
                goblin_advice: row.get(10)?,
            })
        })?;

        let mut list = Vec::new();
        for r in rows {
            list.push(r?);
        }
        Ok(list)
    }
}
