#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{WebviewUrl, WebviewWindowBuilder};

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let url = "https://nodus-official.pages.dev/customer.html"
                .parse()
                .expect("valid NODUS workspace URL");
            WebviewWindowBuilder::new(app, "nodus-workspace", WebviewUrl::External(url))
                .title("NODUS — Sales Operations")
                .inner_size(1440.0, 920.0)
                .min_inner_size(960.0, 640.0)
                .resizable(true)
                .on_navigation(|url| url.host_str() == Some("nodus-official.pages.dev"))
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("NODUS desktop runtime failed");
}
