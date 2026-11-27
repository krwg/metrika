use napi_derive::napi;

#[napi]
pub fn ping() -> String {
  metrika_core::ping().to_string()
}

#[napi]
pub fn normalize_qty(value: f64, decimal_places: Option<i32>) -> f64 {
  metrika_core::normalize_qty(value, decimal_places.unwrap_or(0))
}

#[napi]
pub fn engine_id() -> String {
  "rust".to_string()
}
