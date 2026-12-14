fn main() {
    let manifest =
        tauri_build::AppManifest::new().commands(&["open_companion", "activate_hall", "library"]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("Не удалось подготовить ресурсы Tauri");
}
