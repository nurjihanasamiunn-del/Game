use crate::game::Shot;
use crate::{FLOOR, Mission, STEP};
use serde::Serialize;

#[derive(Clone, Copy)]
enum Pattern {
    Rush,
    Pulse,
    Burst,
    Lob,
    Fan,
}

struct Stats {
    w: f32,
    h: f32,
    hp: i16,
    speed: f32,
    range: f32,
    pattern: Pattern,
    air: bool,
}

const TYPES: [Stats; 10] = [
    Stats {
        w: 46.,
        h: 38.,
        hp: 2,
        speed: 80.,
        range: 105.,
        pattern: Pattern::Rush,
        air: false,
    },
    Stats {
        w: 52.,
        h: 38.,
        hp: 2,
        speed: 56.,
        range: 275.,
        pattern: Pattern::Pulse,
        air: true,
    },
    Stats {
        w: 49.,
        h: 46.,
        hp: 4,
        speed: 0.,
        range: 280.,
        pattern: Pattern::Burst,
        air: false,
    },
    Stats {
        w: 50.,
        h: 40.,
        hp: 3,
        speed: 76.,
        range: 130.,
        pattern: Pattern::Rush,
        air: false,
    },
    Stats {
        w: 56.,
        h: 49.,
        hp: 5,
        speed: 39.,
        range: 245.,
        pattern: Pattern::Burst,
        air: false,
    },
    Stats {
        w: 53.,
        h: 45.,
        hp: 3,
        speed: 35.,
        range: 285.,
        pattern: Pattern::Lob,
        air: false,
    },
    Stats {
        w: 49.,
        h: 33.,
        hp: 3,
        speed: 64.,
        range: 260.,
        pattern: Pattern::Burst,
        air: true,
    },
    Stats {
        w: 62.,
        h: 46.,
        hp: 6,
        speed: 43.,
        range: 280.,
        pattern: Pattern::Burst,
        air: false,
    },
    Stats {
        w: 63.,
        h: 57.,
        hp: 7,
        speed: 34.,
        range: 310.,
        pattern: Pattern::Fan,
        air: false,
    },
    Stats {
        w: 126.,
        h: 102.,
        hp: 28,
        speed: 32.,
        range: 372.,
        pattern: Pattern::Fan,
        air: false,
    },
];

#[derive(Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum State {
    Patrol,
    Alert,
    Windup,
    Attack,
    Recovery,
    PhaseChange,
    Wreck,
}

#[derive(Serialize)]
struct Shape {
    w: f32,
    h: f32,
    air: bool,
    boss: bool,
}

#[derive(Serialize)]
struct Cue {
    tell: f32,
    charge: bool,
    radius: f32,
    lane: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Enemy {
    #[serde(rename = "type")]
    pub id: usize,
    kind: Shape,
    pub x: f32,
    pub y: f32,
    dir: f32,
    pub hp: i16,
    max_hp: i16,
    armor: i16,
    guarding: bool,
    phase: u8,
    state: State,
    time: f32,
    clock: f32,
    travel: f32,
    flash: f32,
    recoil: f32,
    attack: Cue,
    aim_x: f32,
    aim_y: f32,
    impact_y: f32,
    #[serde(skip)]
    origin: f32,
    #[serde(skip)]
    home_y: f32,
    #[serde(skip)]
    salvo: usize,
    #[serde(skip)]
    cycle: u32,
}

pub struct EnemyTick {
    pub shots: Vec<Shot>,
    pub bump: bool,
    pub tell: bool,
}

impl Enemy {
    pub fn new(x: f32, y: f32, id: usize, mission: &Mission) -> Self {
        let stats = &TYPES[id];
        let ground = if id == 2 {
            mission.landing_height(x, 0.0)
        } else {
            FLOOR
        };
        let home_y = if stats.air {
            y - 9.0
        } else {
            ground - stats.h / 2.0
        };
        Self {
            id,
            x,
            y: home_y,
            home_y,
            dir: -1.0,
            kind: Shape {
                w: stats.w,
                h: stats.h,
                air: stats.air,
                boss: id == 9,
            },
            hp: stats.hp,
            max_hp: stats.hp,
            armor: if id == 4 { 3 } else { 0 },
            guarding: false,
            phase: 1,
            state: State::Patrol,
            time: (x % 70.0) / 100.0,
            clock: x * 0.027,
            travel: 0.0,
            flash: 0.0,
            recoil: 0.0,
            attack: Cue {
                tell: 0.5,
                charge: false,
                radius: 0.0,
                lane: false,
            },
            aim_x: x,
            aim_y: home_y,
            impact_y: FLOOR,
            origin: x,
            salvo: 0,
            cycle: 0,
        }
    }

