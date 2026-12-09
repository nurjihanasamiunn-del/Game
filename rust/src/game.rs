use crate::enemy::Enemy;
use crate::{FLOOR, Mission, STEP, WIDTH};
use serde::Serialize;
use std::f32::consts::{FRAC_PI_2, PI};

mod input {
    pub const LEFT: u32 = 1 << 0;
    pub const RIGHT: u32 = 1 << 1;
    pub const UP: u32 = 1 << 2;
    pub const DOWN: u32 = 1 << 3;
    pub const JUMP: u32 = 1 << 4;
    pub const FIRE: u32 = 1 << 5;
    pub const STRIKE: u32 = 1 << 6;
    pub const HELP: u32 = 1 << 7;
    pub const EQUIP: u32 = 1 << 8;
    pub const BOMB: u32 = 1 << 9;
}

const MAX_HP: i16 = 5;
const STOCK: [u16; 4] = [0, 48, 22, 16];

#[derive(Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
enum Outcome {
    Playing,
    Cleared,
    Down,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Shot {
    pub x: f32,
    pub y: f32,
    vx: f32,
    vy: f32,
    friendly: bool,
    kind: u8,
    age: f32,
    lifetime: f32,
    target_x: f32,
    target_y: f32,
    radius: f32,
    #[serde(skip)]
    damage: i16,
}

impl Shot {
    pub fn laser(
        x: f32,
        y: f32,
        angle: f32,
        speed: f32,
        friendly: bool,
        kind: u8,
        damage: i16,
    ) -> Self {
        Self {
            x,
            y,
            vx: angle.cos() * speed,
            vy: angle.sin() * speed,
            friendly,
            kind,
            damage,
            age: 0.0,
            lifetime: 1.65,
            target_x: 0.0,
            target_y: 0.0,
            radius: 0.0,
        }
    }

    pub fn shell(x: f32, y: f32, target_x: f32, target_y: f32, radius: f32) -> Self {
        let lifetime = 0.86;
        Self {
            x,
            y,
            vx: (target_x - x) / lifetime,
            vy: (target_y - y - 528.0 * lifetime * lifetime) / lifetime,
            friendly: false,
            kind: 4,
            damage: 1,
            age: 0.0,
            lifetime,
            target_x,
            target_y,
            radius,
        }
    }
}

#[derive(Serialize)]
pub struct Event {
    kind: &'static str,
    x: f32,
    y: f32,
    variant: u8,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Player {
    x: f32,
    y: f32,
    vx: f32,
    vy: f32,
    dir: f32,
    hp: i16,
    ground: bool,
    duck: bool,
    inv: f32,
    hurt: f32,
    shot_anim: f32,
    shot_gear: usize,
    swing: f32,
    assist: f32,
    angle: f32,
    animation: f32,
    gear: usize,
    ammo: [u16; 4],
    bombs: u8,
    #[serde(skip)]
    cooldown: f32,
    #[serde(skip)]
    jump_buffer: f32,
    #[serde(skip)]
    coyote: f32,
}

impl Player {
    fn new() -> Self {
        Self {
            x: 64.0,
            y: FLOOR,
            vx: 0.0,
            vy: 0.0,
            dir: 1.0,
            hp: MAX_HP,
            ground: true,
            duck: false,
            inv: 0.0,
            hurt: 0.0,
            shot_anim: 0.0,
            shot_gear: 0,
            swing: 0.0,
            assist: 0.0,
            angle: 0.0,
            animation: 0.0,
            gear: 0,
            ammo: [0; 4],
            bombs: 3,
            cooldown: 0.0,
            jump_buffer: 0.0,
            coyote: 0.0,
        }
    }

    fn center_y(&self) -> f32 {
        self.y - if self.duck { 18.0 } else { 31.0 }
    }

