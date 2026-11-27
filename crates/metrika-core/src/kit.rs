use crate::qty::normalize_qty;

pub fn kit_component_demand_qty(quantity: f64, scrap_pct: f64, factor: f64) -> f64 {
  let base = quantity.max(0.0);
  let scrap = scrap_pct.clamp(0.0, 100.0);
  let mult = if factor > 0.0001 { factor } else { 0.0001 };
  normalize_qty(base * (1.0 + scrap / 100.0) * mult, 6)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn demand_with_scrap() {
    assert_eq!(kit_component_demand_qty(10.0, 10.0, 1.0), 11.0);
    assert_eq!(kit_component_demand_qty(2.0, 0.0, 1.5), 3.0);
  }
}
