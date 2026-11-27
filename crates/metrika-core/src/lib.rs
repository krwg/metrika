//! Pure stock helpers shared by the napi bridge and golden tests.
//! Dependencies stay permissive / GPL-compatible (serde is MIT/Apache-2.0).

/// Round-trip health check for the native addon.
pub fn ping() -> &'static str {
    "pong"
}

/// Match TypeScript `normalizeQty` in `src/main/stock.ts`:
/// finite number → clamp decimal places to 0..=6 → round half-away with EPSILON →
/// coerce `-0` to `0`.
pub fn normalize_qty(value: f64, decimal_places: i32) -> f64 {
    if !value.is_finite() {
        return 0.0;
    }
    let places = decimal_places.clamp(0, 6) as u32;
    let factor = 10f64.powi(places as i32);
    let rounded = ((value + f64::EPSILON) * factor).round() / factor;
    if rounded == 0.0 {
        0.0
    } else {
        rounded
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ping_ok() {
        assert_eq!(ping(), "pong");
    }

    #[test]
    fn normalize_basic() {
        assert_eq!(normalize_qty(1.2345, 2), 1.23);
        assert_eq!(normalize_qty(f64::NAN, 2), 0.0);
        assert_eq!(normalize_qty(-0.0, 0), 0.0);
        assert_eq!(normalize_qty(1.999, 0), 2.0);
    }
}