    pub fn is_boss(&self) -> bool {
        self.kind.boss
    }

    pub fn is_alive(&self) -> bool {
        self.hp > 0
    }

    pub fn is_committed(&self) -> bool {
        self.is_alive() && matches!(self.state, State::Windup | State::Attack)
    }

    fn change_state(&mut self, state: State) {
        self.state = state;
        self.time = 0.0;
    }

    fn pattern(&self) -> Pattern {
        if !self.kind.boss {
            TYPES[self.id].pattern
        } else if self.cycle % 3 == 1 {
            Pattern::Lob
        } else if self.phase > 1 && self.cycle % 3 == 2 {
            Pattern::Burst
        } else {
            Pattern::Fan
        }
    }

    fn walk(&mut self, speed: f32, limit: f32) {
        let reach = if self.kind.boss { 127.0 } else { 104.0 };
        let left = (self.origin - reach).max(24.0);
        let right = (self.origin + reach).min(limit - 26.0);
        let next = (self.x + speed * STEP).clamp(left, right);
        self.travel += (next - self.x).abs();
        self.x = next;
        if self.state == State::Patrol && (next <= left + 0.01 || next >= right - 0.01) {
            self.dir *= -1.0;
        }
    }

    fn prepare_attack(&mut self, x: f32, y: f32, mission: &Mission) {
        let pattern = self.pattern();
        self.aim_x = x;
        self.aim_y = y;
        self.impact_y = mission.landing_height(x, y);
        self.salvo = 0;
        self.attack = Cue {
            tell: if self.kind.boss {
                0.68
            } else {
                0.5 + (self.id % 3) as f32 * 0.07
            },
            charge: matches!(pattern, Pattern::Rush),
            radius: if matches!(pattern, Pattern::Lob) {
                if self.kind.boss { 51.0 } else { 36.0 }
            } else {
                0.0
            },
            lane: self.id == 7 || (self.kind.boss && matches!(pattern, Pattern::Burst)),
        };
        self.change_state(State::Windup);
    }

    fn burst(&mut self, shots: &mut Vec<Shot>, offsets: &[f32]) {
        let x = self.x + self.dir * self.kind.w * 0.39;
        let y = self.y
            + if self.attack.lane {
                self.kind.h * 0.27
            } else {
                -3.0
            };
        let aim = if self.attack.lane {
            if self.dir > 0.0 {
                0.0
            } else {
                std::f32::consts::PI
            }
        } else {
            (self.aim_y - y).atan2(self.aim_x - x)
        };
        let speed = if self.kind.boss {
            235.0
        } else {
            188.0 + (self.id % 4) as f32 * 13.0
        };
        for offset in offsets {
            let angle = aim + offset;
            shots.push(Shot::laser(x, y, angle, speed, false, 0, 1));
        }
        self.recoil = 0.15;
    }

