use notify::{Watcher, RecommendedWatcher, RecursiveMode, Event, EventKind};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{Receiver, Sender};
use tokio::sync::mpsc as tokio_mpsc;
use tracing::{info, warn, error};

pub struct FileWatcher {
    watcher: Option<RecommendedWatcher>,
    watch_path: PathBuf,
    event_tx: Option<tokio_mpsc::UnboundedSender<FileEvent>>,
}

#[derive(Debug, Clone)]
pub struct FileEvent {
    pub path: PathBuf,
    pub kind: FileEventKind,
}

#[derive(Debug, Clone)]
pub enum FileEventKind {
    Created,
    Modified,
    Removed,
}

impl FileWatcher {
    pub fn new(watch_path: impl AsRef<Path>) -> Self {
        Self {
            watcher: None,
            watch_path: watch_path.as_ref().to_path_buf(),
            event_tx: None,
        }
    }

    pub async fn start(
        &mut self,
        event_tx: tokio_mpsc::UnboundedSender<FileEvent>,
    ) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        self.event_tx = Some(event_tx.clone());

        let (tx, rx) = std::sync::mpsc::channel();
        let watch_path = self.watch_path.clone();

        // Create watcher
        let mut watcher = notify::recommended_watcher(move |result: Result<Event, notify::Error>| {
            match result {
                Ok(event) => {
                    if let Err(e) = tx.send(event) {
                        error!("Error sending file event: {}", e);
                    }
                }
                Err(e) => {
                    error!("File watcher error: {}", e);
                }
            }
        })?;

        // Watch the directory
        watcher.watch(&watch_path, RecursiveMode::Recursive)?;
        self.watcher = Some(watcher);

        info!("File watcher started for: {:?}", watch_path);

        // Spawn task to process events
        let event_tx_clone = event_tx.clone();
        tokio::spawn(async move {
            Self::process_events(rx, event_tx_clone).await;
        });

        Ok(())
    }

    async fn process_events(
        rx: Receiver<Event>,
        event_tx: tokio_mpsc::UnboundedSender<FileEvent>,
    ) {
        while let Ok(event) = rx.recv() {
            match event.kind {
                EventKind::Create(_) => {
                    for path in event.paths {
                        if Self::is_pdf_file(&path) {
                            info!("PDF file created: {:?}", path);
                            if let Err(e) = event_tx.send(FileEvent {
                                path,
                                kind: FileEventKind::Created,
                            }) {
                                warn!("Error sending file event: {}", e);
                            }
                        }
                    }
                }
                EventKind::Modify(_) => {
                    for path in event.paths {
                        if Self::is_pdf_file(&path) {
                            info!("PDF file modified: {:?}", path);
                            if let Err(e) = event_tx.send(FileEvent {
                                path,
                                kind: FileEventKind::Modified,
                            }) {
                                warn!("Error sending file event: {}", e);
                            }
                        }
                    }
                }
                EventKind::Remove(_) => {
                    for path in event.paths {
                        if Self::is_pdf_file(&path) {
                            info!("PDF file removed: {:?}", path);
                            if let Err(e) = event_tx.send(FileEvent {
                                path,
                                kind: FileEventKind::Removed,
                            }) {
                                warn!("Error sending file event: {}", e);
                            }
                        }
                    }
                }
                _ => {}
            }
        }
    }

    fn is_pdf_file(path: &Path) -> bool {
        path.extension()
            .and_then(|ext| ext.to_str())
            .map(|ext| ext.eq_ignore_ascii_case("pdf"))
            .unwrap_or(false)
    }

    pub fn stop(&mut self) {
        self.watcher = None;
        self.event_tx = None;
        info!("File watcher stopped");
    }

    pub fn is_watching(&self) -> bool {
        self.watcher.is_some()
    }
}
