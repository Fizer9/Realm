#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
mod crypto;
mod domain;
mod furniture;
mod github;
mod library;
mod storage;
#[cfg(test)]
mod storage_tests;
mod sync;

#[tauri::command]
async fn open_companion(window: WebviewWindow) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Окно недоступно".into());
    }
    let app = window.app_handle();
    if let Some(spirit) = app.get_webview_window("companion") {
        spirit
            .show()
            .and_then(|_| spirit.set_focus())
            .map_err(|e| e.to_string())?;
    } else {
        WebviewWindowBuilder::new(
            app,
            "companion",
            WebviewUrl::App("index.html?window=companion".into()),
        )
        .title("Огненный элементаль")
        .inner_size(112.0, 104.0)
        .resizable(false)
        .decorations(false)
        .transparent(true)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .shadow(false)
        .always_on_top(true)
        .build()
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn activate_hall(window: WebviewWindow) -> Result<(), String> {
    if window.label() != "companion" {
        return Err("Окно недоступно".into());
    }
    let main = window.get_webview_window("main").ok_or("Зал закрыт")?;
    main.unminimize()
        .and_then(|_| main.show())
        .and_then(|_| main.set_focus())
        .and_then(|_| main.emit("realm-open-hall", ()))
        .map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            open_companion,
            activate_hall,
            library::library
        ])
        .on_window_event(|window, event| {
            if window.label() == "main" && matches!(event, tauri::WindowEvent::Destroyed) {
                window.app_handle().exit(0);
            }
        })
        .run(tauri::generate_context!())
        .expect("Не удалось запустить обитель");
}