    fn step(&mut self, mission: &Mission, held: u32, pressed: u32) -> bool {
        self.inv = (self.inv - STEP).max(0.0);
        self.hurt = (self.hurt - STEP).max(0.0);
        self.cooldown = (self.cooldown - STEP).max(0.0);
        self.shot_anim = (self.shot_anim - STEP).max(0.0);
        self.swing = (self.swing - STEP).max(0.0);
        self.assist = (self.assist - STEP).max(0.0);
        self.animation += STEP;
        self.coyote = if self.ground {
            0.09
        } else {
            (self.coyote - STEP).max(0.0)
        };
        self.jump_buffer = if pressed & input::JUMP != 0 {
            0.13
        } else {
            (self.jump_buffer - STEP).max(0.0)
        };

        let direction = (held & input::RIGHT != 0) as i8 - (held & input::LEFT != 0) as i8;
        let jumped = self.coyote > 0.0 && self.jump_buffer > 0.0 && self.hurt <= 0.0;
        if jumped {
            self.vy = -425.0;
            self.ground = false;
            self.coyote = 0.0;
            self.jump_buffer = 0.0;
        }
        self.duck = held & input::DOWN != 0 && self.ground;
        if self.hurt <= 0.0 {
            if direction != 0 {
                self.dir = direction as f32;
            }
            let speed = if self.duck { 69.0 } else { 212.0 };
            let target = direction as f32 * speed;
            self.vx += (target - self.vx).clamp(-1700.0 * STEP, 1700.0 * STEP);
        }
        self.x = (self.x + self.vx * STEP).clamp(22.0, mission.end - 18.0);
        if self.vy < -140.0 && (held | pressed) & input::JUMP == 0 {
            self.vy = -140.0;
        }
        self.vy = (self.vy + 1060.0 * STEP).min(690.0);
        let future_y = self.y + self.vy * STEP;
        let landing = mission.landing_height(self.x, self.y);
        self.ground = self.vy >= 0.0 && future_y >= landing;
        self.y = if self.ground { landing } else { future_y };
        if self.ground {
            self.vy = 0.0;
        }
        jumped
    }

    fn aim(&self, held: u32) -> f32 {
        let rising = held & input::UP != 0;
        let falling = held & input::DOWN != 0 && !self.ground;
        let horizontal = held & (input::LEFT | input::RIGHT) != 0;
        if rising || falling {
            let y: f32 = if rising { -1.0 } else { 1.0 };
            if horizontal {
                y.atan2(self.dir)
            } else {
                y * FRAC_PI_2
            }
        } else if self.dir < 0.0 {
            PI
        } else {
            0.0
        }
    }
}

#[derive(Serialize)]
struct Marker {
    x: f32,
    y: f32,
    active: bool,
}

#[derive(Serialize)]
struct Pickup {
    x: f32,
    y: f32,
    kind: usize,
    taken: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    hero: u32,
    pub mission: usize,
    outcome: Outcome,
    player: Player,
    enemies: Vec<Enemy>,
    pub events: Vec<Event>,
    shots: Vec<Shot>,
    relays: Vec<Marker>,
    crew: Vec<Marker>,
    pickups: Vec<Pickup>,
    score: u32,
    camera: f32,
    elapsed: f32,
    can_extract: bool,
}

impl Game {
    pub fn new(hero: u32, index: usize, score: u32, mission: &Mission) -> Self {
        Self {
            hero,
            mission: index,
            outcome: Outcome::Playing,
            player: Player::new(),
            enemies: mission
                .drones
                .iter()
                .map(|&(x, y, id)| Enemy::new(x, y, id, mission))
                .collect(),
            relays: mission
                .relays
                .iter()
                .map(|&x| Marker {
                    x,
                    y: FLOOR,
                    active: false,
                })
                .collect(),
            crew: mission
                .rescue
                .iter()
                .map(|&[x, y]| Marker {
                    x,
                    y,
                    active: false,
                })
                .collect(),
            pickups: mission
                .pickups
                .iter()
                .map(|&(x, y, kind)| Pickup {
                    x,
                    y,
                    kind,
                    taken: false,
                })
                .collect(),
            events: Vec::new(),
            shots: Vec::new(),
            score,
            camera: 0.0,
            elapsed: 0.0,
            can_extract: false,
        }
    }

    fn emit(&mut self, kind: &'static str, x: f32, y: f32, variant: u8) {
        self.events.push(Event {
            kind,
            x,
            y,
            variant,
        });
    }

    fn hurt_player(&mut self, source_x: f32) {
        if self.player.inv > 0.0 || self.outcome != Outcome::Playing {
            return;
        }
        let player = &mut self.player;
        player.hp -= 1;
        player.inv = 1.35;
        player.hurt = 0.25;
        player.vy = -128.0;
        player.vx = if player.x > source_x { 183.0 } else { -183.0 };
        let (x, y, hp) = (player.x, player.center_y(), player.hp);
        self.emit("damage", x, y, 0);
        if hp <= 0 {
            self.outcome = Outcome::Down;
        }
    }

    fn damage_enemy(
        &mut self,
        index: usize,
        damage: i16,
        source_x: f32,
        melee: bool,
        mission: &Mission,
    ) {
        let e = &mut self.enemies[index];
        if !e.is_alive() {
            return;
        }
        e.hit(damage, source_x, melee);
        let (x, y, destroyed, boss) = (e.x, e.y, !e.is_alive(), e.is_boss());
        if destroyed {
            self.score += if boss { 2600 } else { 180 };
            self.emit("wreck", x, y, u8::from(boss));
            if !boss && index % 4 == 2 {
                let kind = if index % 8 == 2 { 0 } else { 1 + index % 3 };
                let ground = mission.landing_height(x, (y - 5.0).max(0.0));
                self.pickups.push(Pickup {
                    x,
                    y: ground - 20.0,
                    kind,
                    taken: false,
                });
            }
        } else {
            self.emit("spark", x, y, 0);
        }
    }

