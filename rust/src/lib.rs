mod enemy;
mod game;

use game::Game;
use serde::Deserialize;
use std::cell::RefCell;

pub const FLOOR: f32 = 303.0;
pub const WIDTH: f32 = 640.0;
pub const STEP: f32 = 1.0 / 60.0;

#[derive(Deserialize)]
struct Campaign {
    stages: Vec<Mission>,
}

#[derive(Deserialize)]
pub struct Mission {
    end: f32,
    platforms: Vec<[f32; 3]>,
    drones: Vec<(f32, f32, usize)>,
    relays: Vec<f32>,
    rescue: Vec<[f32; 2]>,
    pickups: Vec<(f32, f32, usize)>,
}

impl Mission {
    fn landing_height(&self, x: f32, from_y: f32) -> f32 {
        self.platforms
            .iter()
            .filter(|[left, width, top]| {
                x + 8.0 >= *left && x - 8.0 <= left + width && from_y <= top + 1.0
            })
            .map(|row| row[2])
            .fold(FLOOR, f32::min)
    }
}

thread_local! {
    static GAME: RefCell<Option<Game>> = const { RefCell::new(None) };
    static FRAME: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static MAP: Campaign = serde_json::from_str(include_str!("../../assets/missions.json"))
        .expect("checked mission data");
}

fn export_frame(game: &Game) {
    FRAME.with(|buffer| {
        let mut buffer = buffer.borrow_mut();
        buffer.clear();
        serde_json::to_writer(&mut *buffer, game).expect("game frame can be serialized");
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn start_game(hero: u32, mission: u32, score: u32) {
    MAP.with(|map| {
        let mission = (mission as usize).min(map.stages.len() - 1);
        let game = Game::new(hero.min(5), mission, score, &map.stages[mission]);
        export_frame(&game);
        GAME.with(|cell| *cell.borrow_mut() = Some(game));
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn advance_game(steps: u32, held: u32, pressed: u32) {
    GAME.with(|cell| {
        let mut active = cell.borrow_mut();
        let Some(game) = active.as_mut() else { return };
        game.events.clear();
        MAP.with(|map| {
            for step in 0..steps.min(6) {
                game.step(
                    &map.stages[game.mission],
                    held,
                    if step == 0 { pressed } else { 0 },
                );
            }
        });
        export_frame(game);
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn frame_pointer() -> *const u8 {
    FRAME.with(|buffer| buffer.borrow().as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn frame_length() -> u32 {
    FRAME.with(|buffer| buffer.borrow().len() as u32)
}
