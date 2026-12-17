use crate::furniture::{self, Place, CASES, SHELVES};
use chrono::Utc;
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeMap,
    fs::{self, File, OpenOptions},
    io::Write,
    path::{Path, PathBuf},
};
use uuid::Uuid;

pub type Result<T> = std::result::Result<T, String>;
pub type Files = BTreeMap<String, Vec<u8>>;
pub const BOOKS: &str = "knowledge/grimoires";
pub const PAGES: &str = "knowledge/pages";
pub const LIMIT: usize = 4 * 1024 * 1024;
pub fn now() -> String {
    Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}
pub fn new_id() -> String {
    Uuid::new_v4().to_string()
}
pub fn id(s: &str) -> Result<&str> {
    if Uuid::parse_str(s).is_ok_and(|u| u.to_string() == s) {
        Ok(s)
    } else {
        Err("Некорректный UUID".into())
    }
}
pub fn hash(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
pub fn json_read<T: DeserializeOwned>(path: &Path) -> Result<T> {
    serde_json::from_slice(&read(path)?).map_err(err)
}
pub fn json_write(path: &Path, value: &impl Serialize) -> Result<()> {
    atomic(path, &serde_json::to_vec_pretty(value).map_err(err)?)
}
pub fn read(path: &Path) -> Result<Vec<u8>> {
    if fs::metadata(path).map_err(err)?.len() > (LIMIT * 6) as u64 {
        return Err(format!("Слишком большой файл: {}", path.display()));
    }
    fs::read(path).map_err(err)
}
pub fn atomic(path: &Path, bytes: &[u8]) -> Result<()> {
    let parent = path.parent().ok_or("Нет каталога")?;
    fs::create_dir_all(parent).map_err(err)?;
    let tmp = parent.join(format!(".{}.tmp", new_id()));
    let result = (|| {
        let mut file = OpenOptions::new().create_new(true).write(true).open(&tmp)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&tmp, path)
    })();
    if result.is_err() {
        let _ = fs::remove_file(tmp);
    }
    result.map_err(err)
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Meta {
    pub schema_version: u32,
    pub id: String,
    pub title: String,
    pub created_at: String,
    pub updated_at: String,
    pub revision: u64,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub grimoire_id: Option<String>,
    #[serde(default)]
    pub parent_id: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub links: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub place: Option<Place>,
}
impl Meta {
    pub fn new(title: &str, book: Option<String>) -> Result<Self> {
        Self::with_title(title, book, false)
    }
    pub fn with_title(title: &str, book: Option<String>, unnamed_shelf: bool) -> Result<Self> {
        if !(unnamed_shelf && title.trim().is_empty()) {
            check_title(title)?;
        }
        Ok(Self {
            schema_version: 1,
            id: new_id(),
            title: title.trim().to_owned(),
            created_at: now(),
            updated_at: now(),
            revision: 1,
            grimoire_id: book,
            parent_id: None,
            tags: vec![],
            links: vec![],
            place: None,
        })
    }
    fn check(&self, is_shelf: bool) -> Result<()> {
        id(&self.id)?;
        if !(is_shelf && self.title.is_empty()) {
            check_title(&self.title)?;
        }
        if let Some(book) = &self.grimoire_id {
            id(book)?;
        }
        if let Some(parent) = &self.parent_id {
            id(parent)?;
        }
        if !(self.schema_version == 1
            || matches!(self.schema_version, 2 | 3) && self.place.is_some())
            || self.revision == 0
        {
            return Err("Неподдерживаемая версия записи".into());
        }
        for link in &self.links {
            id(link)?;
        }
        for date in [&self.created_at, &self.updated_at] {
            chrono::DateTime::parse_from_rfc3339(date).map_err(err)?;
        }
        Ok(())
    }
    pub fn touch(&mut self) -> Result<()> {
        self.revision = self.revision.checked_add(1).ok_or("Переполнение версии")?;
        self.updated_at = now();
        Ok(())
    }
}
fn check_title(title: &str) -> Result<()> {
    if title.trim().is_empty() || title.len() > 1024 {
        Err("Введите название длиной до 1024 байт".into())
    } else {
        Ok(())
    }
}

// Front matter uses YAML's JSON-compatible scalars and flow collections.
// Reject unrecognised syntax rather than overwriting external metadata.
pub fn markdown(meta: &Meta, body: &str) -> Result<Vec<u8>> {
    let obj = serde_json::to_value(meta).map_err(err)?;
    let mut out = String::from("---\n");
    for (key, value) in obj.as_object().ok_or("Метаданные")? {
        out.push_str(&format!("{key}: {value}\n"));
    }
    out.push_str("---\n");
    out.push_str(body);
    Ok(out.into_bytes())
}
pub fn page(bytes: &[u8]) -> Result<(Meta, String)> {
    let text = std::str::from_utf8(bytes)
        .map_err(err)?
        .replace("\r\n", "\n");
    let header = text
        .strip_prefix("---\n")
        .ok_or("Отсутствуют метаданные страницы")?;
    let (front, body) = header
        .split_once("\n---\n")
        .ok_or("Не завершены метаданные")?;
    let mut fields = serde_json::Map::new();
    let mut lines = front.lines().peekable();
    while let Some(line) = lines.next() {
        let (key, value) = line.split_once(':').ok_or("Неверная строка YAML")?;
        if fields.contains_key(key) {
            return Err("Повторяющееся поле YAML".into());
        }
        let value = value.trim();
        let parsed = if key == "tags" && value.is_empty() {
            let mut tags = vec![];
            while let Some(next) = lines.next_if(|s| s.starts_with("  - ")) {
                tags.push(yaml_value(&next[4..])?);
            }
            Value::Array(tags)
        } else {
            yaml_value(value)?
        };
        fields.insert(key.to_string(), parsed);
    }
    let meta: Meta = serde_json::from_value(Value::Object(fields)).map_err(err)?;
    meta.check(false)?;
    Ok((meta, body.to_string()))
}
fn yaml_value(s: &str) -> Result<Value> {
    if let Ok(v) = serde_json::from_str(s) {
        return Ok(v);
    }
    if !s.is_empty()
        && !s.starts_with(['!', '&', '*', '|', '>', '[', '{', '"', '\''])
        && !s.contains(" #")
    {
        Ok(json!(s))
    } else {
        Err("Неподдерживаемый синтаксис YAML".into())
    }
}
pub fn managed(path: &str) -> bool {
    if path == "manifest.json" {
        return true;
    }
    let Some((dir, name)) = path.rsplit_once('/') else {
        return false;
    };
    let Some((stem, ext)) = name.rsplit_once('.') else {
        return false;
    };
    id(stem).is_ok()
        && matches!(
            (dir, ext),
            (PAGES, "md")
                | (BOOKS, "json")
                | (CASES, "json")
                | (SHELVES, "json")
                | ("attachments", "png")
        )
}
const MANIFEST: &[u8] = b"{\"schemaVersion\":1,\"format\":\"realms-of-mastery\"}\n";
pub fn validate(path: &str, bytes: &[u8]) -> Result<()> {
    if !managed(path) || bytes.len() > LIMIT {
        return Err(format!("Недопустимый файл: {path}"));
    }
    if path == "manifest.json" {
        if serde_json::from_slice::<Value>(bytes).ok() != serde_json::from_slice(MANIFEST).ok() {
            return Err("Неизвестный манифест".into());
        }
        return Ok(());
    }
    if path.starts_with("attachments/") {
        if !bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
            return Err("Ожидался PNG".into());
        }
        return Ok(());
    }
    let is_page = path.starts_with(PAGES);
    let meta: Meta = if is_page {
        page(bytes)?.0
    } else {
        serde_json::from_slice(bytes).map_err(err)?
    };
    meta.check(furniture::directory(path)? == SHELVES)?;
    furniture::check(furniture::directory(path)?, meta.place.as_ref())?;
    if Path::new(path).file_stem().and_then(|s| s.to_str()) != Some(&meta.id)
        || is_page != meta.grimoire_id.is_some()
    {
        return Err("Метаданные не соответствуют имени файла".into());
    }
    Ok(())
}
pub struct Store {
    pub root: PathBuf,
    pub device: PathBuf,
    _lock: File,
}
impl Store {
    pub fn open(parent: &Path) -> Result<Self> {
        let root = parent.join("realms-of-mastery-data");
        let device = parent.join("device");
        fs::create_dir_all(&device).map_err(err)?;
        let lock = OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(device.join("storage.lock"))
            .map_err(err)?;
        lock.try_lock()
            .map_err(|_| "Хранилище занято. Повторите операцию.".to_string())?;
        for dir in [CASES, SHELVES, BOOKS, PAGES, "attachments"] {
            fs::create_dir_all(root.join(dir)).map_err(err)?;
        }
        let manifest = root.join("manifest.json");
        if !manifest.try_exists().map_err(err)? {
            atomic(&manifest, MANIFEST)?;
        } else {
            validate("manifest.json", &read(&manifest)?)?;
        }
        Ok(Self {
            root,
            device,
            _lock: lock,
        })
    }
    pub fn scan(&self) -> Result<Files> {
        let mut out = Files::new();
        out.insert(
            "manifest.json".into(),
            read(&self.root.join("manifest.json"))?,
        );
        for dir in [CASES, SHELVES, BOOKS, PAGES, "attachments"] {
            for item in fs::read_dir(self.root.join(dir)).map_err(err)? {
                let item = item.map_err(err)?;
                let name = item.file_name().into_string().map_err(|_| "Имя файла")?;
                let path = format!("{dir}/{name}");
                if !managed(&path) {
                    continue;
                }
                if !item.file_type().map_err(err)?.is_file() {
                    return Err(format!("Ожидался обычный файл: {path}"));
                }
                let bytes = read(&item.path())?;
                validate(&path, &bytes).map_err(|e| format!("{path}: {e}"))?;
                out.insert(path, bytes);
            }
        }
        Ok(out)
    }
    pub fn apply(&self, path: &str, bytes: Option<&[u8]>) -> Result<()> {
        if !managed(path) || path == "manifest.json" && bytes.is_none() {
            return Err("Недопустимое изменение".into());
        }
        let target = self.root.join(path);
        if let Some(data) = bytes {
            validate(path, data)?;
        }
        if target.try_exists().map_err(err)? {
            let old = read(&target)?;
            if bytes == Some(old.as_slice()) {
                return Ok(());
            }
            if path.starts_with(BOOKS) || path.starts_with(CASES) || path.starts_with(SHELVES) {
                atomic(
                    &self
                        .device
                        .join("metadata-history")
                        .join(path)
                        .with_extension("")
                        .join(format!("{}.json", hash(&old))),
                    &old,
                )?;
            }
            if path.starts_with(PAGES) {
                let (meta, _) = page(&old)?;
                let history = self
                    .device
                    .join("history")
                    .join(&meta.id)
                    .join(format!("{}.md", hash(&old)));
                atomic(&history, &old)?;
                if bytes.is_none() {
                    atomic(
                        &self.device.join("trash").join(format!("{}.md", meta.id)),
                        &old,
                    )?;
                }
            }
        } else if bytes.is_none() {
            return Ok(());
        }
        match bytes {
            Some(data) => atomic(&target, data),
            None => fs::remove_file(target).map_err(err),
        }
    }
    pub fn snapshot(&self) -> Result<Value> {
        let mut cases = vec![];
        let mut shelves = vec![];
        let mut legacy = vec![];
        let mut upgrades = vec![];
        let mut books = vec![];
        let mut pages = vec![];
        for (path, bytes) in self.scan()? {
            if path.starts_with(BOOKS) || path.starts_with(CASES) || path.starts_with(SHELVES) {
                let mut m: Value = serde_json::from_slice(&bytes).map_err(err)?;
                if m["schemaVersion"].as_u64().is_some_and(|v| v < 3) && !m["place"].is_null() {
                    upgrades.push((path.clone(), bytes.clone()));
                }
                m["etag"] = json!(hash(&bytes));
                if path.starts_with(CASES) {
                    cases.push(m);
                } else if path.starts_with(SHELVES) {
                    shelves.push(m);
                } else {
                    if m["place"].is_null() {
                        legacy.push((
                            m["id"].as_str().ok_or("Нет UUID")?.to_owned(),
                            bytes.clone(),
                        ));
                    }
                    books.push(m);
                }
            }
            if path.starts_with(PAGES) {
                let (meta, body) = page(&bytes)?;
                let mut summary = json!(meta);
                summary["words"] = json!(furniture::words(&body));
                pages.push(summary);
            }
        }
        if !legacy.is_empty() {
            furniture::migrate(self, &legacy)?;
            return self.snapshot();
        }
        if !upgrades.is_empty() {
            furniture::upgrade(self, &upgrades)?;
            return self.snapshot();
        }
        let mut trash = vec![];
        for bytes in documents(&self.device.join("trash"))? {
            let (m, _) = page(&bytes)?;
            if !self.root.join(page_path(&m.id)?).exists() {
                trash.push(m);
            }
        }
        Ok(
            json!({"cases":cases,"shelves":shelves,"books":books,"pages":pages,"trash":trash,"root":self.root}),
        )
    }
    pub fn create(&self, title: &str, book: Option<String>) -> Result<Value> {
        self.create_in_section(title, book, None)
    }
    pub fn create_in_section(
        &self,
        title: &str,
        book: Option<String>,
        parent: Option<&str>,
    ) -> Result<Value> {
        self.create_with_body(title, book, parent, "")
    }
    pub fn create_with_body(
        &self,
        title: &str,
        book: Option<String>,
        parent: Option<&str>,
        body: &str,
    ) -> Result<Value> {
        if let Some(g) = &book {
            let owner: Meta = json_read(&self.root.join(book_path(g)?))?;
            if owner.place.as_ref().is_some_and(|p| p.trashed_pages.is_some()) {
                return Err("Сначала восстановите книгу из корзины".into());
            }
            if owner
                .place
                .and_then(|p| p.appearance)
                .is_some_and(|a| a.form == "volumes")
            {
                return Err("Выберите отдельный том".into());
            }
        }
        let mut m = Meta::new(title, book)?;
        if let Some(key) = parent {
            let (section, _) = page(&read(&self.root.join(page_path(key)?))?)?;
            if m.grimoire_id.is_none() || section.grimoire_id != m.grimoire_id {
                return Err("Раздел принадлежит другой книге".into());
            }
            m.parent_id = Some(key.to_owned());
        }
        let (path, bytes) = if m.grimoire_id.is_some() {
            (page_path(&m.id)?, markdown(&m, body)?)
        } else {
            (
                book_path(&m.id)?,
                serde_json::to_vec_pretty(&m).map_err(err)?,
            )
        };
        self.apply(&path, Some(&bytes))?;
        Ok(json!(m))
    }
    pub fn load(&self, key: &str) -> Result<Value> {
        let path = page_path(key)?;
        let bytes = read(&self.root.join(&path))?;
        validate(&path, &bytes)?;
        view(&bytes)
    }
    pub fn save(&self, key: &str, etag: &str, title: &str, body: &str) -> Result<Value> {
        let path = page_path(key)?;
        let old = self.checked(&path, etag)?;
        let (mut meta, _) = page(&old)?;
        check_title(title)?;
        meta.title = title.trim().into();
        meta.touch()?;
        let bytes = markdown(&meta, body)?;
        self.apply(&path, Some(&bytes))?;
        view(&bytes)
    }
    pub fn toggle_link(&self, key: &str, etag: &str, other: &str) -> Result<Value> {
        let path = page_path(key)?;
        let (mut meta, body) = page(&self.checked(&path, etag)?)?;
        if meta.links.iter().any(|link| link == other) {
            meta.links.retain(|link| link != other);
        } else {
            let (target, _) = page(&read(&self.root.join(page_path(other)?))?)?;
            if key == other || target.grimoire_id != meta.grimoire_id {
                return Err("Выберите другую запись этого гримуара".into());
            }
            meta.links.push(other.to_owned());
        }
        meta.touch()?;
        let bytes = markdown(&meta, &body)?;
        self.apply(&path, Some(&bytes))?;
        view(&bytes)
    }
    pub fn checked(&self, path: &str, expected: &str) -> Result<Vec<u8>> {
        let old = read(&self.root.join(path))?;
        if hash(&old) != expected {
            return Err("Файл изменён в другом окне или редакторе. Скопируйте черновик и откройте актуальную версию.".into());
        }
        Ok(old)
    }
    pub fn rename_book(&self, key: &str, etag: &str, title: &str) -> Result<()> {
        let path = book_path(key)?;
        let mut meta: Meta = serde_json::from_slice(&self.checked(&path, etag)?).map_err(err)?;
        check_title(title)?;
        meta.title = title.trim().into();
        meta.touch()?;
        self.apply(&path, Some(&serde_json::to_vec_pretty(&meta).map_err(err)?))
    }
    pub fn history(&self, key: &str) -> Result<Vec<Value>> {
        let mut versions = documents(&self.device.join("history").join(id(key)?))?
            .iter()
            .map(|b| view(b))
            .collect::<Result<Vec<_>>>()?;
        versions.sort_by(|a, b| {
            b["meta"]["updatedAt"]
                .as_str()
                .cmp(&a["meta"]["updatedAt"].as_str())
        });
        Ok(versions)
    }
    pub fn undelete(&self, key: &str) -> Result<()> {
        let path = page_path(key)?;
        if self.root.join(&path).exists() {
            return Err("Страница уже существует".into());
        }
        let bytes = read(&self.device.join("trash").join(format!("{key}.md")))?;
        let (mut m, body) = page(&bytes)?;
        m.touch()?;
        self.apply(&path, Some(&markdown(&m, &body)?))
    }
}
pub fn view(bytes: &[u8]) -> Result<Value> {
    let (meta, body) = page(bytes)?;
    Ok(json!({"meta":meta,"words":furniture::words(&body),"body":body,"etag":hash(bytes)}))
}
pub fn page_path(key: &str) -> Result<String> {
    Ok(format!("{PAGES}/{}.md", id(key)?))
}
pub fn book_path(key: &str) -> Result<String> {
    Ok(format!("{BOOKS}/{}.json", id(key)?))
}
fn documents(dir: &Path) -> Result<Vec<Vec<u8>>> {
    if !dir.try_exists().map_err(err)? {
        return Ok(vec![]);
    }
    fs::read_dir(dir)
        .map_err(err)?
        .filter_map(|e| match e {
            Ok(i) if i.path().extension().is_some_and(|x| x == "md") => Some(read(&i.path())),
            Ok(_) => None,
            Err(e) => Some(Err(err(e))),
        })
        .collect()
}