    fn perform_attack(&mut self, mission: &Mission, shots: &mut Vec<Shot>) {
        match self.pattern() {
            Pattern::Rush => {
                self.walk(self.dir * (246.0 + self.id as f32 * 12.0), mission.end);
            }
            Pattern::Pulse if self.salvo == 0 => {
                self.burst(shots, &[0.0]);
                self.salvo = 1;
            }
            Pattern::Burst if self.salvo < 2 && self.time >= self.salvo as f32 * 0.21 => {
                self.burst(shots, &[0.0]);
                self.salvo += 1;
            }
            Pattern::Fan if self.salvo == 0 => {
                let offsets: &[f32] = if self.phase > 1 {
                    &[-0.38, -0.19, 0.0, 0.19, 0.38]
                } else {
                    &[-0.19, 0.0, 0.19]
                };
                self.burst(shots, offsets);
                self.salvo = 1;
            }
            Pattern::Lob if self.salvo == 0 => {
                shots.push(Shot::shell(
                    self.x,
                    self.y - 5.0,
                    self.aim_x,
                    self.impact_y,
                    self.attack.radius,
                ));
                self.recoil = 0.18;
                self.salvo = 1;
            }
            _ => {}
        }
        if self.time >= 0.49 {
            self.cycle += 1;
            self.change_state(State::Recovery);
        }
    }

    pub fn step(&mut self, mission: &Mission, px: f32, py: f32, allow_attack: bool) -> EnemyTick {
        let mut output = EnemyTick {
            shots: Vec::new(),
            bump: false,
            tell: false,
        };
        self.time += STEP;
        self.clock += STEP;
        self.flash = (self.flash - STEP).max(0.0);
        self.recoil = (self.recoil - STEP).max(0.0);
        let dx = px - self.x;
        if !self.is_alive() || dx.abs() > 540.0 {
            return output;
        }
        let stats = &TYPES[self.id];
        if stats.air {
            self.y = self.home_y + (self.clock * 3.4).sin() * 10.0;
        }
        if matches!(self.state, State::Alert | State::Recovery) && dx.abs() > 6.0 {
            self.dir = dx.signum();
        }
        match self.state {
            State::Patrol => {
                self.walk(self.dir * stats.speed * 0.48, mission.end);
                if dx.abs() < stats.range + 155.0 {
                    self.change_state(State::Alert);
                }
            }
            State::Alert => {
                if dx.abs() > stats.range + 165.0 {
                    self.change_state(State::Patrol);
                } else if dx.abs() > stats.range * 0.76 {
                    self.walk(self.dir * stats.speed, mission.end);
                } else if stats.air && dx.abs() < 105.0 {
                    self.walk(-self.dir * stats.speed * 0.6, mission.end);
                }
                if self.time > 0.36 && dx.abs() < stats.range && allow_attack {
                    self.prepare_attack(px, py, mission);
                    output.tell = self.kind.boss;
                }
            }
            State::Windup => {
                if self.time >= self.attack.tell {
                    self.change_state(State::Attack);
                }
            }
            State::Attack => self.perform_attack(mission, &mut output.shots),
            State::Recovery => {
                if self.time > if self.phase == 2 { 0.54 } else { 0.81 } {
                    self.change_state(State::Alert);
                }
            }
            State::PhaseChange => {
                if self.time >= 0.88 {
                    self.change_state(State::Alert);
                }
            }
            State::Wreck => {}
        }
        self.guarding = self.armor > 0 && matches!(self.state, State::Alert | State::Windup);
        output.bump = (px - self.x).abs() < self.kind.w * 0.44 + 9.0
            && (py - self.y).abs() < self.kind.h * 0.42 + 13.0;
        output
    }

    pub fn collides(&self, x: f32, y: f32) -> bool {
        self.is_alive()
            && (x - self.x).abs() <= self.kind.w * 0.47
            && (y - self.y).abs() <= self.kind.h * 0.47
    }

    pub fn hit(&mut self, amount: i16, source_x: f32, melee: bool) {
        if !self.is_alive() {
            return;
        }
        if self.guarding && (source_x - self.x) * self.dir > 0.0 {
            self.armor = (self.armor - if melee { 2 } else { 1 }).max(0);
            if !melee && self.armor > 0 {
                self.flash = 0.1;
                return;
            }
        }
        self.hp = (self.hp - amount).max(0);
        self.flash = 0.17;
        if self.hp == 0 {
            self.change_state(State::Wreck);
        } else if self.kind.boss && self.phase == 1 && self.hp <= self.max_hp / 2 {
            self.phase = 2;
            self.change_state(State::PhaseChange);
        } else if melee && self.state == State::Windup && !self.kind.boss {
            self.change_state(State::Recovery);
        }
    }
}