    fn fire(&mut self, held: u32) {
        let p = &mut self.player;
        let weapon = p.gear;
        let (delay, speed, force, offsets): (f32, f32, i16, &[f32]) = match weapon {
            1 => (0.115, 560.0, 1, &[0.0]),
            2 => (0.31, 465.0, 1, &[-0.22, 0.0, 0.22]),
            3 => (0.36, 510.0, 3, &[0.0]),
            _ => (0.218, 520.0, 1, &[0.0]),
        };
        p.angle = p.aim(held);
        p.shot_anim = 0.142;
        p.shot_gear = weapon;
        p.cooldown = delay;
        let x = p.x + 23.0 * p.angle.cos();
        let y = p.center_y() + 22.0 * p.angle.sin();
        for offset in offsets {
            self.shots.push(Shot::laser(
                x,
                y,
                p.angle + offset,
                speed,
                true,
                weapon as u8,
                force,
            ));
        }
        if weapon != 0 {
            p.ammo[weapon] = p.ammo[weapon].saturating_sub(1);
            if p.ammo[weapon] == 0 {
                p.gear = 0;
            }
        }
        self.emit("fire", x, y, weapon as u8);
    }

    fn melee(&mut self, mission: &Mission) {
        let (x, y, dir) = (self.player.x, self.player.center_y(), self.player.dir);
        self.player.swing = 0.29;
        self.player.cooldown = 0.39;
        let strike_x = x + dir * 29.0;
        self.emit("strike", strike_x, y, 0);
        for i in 0..self.enemies.len() {
            if self.enemies[i].collides(strike_x, y)
                || self.enemies[i].collides(strike_x + dir * 20.0, y)
            {
                self.damage_enemy(i, 3, x, true, mission);
            }
        }
    }

    fn bomb(&mut self, mission: &Mission) {
        let player = &mut self.player;
        if player.bombs == 0 {
            return;
        }
        let (x, y) = (player.x, player.center_y());
        let target_x = (x + player.dir * 154.0).clamp(12.0, mission.end - 12.0);
        let target_y = mission.landing_height(target_x, (y - 88.0).max(0.0));
        let mut shell = Shot::shell(x, y, target_x, target_y, 67.0);
        shell.friendly = true;
        shell.damage = 5;
        player.bombs -= 1;
        player.swing = 0.21;
        player.cooldown = 0.34;
        self.shots.push(shell);
        self.emit("throw", x, y, 0);
    }

    fn gather_pickups(&mut self) {
        let (x, y) = (self.player.x, self.player.center_y());
        for pickup in &mut self.pickups {
            if pickup.taken || (pickup.x - x).abs() > 23.0 || (pickup.y - y).abs() > 27.0 {
                continue;
            }
            if pickup.kind == 0 {
                if self.player.hp == MAX_HP {
                    continue;
                }
                self.player.hp = (self.player.hp + 2).min(MAX_HP);
            } else {
                self.player.gear = pickup.kind;
                let maximum = STOCK[pickup.kind];
                self.player.ammo[pickup.kind] =
                    (self.player.ammo[pickup.kind] + maximum).min(maximum * 2);
            }
            pickup.taken = true;
            self.events.push(Event {
                kind: "pickup",
                x: pickup.x,
                y: pickup.y,
                variant: pickup.kind as u8,
            });
        }
    }

    fn interact(&mut self, mission: &Mission) {
        let (x, y) = (self.player.x, self.player.y);
        for person in &mut self.crew {
            if !person.active && (person.x - x).abs() < 48.0 && (person.y - y).abs() < 44.0 {
                person.active = true;
                self.score += 500;
                self.player.bombs = (self.player.bombs + 1).min(5);
                self.player.assist = 0.36;
                self.events.push(Event {
                    kind: "rescue",
                    x: person.x,
                    y: person.y - 27.0,
                    variant: 0,
                });
            }
        }
        for relay in &mut self.relays {
            if !relay.active && (relay.x - x).abs() < 47.0 && (relay.y - y).abs() < 45.0 {
                relay.active = true;
                self.score += 300;
                self.events.push(Event {
                    kind: "relay",
                    x: relay.x,
                    y: relay.y - 25.0,
                    variant: 0,
                });
            }
        }
        self.check_objectives();
        if self.can_extract && (mission.end - 82.0 - x).abs() < 62.0 && y > FLOOR - 72.0 {
            self.score += 850 + u32::try_from(self.player.hp).unwrap_or(0) * 170;
            self.outcome = Outcome::Cleared;
            self.emit("cleared", x, y, 0);
        }
    }

