// The desktop app is a thin shell around the web build of apps/mobile.
// Native features (system notifications, tray, global Quick add shortcut) are added here in milestone M4.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running RE:SET");
}
