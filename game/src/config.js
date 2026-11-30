// Ashenvale — tuning numbers in one place. Every value the sim and the
// renderer share lives here so a balance change never needs a hunt.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1600;

export const STEP = 1 / 60;
export const DAY_SECONDS = 90;
export const NIGHT_START = 0.68;
export const NIGHT_END = 0.95;
export const DUSK_START = 0.55;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 15;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;

export const SWING_RANGE = 120;
export const SWING_ARC = 1.15;
export const SWING_COOLDOWN = 0.34;
export const HATCHET_DAMAGE = 1;
export const SPEAR_DAMAGE = 2;
export const SPEAR_RANGE = 155;

export const TREE_HITS = 3;
export const TREE_WOOD = 3;
export const ROCK_HITS = 3;
export const ROCK_STONE = 3;
export const BUSH_BERRIES = 2;
export const BUSH_REGROW_SECONDS = 45;

export const HEARTH_COST = { wood: 5, stone: 3 };
export const HEARTH_FUEL_SECONDS = 120;
export const HEARTH_STOKE_SECONDS = 60;
export const HEARTH_LIGHT_RADIUS = 290;
export const HEARTH_REPEL_RADIUS = 215;
export const WALL_COST = { wood: 4 };
export const SPEAR_COST = { wood: 3, stone: 2 };

export const BERRY_FOOD = 30;
export const MEAT_FOOD = 35;
export const HUNGER_DRAIN_PER_SECOND = PLAYER_MAX_HUNGER / 240;
export const STARVE_DAMAGE_PER_SECOND = 2;
export const HEARTH_REGEN_PER_SECOND = 1.5;

export const WOLF_HP = 3;
export const WOLF_SPEED = 138;
export const WOLF_BITE_DAMAGE = 8;
export const WOLF_BITE_COOLDOWN = 0.9;
export const WOLF_MEAT_DROP = 2;

export const WORLD_SEED_DEFAULT = 7;
