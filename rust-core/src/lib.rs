use wasm_bindgen::prelude::*;

/// Zero-GC Engine & Transmission Physics Step (v4.5 Engine Brake + RPM)
#[wasm_bindgen]
pub struct VehiclePhysicsState {
    pub rpm: f64,
    pub speed_kmh: f64,
    pub gear: u8,
    pub pitch_impulse: f64,
}

#[wasm_bindgen]
impl VehiclePhysicsState {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            rpm: 900.0,
            speed_kmh: 0.0,
            gear: 1,
            pitch_impulse: 0.0,
        }
    }

    /// Steps engine RPM, gear ratios, and engineBrakeDecelMs2 without JS heap allocations
    pub fn step(&mut self, dt: f64, throttle: f64, brake: f64, manual_mode: bool) {
        let gear_ratios = [0.0, 3.45, 2.15, 1.48, 1.12, 0.88, 0.72];
        let ratio = gear_ratios[self.gear.clamp(1, 6) as usize];

        let accel = throttle.clamp(0.0, 1.0) * 14.0 * ratio;
        let engine_brake_decel_ms2 = if throttle < 0.05 {
            1.8 * ratio * (self.rpm / 6500.0)
        } else {
            0.0
        };
        let total_decel = brake.clamp(0.0, 1.0) * 28.0 + engine_brake_decel_ms2;

        let speed_ms = (self.speed_kmh / 3.6 + (accel - total_decel) * dt).clamp(0.0, 68.0);
        self.speed_kmh = speed_ms * 3.6;

        let target_rpm = (900.0 + speed_ms * 115.0 * ratio).clamp(900.0, 7800.0);
        self.rpm += (target_rpm - self.rpm) * (dt * 8.0).min(1.0);
        self.pitch_impulse *= 0.88;

        if !manual_mode {
            if self.rpm > 6600.0 && self.gear < 6 {
                self.gear += 1;
                self.pitch_impulse = -0.04;
            } else if self.rpm < 1800.0 && self.gear > 1 && throttle > 0.2 {
                self.gear -= 1;
                self.pitch_impulse = 0.05;
            }
        }
    }

    pub fn shift_up(&mut self) {
        if self.gear < 6 {
            self.gear += 1;
            self.rpm = (self.rpm * 0.68).max(1100.0);
            self.pitch_impulse = -0.045;
        }
    }

    pub fn shift_down(&mut self) {
        if self.gear > 1 {
            self.gear -= 1;
            self.rpm = (self.rpm + 2000.0).min(7600.0);
            self.pitch_impulse = 0.055;
        }
    }
}

/// Evaluates forward obstacle clearance for the 96-vehicle NPC traffic AI
#[wasm_bindgen]
pub fn compute_avoidance_steer(
    self_x: f64,
    self_z: f64,
    obs_x: f64,
    obs_z: f64,
    forward_x: f64,
    forward_z: f64,
    lane_width: f64,
) -> f64 {
    let dx = obs_x - self_x;
    let dz = obs_z - self_z;
    let forward_dist = dx * forward_x + dz * forward_z;
    if forward_dist <= 0.0 || forward_dist > 28.0 {
        return 0.0;
    }
    let lateral = dx * (-forward_z) + dz * forward_x;
    if lateral.abs() > lane_width * 0.85 {
        return 0.0;
    }
    if lateral >= 0.0 { -1.0 } else { 1.0 }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn engine_brake_slows_vehicle() {
        let mut sim = VehiclePhysicsState::new();
        sim.speed_kmh = 72.0;
        sim.rpm = 5500.0;
        sim.step(0.1, 0.0, 0.0, true);
        assert!(sim.speed_kmh < 72.0);
    }

    #[test]
    fn avoidance_steers_away_from_obstacle() {
        let steer = compute_avoidance_steer(0.0, 0.0, 0.5, 10.0, 0.0, 1.0, 3.5);
        assert_ne!(steer, 0.0);
    }
}
