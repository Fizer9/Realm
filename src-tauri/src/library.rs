use crate::{crypto, github::Github, storage::*, sync};
use serde_json::{json, Value};
use tauri::Manager;

fn field<'a>(v: &'a Value, name: &str) -> Result<&'a str> {
    v[name]
        .as_str()
        .ok_or_else(|| format!("Отсутствует поле {name}"))
}
pub fn run(s: &Store, op: &str, v: &Value) -> Result<Value> {
    let get = |k| field(v, k);
    match op {
        "list" => s.snapshot(),
        "furniture" => crate::furniture::change(s, v),
        "book" => s.create(get("title")?, None),
        "newPage" => s.create_with_body(
            get("title")?,
            Some(get("book")?.into()),
            v["parent"].as_str(),
            v["body"].as_str().unwrap_or(""),
        ),
        "toggleLink" => s.toggle_link(get("id")?, get("etag")?, get("target")?),
        "open" => s.load(get("id")?),
        "save" => s.save(get("id")?, get("etag")?, get("title")?, get("body")?),
        "renameBook" => {
            s.rename_book(get("id")?, get("etag")?, get("title")?)?;
            Ok(Value::Null)
        }
        "delete" => {
            let p = page_path(get("id")?)?;
            s.checked(&p, get("etag")?)?;
            s.apply(&p, None)?;
            Ok(Value::Null)
        }
        "undelete" => {
            s.undelete(get("id")?)?;
            Ok(Value::Null)
        }
        "history" => Ok(s.history(get("id")?)?.into()),
        "attach" => {
            let bytes = crypto::decode(get("data")?)?;
            let path = format!("attachments/{}.png", new_id());
            s.apply(&path, Some(&bytes))?;
            Ok(json!(format!("../../{path}")))
        }
        "image" => {
            let p = get("src")?
                .strip_prefix("../../attachments/")
                .ok_or("Некорректная ссылка")?;
            let path = format!("attachments/{p}");
            if !managed(&path) {
                return Err("Некорректное вложение".into());
            }
            Ok(json!(crypto::encode(&read(&s.root.join(path))?)))
        }
        "newKey" => Ok(json!(crypto::encode(&crypto::random::<32>()?))),
        "status" => {
            let state = sync::State::load(s)?;
            let settings = s.device.join("connection.json");
            let repo = if settings.try_exists().map_err(|e| e.to_string())? {
                json_read::<String>(&settings)?
            } else {
                String::new()
            };
            Ok(
                json!({"repo":repo,"bound":!state.repo.is_empty(),"encrypted":state.encrypted,"pending":state.pending(s)?,"lastSuccess":state.last_success,"conflicts":state.conflicts.keys().collect::<Vec<_>>(),"root":s.root}),
            )
        }
        "conflict" => {
            let state = sync::State::load(s)?;
            sync::conflict_view(s, state.conflicts.get(get("path")?).ok_or("Нет конфликта")?)
        }
        "resolve" => {
            let mut state = sync::State::load(s)?;
            sync::resolve(
                s,
                &mut state,
                get("path")?,
                get("choice")?,
                v["body"].as_str().unwrap_or(""),
            )?;
            Ok(Value::Null)
        }
        "connect" | "sync" | "enableEncryption" | "remoteHistory" | "remoteVersion" => {
            let repository = get("repo")?;
            let gh = Github::connect(repository, get("token")?)?;
            let key = if v["encrypted"] == true {
                let k = crypto::decode(get("key")?)?;
                if k.len() != 32 {
                    return Err("Ожидается 256-битный ключ".into());
                }
                Some(k)
            } else {
                None
            };
            let mut state = sync::State::load(s)?;
            if op != "connect" && state.repo.is_empty() {
                return Err("Сначала подключите репозиторий".into());
            }
            if op == "enableEncryption" {
                let key = key.as_deref().ok_or("Введите ключ шифрования")?;
                state.bind(&gh.identity, None)?;
                sync::enable_encryption(s, &mut state, &gh, key)?;
                return Ok(Value::Null);
            }
            state.bind(&gh.identity, key.as_deref())?;
            match op {
                "connect" => {
                    use sync::Remote;
                    let snap = gh.tree()?;
                    let w = sync::wire("manifest.json", key.is_some());
                    let managed = snap.files.keys().any(|p| p.starts_with("realms-v1/"));
                    if managed {
                        let blob = gh.blob(
                            snap.files
                                .get(&w)
                                .ok_or("Несовместимый режим или отсутствует манифест")?,
                        )?;
                        sync::check_manifest(&w, blob, key.as_deref())?;
                    }
                    state.save(s)?;
                    json_write(&s.device.join("connection.json"), &repository)?;
                    Ok(Value::Null)
                }
                "sync" => {
                    sync::sync(s, &mut state, &gh, key.as_deref())?;
                    Ok(Value::Null)
                }
                "remoteHistory" => {
                    gh.history(&sync::wire(&page_path(get("id")?)?, state.encrypted))
                }
                _ => {
                    let w = sync::wire(&page_path(get("id")?)?, state.encrypted);
                    sync::historical(&w, gh.at(&w, get("commit")?)?, key.as_deref())
                }
            }
        }
        _ => Err("Неизвестная операция".into()),
    }
}
#[tauri::command]
pub async fn library(window: tauri::WebviewWindow, op: String, args: Value) -> Result<Value> {
    if window.label() != "main" {
        return Err("Команда доступна только в главном окне".into());
    }
    let path = if cfg!(debug_assertions)
        && window.app_handle().config().identifier == "local.realm.archmage.storage-smoke"
    {
        let root = std::env::temp_dir().join("local.realm.archmage.storage-smoke");
        match std::env::var("REALM_SMOKE_PROFILE") {
            Ok(run) => std::env::current_exe()
                .map_err(|e| e.to_string())?
                .parent()
                .ok_or("Нет каталога тестовой сборки")?
                .join("local.realm.archmage.storage-smoke")
                .join(id(&run)?),
            Err(_) => root,
        }
    } else {
        window
            .app_handle()
            .path()
            .app_data_dir()
            .map_err(|e| e.to_string())?
    };
    tauri::async_runtime::spawn_blocking(move || {
        static DISK: std::sync::Mutex<()> = std::sync::Mutex::new(());
        let _guard = DISK
            .lock()
            .map_err(|_| "Перезапустите приложение после сбоя хранилища")?;
        run(&Store::open(&path)?, &op, &args)
    })
    .await
    .map_err(|e| e.to_string())?
}
