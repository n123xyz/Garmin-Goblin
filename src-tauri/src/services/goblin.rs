use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use crate::services::garmin::GarminBiometrics;

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct GoblinProfile {
    pub id: i64,
    pub name: String,
    pub level: i32,
    pub xp: i32,
    pub xp_to_next_level: i32,
    pub gold: i32,
    pub evolution_rank: String,
    pub mood: String,
    pub energy: i32,
    pub hunger: i32,
    pub streak_days: i32,
    pub last_active: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct GoblinQuest {
    pub id: i64,
    pub title: String,
    pub description: String,
    pub quest_category: String,
    pub target_metric: String,
    pub target_value: f64,
    pub current_value: f64,
    pub reward_xp: i32,
    pub reward_gold: i32,
    pub is_completed: bool,
    pub is_claimed: bool,
    pub expires_at: Option<String>,
    #[serde(default)]
    pub is_custom: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct GoblinInventoryItem {
    pub item_id: String,
    pub slot: String,
    pub quantity: i32,
    pub is_equipped: bool,
    pub purchased_at: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct GoblinShopResponse {
    pub profile: GoblinProfile,
    pub inventory: Vec<GoblinInventoryItem>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DailyRitualsStatus {
    pub date: String,
    pub completed_keys: Vec<String>,
    pub streak_days: i32,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DailyRitualCompleteResult {
    pub profile: GoblinProfile,
    pub rituals: DailyRitualsStatus,
    pub newly_completed: bool,
}

pub fn get_goblin_profile(db: Arc<Mutex<Connection>>) -> Result<GoblinProfile, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;

    let mut stmt = conn
        .prepare(
            "SELECT id, name, level, xp, xp_to_next_level, gold, evolution_rank,
                    mood, energy, hunger, streak_days, last_active
             FROM goblin_profile WHERE id = 1",
        )
        .map_err(|e| e.to_string())?;

    let profile = stmt
        .query_row([], |row| {
            Ok(GoblinProfile {
                id: row.get(0)?,
                name: row.get(1)?,
                level: row.get(2)?,
                xp: row.get(3)?,
                xp_to_next_level: row.get(4)?,
                gold: row.get(5)?,
                evolution_rank: row.get(6)?,
                mood: row.get(7)?,
                energy: row.get(8)?,
                hunger: row.get(9)?,
                streak_days: row.get(10)?,
                last_active: row.get(11)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(profile)
}

pub fn award_xp_and_gold(
    conn: &Connection,
    added_xp: i32,
    added_gold: i32,
) -> Result<GoblinProfile, String> {
    let mut current = get_goblin_profile_internal(conn)?;
    current.xp += added_xp;
    current.gold += added_gold;

    // Check level up logic
    while current.xp >= current.xp_to_next_level {
        current.xp -= current.xp_to_next_level;
        current.level += 1;
        current.xp_to_next_level = ((current.level as f64).powf(1.4) * 400.0) as i32 + 100;
        current.evolution_rank = determine_evolution_rank(current.level);
        current.mood = "Proud".to_string();
    }

    conn.execute(
        "UPDATE goblin_profile SET 
            level = ?1, xp = ?2, xp_to_next_level = ?3, gold = ?4, 
            evolution_rank = ?5, mood = ?6, last_active = datetime('now')
         WHERE id = 1",
        (
            current.level,
            current.xp,
            current.xp_to_next_level,
            current.gold,
            &current.evolution_rank,
            &current.mood,
        ),
    )
    .map_err(|e| e.to_string())?;

    Ok(current)
}

pub fn add_xp_and_gold(
    db: Arc<Mutex<Connection>>,
    added_xp: i32,
    added_gold: i32,
) -> Result<GoblinProfile, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;
    award_xp_and_gold(&conn, added_xp, added_gold)
}

fn determine_evolution_rank(level: i32) -> String {
    match level {
        1..=3 => "Cave Scamp".to_string(),
        4..=7 => "Cavern Scout".to_string(),
        8..=12 => "Dungeon Raider".to_string(),
        13..=18 => "Goblin Shaman".to_string(),
        19..=25 => "Mountain Behemoth".to_string(),
        _ => "Goblin Warlord".to_string(),
    }
}

pub fn update_goblin_mood_from_biometrics(
    db: Arc<Mutex<Connection>>,
    bio: &GarminBiometrics,
) -> Result<String, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;

    let calculated_mood = if bio.body_battery < 25 {
        "Exhausted".to_string()
    } else if bio.stress_level > 65 {
        "Feral".to_string()
    } else if bio.sleep_score >= 85 && bio.hrv_status == "Balanced" {
        "Zen".to_string()
    } else if bio.steps >= bio.step_goal {
        "Proud".to_string()
    } else if bio.body_battery > 65 {
        "Energetic".to_string()
    } else {
        "Neutral".to_string()
    };

    let energy = bio.body_battery;
    let hunger = (bio.active_calories / 15).min(100);

    conn.execute(
        "UPDATE goblin_profile SET mood = ?1, energy = ?2, hunger = ?3 WHERE id = 1",
        (&calculated_mood, energy, hunger),
    )
    .map_err(|e| e.to_string())?;

    Ok(calculated_mood)
}

pub fn get_quests(db: Arc<Mutex<Connection>>) -> Result<Vec<GoblinQuest>, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;

    let mut stmt = conn
        .prepare(
            "SELECT id, title, description, quest_category, target_metric, target_value,
                    current_value, reward_xp, reward_gold, is_completed, is_claimed, expires_at,
                    COALESCE(is_custom, 0)
             FROM goblin_quests ORDER BY is_claimed ASC, is_completed DESC, id ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(GoblinQuest {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                quest_category: row.get(3)?,
                target_metric: row.get(4)?,
                target_value: row.get(5)?,
                current_value: row.get(6)?,
                reward_xp: row.get(7)?,
                reward_gold: row.get(8)?,
                is_completed: row.get(9)?,
                is_claimed: row.get(10)?,
                expires_at: row.get(11)?,
                is_custom: row.get(12)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut quests = Vec::new();
    for r in rows {
        quests.push(r.map_err(|e| e.to_string())?);
    }
    Ok(quests)
}

pub fn update_quest_progress(
    db: Arc<Mutex<Connection>>,
    bio: &GarminBiometrics,
) -> Result<(), String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;

    let mut stmt = conn
        .prepare(
            "SELECT id, target_metric, target_value, current_value, is_completed, is_claimed
             FROM goblin_quests WHERE is_claimed = 0",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, f64>(2)?,
                row.get::<_, f64>(3)?,
                row.get::<_, bool>(4)?,
                row.get::<_, bool>(5)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    let mut updates = Vec::new();
    for (id, metric, target, mut current, mut completed, _) in rows.flatten() {
        match metric.as_str() {
            "steps" => current = bio.steps as f64,
            "sleep_score" => current = bio.sleep_score as f64,
            "intensity_minutes" => current = bio.intensity_minutes as f64,
            "active_calories" => current = bio.active_calories as f64,
            "stress_level" => {
                // For stress, lower than target is good
                if (bio.stress_level as f64) <= target {
                    completed = true;
                }
                current = bio.stress_level as f64;
            }
            _ => {}
        }

        if metric != "stress_level" && current >= target {
            completed = true;
        }

        updates.push((id, current, completed));
    }

    for (id, curr, comp) in updates {
        conn.execute(
            "UPDATE goblin_quests SET current_value = ?1, is_completed = ?2 WHERE id = ?3",
            rusqlite::params![curr, comp, id],
        )
        .map_err(|e| e.to_string())?;
    }

    Ok(())
}

pub fn claim_quest_reward(
    db: Arc<Mutex<Connection>>,
    quest_id: i64,
) -> Result<GoblinProfile, String> {
    let (reward_xp, reward_gold) = {
        let conn = db.lock().map_err(|_| "DB lock failed")?;
        let (is_completed, is_claimed, xp, gold): (bool, bool, i32, i32) = conn
            .query_row(
                "SELECT is_completed, is_claimed, reward_xp, reward_gold FROM goblin_quests WHERE id = ?1",
                [quest_id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
            )
            .map_err(|e| e.to_string())?;

        if !is_completed {
            return Err("Quest is not completed yet!".to_string());
        }
        if is_claimed {
            return Err("Quest reward has already been claimed!".to_string());
        }

        conn.execute(
            "UPDATE goblin_quests SET is_claimed = 1 WHERE id = ?1",
            [quest_id],
        )
        .map_err(|e| e.to_string())?;

        (xp, gold)
    };

    add_xp_and_gold(db, reward_xp, reward_gold)
}

fn get_goblin_profile_internal(conn: &Connection) -> Result<GoblinProfile, String> {
    conn.query_row(
        "SELECT id, name, level, xp, xp_to_next_level, gold, evolution_rank,
                mood, energy, hunger, streak_days, last_active
         FROM goblin_profile WHERE id = 1",
        [],
        |row| {
            Ok(GoblinProfile {
                id: row.get(0)?,
                name: row.get(1)?,
                level: row.get(2)?,
                xp: row.get(3)?,
                xp_to_next_level: row.get(4)?,
                gold: row.get(5)?,
                evolution_rank: row.get(6)?,
                mood: row.get(7)?,
                energy: row.get(8)?,
                hunger: row.get(9)?,
                streak_days: row.get(10)?,
                last_active: row.get(11)?,
            })
        },
    )
    .map_err(|e| e.to_string())
}

fn get_inventory_internal(conn: &Connection) -> Result<Vec<GoblinInventoryItem>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT item_id, slot, quantity, is_equipped, COALESCE(purchased_at, '')
             FROM goblin_inventory WHERE quantity > 0 ORDER BY purchased_at ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(GoblinInventoryItem {
                item_id: row.get(0)?,
                slot: row.get(1)?,
                quantity: row.get(2)?,
                is_equipped: row.get(3)?,
                purchased_at: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    for r in rows {
        items.push(r.map_err(|e| e.to_string())?);
    }
    Ok(items)
}

pub fn get_goblin_inventory(db: Arc<Mutex<Connection>>) -> Result<Vec<GoblinInventoryItem>, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;
    get_inventory_internal(&conn)
}

pub fn buy_goblin_item(
    db: Arc<Mutex<Connection>>,
    item_id: String,
    slot: String,
    price: i32,
    is_consumable: bool,
) -> Result<GoblinShopResponse, String> {
    if price < 0 {
        return Err("Invalid item price".to_string());
    }
    let conn = db.lock().map_err(|_| "DB lock failed")?;
    let profile = get_goblin_profile_internal(&conn)?;

    if profile.gold < price {
        return Err(format!(
            "Not enough gold! Need {}g, have {}g.",
            price, profile.gold
        ));
    }

    let existing_qty: Option<i32> = conn
        .query_row(
            "SELECT quantity FROM goblin_inventory WHERE item_id = ?1",
            [&item_id],
            |row| row.get(0),
        )
        .ok();

    if !is_consumable && existing_qty.unwrap_or(0) > 0 {
        return Err("You already own this item!".to_string());
    }

    conn.execute(
        "UPDATE goblin_profile SET gold = gold - ?1, last_active = datetime('now') WHERE id = 1",
        [price],
    )
    .map_err(|e| e.to_string())?;

    if existing_qty.is_some() {
        conn.execute(
            "UPDATE goblin_inventory SET quantity = quantity + 1 WHERE item_id = ?1",
            [&item_id],
        )
        .map_err(|e| e.to_string())?;
    } else {
        // Auto-equip newly bought gear if nothing else is equipped in that slot
        let auto_equip = if !is_consumable {
            let equipped_in_slot: i32 = conn
                .query_row(
                    "SELECT COUNT(*) FROM goblin_inventory WHERE slot = ?1 AND is_equipped = 1",
                    [&slot],
                    |row| row.get(0),
                )
                .unwrap_or(0);
            equipped_in_slot == 0
        } else {
            false
        };

        conn.execute(
            "INSERT INTO goblin_inventory (item_id, slot, quantity, is_equipped) VALUES (?1, ?2, 1, ?3)",
            rusqlite::params![item_id, slot, auto_equip],
        )
        .map_err(|e| e.to_string())?;
    }

    Ok(GoblinShopResponse {
        profile: get_goblin_profile_internal(&conn)?,
        inventory: get_inventory_internal(&conn)?,
    })
}

pub fn equip_goblin_item(
    db: Arc<Mutex<Connection>>,
    item_id: String,
    slot: String,
) -> Result<Vec<GoblinInventoryItem>, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;

    let currently_equipped: bool = conn
        .query_row(
            "SELECT is_equipped FROM goblin_inventory WHERE item_id = ?1 AND quantity > 0",
            [&item_id],
            |row| row.get(0),
        )
        .map_err(|_| "Item not owned".to_string())?;

    // Unequip all items in this slot first
    conn.execute(
        "UPDATE goblin_inventory SET is_equipped = 0 WHERE slot = ?1",
        [&slot],
    )
    .map_err(|e| e.to_string())?;

    // If it wasn't equipped, equip it now (toggle behavior)
    if !currently_equipped {
        conn.execute(
            "UPDATE goblin_inventory SET is_equipped = 1 WHERE item_id = ?1",
            [&item_id],
        )
        .map_err(|e| e.to_string())?;
    }

    get_inventory_internal(&conn)
}

pub fn feed_goblin_snack(
    db: Arc<Mutex<Connection>>,
    item_id: String,
    xp_gain: i32,
    energy_gain: i32,
    new_mood: Option<String>,
) -> Result<GoblinShopResponse, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;

    let qty: i32 = conn
        .query_row(
            "SELECT quantity FROM goblin_inventory WHERE item_id = ?1",
            [&item_id],
            |row| row.get(0),
        )
        .map_err(|_| "You don't have any of that snack left!".to_string())?;

    if qty <= 0 {
        return Err("You don't have any of that snack left!".to_string());
    }

    if qty == 1 {
        conn.execute("DELETE FROM goblin_inventory WHERE item_id = ?1", [&item_id])
            .map_err(|e| e.to_string())?;
    } else {
        conn.execute(
            "UPDATE goblin_inventory SET quantity = quantity - 1 WHERE item_id = ?1",
            [&item_id],
        )
        .map_err(|e| e.to_string())?;
    }

    let _ = award_xp_and_gold(&conn, xp_gain.max(0), 0)?;
    let mood_val = new_mood.unwrap_or_else(|| "Energetic".to_string());
    conn.execute(
        "UPDATE goblin_profile
         SET energy = MIN(100, energy + ?1),
             hunger = MAX(0, hunger - 25),
             mood = ?2,
             last_active = datetime('now')
         WHERE id = 1",
        rusqlite::params![energy_gain.max(0), mood_val],
    )
    .map_err(|e| e.to_string())?;

    Ok(GoblinShopResponse {
        profile: get_goblin_profile_internal(&conn)?,
        inventory: get_inventory_internal(&conn)?,
    })
}

pub fn get_daily_rituals(
    db: Arc<Mutex<Connection>>,
    date: String,
) -> Result<DailyRitualsStatus, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;
    let mut stmt = conn
        .prepare("SELECT ritual_key FROM daily_rituals WHERE date = ?1 ORDER BY id ASC")
        .map_err(|e| e.to_string())?;

    let keys: Vec<String> = stmt
        .query_map([&date], |row| row.get(0))
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    let profile = get_goblin_profile_internal(&conn)?;

    Ok(DailyRitualsStatus {
        date,
        completed_keys: keys,
        streak_days: profile.streak_days,
    })
}

pub fn complete_daily_ritual(
    db: Arc<Mutex<Connection>>,
    date: String,
    ritual_key: String,
    xp_reward: i32,
    gold_reward: i32,
) -> Result<DailyRitualCompleteResult, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;

    let existing_today: i32 = conn
        .query_row(
            "SELECT COUNT(*) FROM daily_rituals WHERE date = ?1",
            [&date],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let inserted = conn
        .execute(
            "INSERT OR IGNORE INTO daily_rituals (date, ritual_key) VALUES (?1, ?2)",
            rusqlite::params![&date, &ritual_key],
        )
        .map_err(|e| e.to_string())?;

    let newly_completed = inserted > 0;

    if newly_completed {
        let _ = award_xp_and_gold(&conn, xp_reward.max(0), gold_reward.max(0))?;
        // If this is the first ritual completed today, bump streak!
        if existing_today == 0 {
            let _ = conn.execute(
                "UPDATE goblin_profile SET streak_days = streak_days + 1 WHERE id = 1",
                [],
            );
        }
    }

    let profile = get_goblin_profile_internal(&conn)?;
    let mut stmt = conn
        .prepare("SELECT ritual_key FROM daily_rituals WHERE date = ?1 ORDER BY id ASC")
        .map_err(|e| e.to_string())?;
    let keys: Vec<String> = stmt
        .query_map([&date], |row| row.get(0))
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    Ok(DailyRitualCompleteResult {
        profile: profile.clone(),
        rituals: DailyRitualsStatus {
            date,
            completed_keys: keys,
            streak_days: profile.streak_days,
        },
        newly_completed,
    })
}

pub fn create_custom_quest(
    db: Arc<Mutex<Connection>>,
    title: String,
    description: String,
    quest_category: String,
    target_value: f64,
    reward_xp: i32,
    reward_gold: i32,
) -> Result<GoblinQuest, String> {
    let trimmed = title.trim();
    if trimmed.is_empty() {
        return Err("Quest title cannot be empty".to_string());
    }
    let target = target_value.max(1.0);
    let conn = db.lock().map_err(|_| "DB lock failed")?;

    conn.execute(
        "INSERT INTO goblin_quests (
            title, description, quest_category, target_metric, target_value,
            current_value, reward_xp, reward_gold, is_completed, is_claimed, is_custom
        ) VALUES (?1, ?2, ?3, 'custom', ?4, 0, ?5, ?6, 0, 0, 1)",
        rusqlite::params![
            trimmed,
            description.trim(),
            quest_category,
            target,
            reward_xp.clamp(10, 500),
            reward_gold.clamp(5, 200),
        ],
    )
    .map_err(|e| e.to_string())?;

    let id = conn.last_insert_rowid();
    Ok(GoblinQuest {
        id,
        title: trimmed.to_string(),
        description: description.trim().to_string(),
        quest_category,
        target_metric: "custom".to_string(),
        target_value: target,
        current_value: 0.0,
        reward_xp: reward_xp.clamp(10, 500),
        reward_gold: reward_gold.clamp(5, 200),
        is_completed: false,
        is_claimed: false,
        expires_at: None,
        is_custom: true,
    })
}

pub fn increment_quest_progress(
    db: Arc<Mutex<Connection>>,
    quest_id: i64,
    delta: f64,
) -> Result<GoblinQuest, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;
    let (current, target, is_claimed): (f64, f64, bool) = conn
        .query_row(
            "SELECT current_value, target_value, is_claimed FROM goblin_quests WHERE id = ?1",
            [quest_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .map_err(|e| e.to_string())?;

    if is_claimed {
        return Err("Quest already claimed".to_string());
    }

    let next_val = (current + delta).clamp(0.0, target);
    let completed = next_val >= target;

    conn.execute(
        "UPDATE goblin_quests SET current_value = ?1, is_completed = ?2 WHERE id = ?3",
        rusqlite::params![next_val, completed, quest_id],
    )
    .map_err(|e| e.to_string())?;

    conn.query_row(
        "SELECT id, title, description, quest_category, target_metric, target_value,
                current_value, reward_xp, reward_gold, is_completed, is_claimed, expires_at,
                COALESCE(is_custom, 0)
         FROM goblin_quests WHERE id = ?1",
        [quest_id],
        |row| {
            Ok(GoblinQuest {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                quest_category: row.get(3)?,
                target_metric: row.get(4)?,
                target_value: row.get(5)?,
                current_value: row.get(6)?,
                reward_xp: row.get(7)?,
                reward_gold: row.get(8)?,
                is_completed: row.get(9)?,
                is_claimed: row.get(10)?,
                expires_at: row.get(11)?,
                is_custom: row.get(12)?,
            })
        },
    )
    .map_err(|e| e.to_string())
}

pub fn delete_quest(db: Arc<Mutex<Connection>>, quest_id: i64) -> Result<bool, String> {
    let conn = db.lock().map_err(|_| "DB lock failed")?;
    let rows = conn
        .execute("DELETE FROM goblin_quests WHERE id = ?1", [quest_id])
        .map_err(|e| e.to_string())?;
    Ok(rows > 0)
}
