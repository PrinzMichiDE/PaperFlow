use std::sync::Arc;
use tokio::sync::broadcast;
use tracing::{Subscriber, Event, Level};
use tracing_subscriber::layer::Context;
use tracing_subscriber::Layer;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LogMessage {
    pub timestamp: String,
    pub level: String,
    pub message: String,
    pub metadata: Option<serde_json::Value>,
}

pub struct AppLogger {
    tx: broadcast::Sender<LogMessage>,
}

impl AppLogger {
    pub fn new() -> (Self, broadcast::Receiver<LogMessage>) {
        let (tx, rx) = broadcast::channel(1000);
        (Self { tx }, rx)
    }

    pub fn log(&self, level: &str, message: &str) {
        let log_msg = LogMessage {
            timestamp: chrono::Utc::now().to_rfc3339(),
            level: level.to_string(),
            message: message.to_string(),
            metadata: None,
        };

        let _ = self.tx.send(log_msg);
    }
}

pub struct LogLayer {
    logger: Arc<AppLogger>,
}

impl LogLayer {
    pub fn new(logger: Arc<AppLogger>) -> Self {
        Self { logger }
    }
}

impl<S: Subscriber> Layer<S> for LogLayer {
    fn on_event(&self, event: &Event<'_>, _ctx: Context<'_, S>) {
        let level = match *event.metadata().level() {
            Level::ERROR => "error",
            Level::WARN => "warn",
            Level::INFO => "info",
            Level::DEBUG => "debug",
            Level::TRACE => "trace",
            _ => "info",
        };

        let message = format!("{:?}", event);
        self.logger.log(level, &message);
    }
}
