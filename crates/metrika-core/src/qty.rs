pub fn normalize_qty(value: f64, decimal_places: i32) -> f64 {
  if !value.is_finite() {
    return 0.0;
  }
  let places = decimal_places.clamp(0, 6);
  let factor = 10f64.powi(places);
  let rounded = ((value + f64::EPSILON) * factor).round() / factor;
  if rounded == 0.0 {
    0.0
  } else {
    rounded
  }
}

pub fn normalize_lot_id(lot_id: Option<i64>) -> i64 {
  match lot_id {
    Some(n) if n > 0 => n,
    _ => 0,
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn normalize_basic() {
    assert_eq!(normalize_qty(1.2345, 2), 1.23);
    assert_eq!(normalize_qty(f64::NAN, 2), 0.0);
    assert_eq!(normalize_qty(-0.0, 0), 0.0);
    assert_eq!(normalize_qty(1.999, 0), 2.0);
  }
}
