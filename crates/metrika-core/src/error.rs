use thiserror::Error;

#[derive(Debug, Error)]
pub enum CoreError {
  #[error("{0}")]
  Message(String),
  #[error(transparent)]
  Db(#[from] rusqlite::Error),
}

pub type Result<T> = std::result::Result<T, CoreError>;

impl CoreError {
  pub fn msg(text: impl Into<String>) -> Self {
    CoreError::Message(text.into())
  }
}