    fn check_objectives(&mut self) {
        self.can_extract = self.crew.iter().all(|person| person.active)
            && self.relays.iter().all(|relay| relay.active)
            && !self.enemies.iter().any(|e| e.is_boss() && e.is_alive());
    }

    fn update_enemies(&mut self, mission: &Mission) {
        let px = self.player.x;
        let py = self.player.center_y();
        let mut committed = self
            .enemies
            .iter()
            .filter(|e| e.is_committed() && (e.x - px).abs() < 540.0)
            .count();
        for i in 0..self.enemies.len() {
            let enemy = &mut self.enemies[i];
            let before = enemy.is_committed();
            let output = enemy.step(mission, px, py, committed < 3 || enemy.is_boss());
            if !before && enemy.is_committed() {
                committed += 1;
            }
            let (x, y) = (enemy.x, enemy.y);
            if !output.shots.is_empty() {
                self.shots.extend(output.shots);
                self.emit("enemy_fire", x, y, 0);
            }
            if output.tell {
                self.emit("warning", x, y, 0);
            }
            if output.bump {
                self.hurt_player(x);
            }
        }
    }

    fn update_shots(&mut self, mission: &Mission) {
        for mut shot in std::mem::take(&mut self.shots) {
            shot.age += STEP;
            shot.x += shot.vx * STEP;
            shot.y += shot.vy * STEP;
            if shot.kind == 4 {
                shot.vy += 1056.0 * STEP;
                if shot.age >= shot.lifetime {
                    let (x, y) = (shot.target_x, shot.target_y);
                    self.emit("blast", x, y, u8::from(shot.friendly));
                    if shot.friendly {
                        for i in 0..self.enemies.len() {
                            let e = &self.enemies[i];
                            if (x - e.x).abs() < shot.radius && (y - e.y).abs() < 72.0 {
                                self.damage_enemy(i, shot.damage, x, false, mission);
                            }
                        }
                    } else if (self.player.x - x).abs() < shot.radius
                        && (self.player.y - y).abs() < 33.0
                    {
                        self.hurt_player(x);
                    }
                    continue;
                }
            } else {
                if shot.age >= shot.lifetime
                    || shot.x < 0.0
                    || shot.x > mission.end + 20.0
                    || shot.y < -40.0
                    || shot.y > FLOOR + 8.0
                {
                    continue;
                }
                if shot.friendly {
                    if let Some(index) =
                        self.enemies.iter().position(|e| e.collides(shot.x, shot.y))
                    {
                        self.damage_enemy(index, shot.damage, shot.x - shot.vx, false, mission);
                        continue;
                    }
                } else if (shot.x - self.player.x).abs() < 13.0
                    && (shot.y - self.player.center_y()).abs()
                        < if self.player.duck { 14.0 } else { 25.0 }
                {
                    self.hurt_player(shot.x - shot.vx);
                    continue;
                }
            }
            self.shots.push(shot);
        }
    }

    pub fn step(&mut self, mission: &Mission, held: u32, pressed: u32) {
        if self.outcome != Outcome::Playing {
            return;
        }
        let jumped = self.player.step(mission, held, pressed);
        if jumped {
            self.emit("jump", self.player.x, self.player.y, 0);
        }
        if pressed & input::EQUIP != 0 {
            let start = self.player.gear;
            self.player.gear = (1..=4)
                .map(|offset| (start + offset) % 4)
                .find(|&gear| gear == 0 || self.player.ammo[gear] > 0)
                .unwrap_or(0);
        }
        if self.player.cooldown <= 0.0 && self.player.hurt <= 0.0 {
            if pressed & input::BOMB != 0 {
                self.bomb(mission);
            } else if (held | pressed) & input::STRIKE != 0 {
                self.melee(mission);
            } else if (held | pressed) & input::FIRE != 0 {
                self.fire(held);
            }
        }
        self.gather_pickups();
        if pressed & input::HELP != 0 {
            self.interact(mission);
        }
        if self.outcome != Outcome::Playing {
            return;
        }
        self.update_enemies(mission);
        self.update_shots(mission);
        self.check_objectives();
        let target = (self.player.x - WIDTH * 0.36).clamp(0.0, (mission.end - WIDTH).max(0.0));
        self.camera += (target - self.camera) * 0.16;
        self.elapsed += STEP;
    }
}
