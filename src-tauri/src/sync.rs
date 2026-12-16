use crate::{crypto, storage::*};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, BTreeSet},
    path::PathBuf,
};

pub type Tree = BTreeMap<String, String>;
pub type Changes = BTreeMap<String, Option<Vec<u8>>>;
pub struct Snapshot {
    pub head: String,
    pub files: Tree,
}
pub trait Remote {
    fn tree(&self) -> Result<Snapshot>;
    fn blob(&self, oid: &str) -> Result<Vec<u8>>;
    fn commit(&self, head: &str, changes: &Changes) -> Result<Snapshot>;
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Base {
    pub digest: String,
    pub oid: String,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Conflict {
    pub path: String,
    pub local: Option<String>,
    pub remote: Option<String>,
    pub oid: Option<String>,
}
#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct State {
    pub repo: String,
    pub encrypted: bool,
    pub key_id: String,
    pub base: BTreeMap<String, Base>,
    pub conflicts: BTreeMap<String, Conflict>,
    pub last_success: Option<String>,
}
impl State {
    pub fn load(s: &Store) -> Result<Self> {
        let p = s.device.join("sync-v1.json");
        if p.try_exists().map_err(|e| e.to_string())? {
            json_read(&p)
        } else {
            Ok(Self::default())
        }
    }
    pub fn save(&self, s: &Store) -> Result<()> {
        json_write(&s.device.join("sync-v1.json"), self)
    }
    pub fn bind(&mut self, repo: &str, key: Option<&[u8]>) -> Result<()> {
        let fingerprint = key.map(hash).unwrap_or_default();
        if !self.repo.is_empty()
            && (self.repo != repo || self.encrypted != key.is_some() || self.key_id != fingerprint)
        {
            return Err("Устройство привязано к другому репозиторию, режиму или ключу. Для эксперимента используйте отдельный профиль Windows.".into());
        }
        self.repo = repo.into();
        self.encrypted = key.is_some();
        self.key_id = fingerprint;
        Ok(())
    }
    pub fn pending(&self, s: &Store) -> Result<usize> {
        let files = s.scan()?;
        Ok(files
            .iter()
            .filter(|(p, b)| self.base.get(*p).is_none_or(|base| base.digest != hash(b)))
            .count()
            + self.base.keys().filter(|p| !files.contains_key(*p)).count())
    }
}
pub fn wire(path: &str, encrypted: bool) -> String {
    if encrypted {
        format!("realms-v1/sealed/{}.bin", hash(path.as_bytes()))
    } else {
        format!("realms-v1/plain/{path}")
    }
}
fn pack(path: &str, data: &[u8], key: Option<&[u8]>) -> Result<Vec<u8>> {
    if let Some(k) = key {
        let mut plain = path.as_bytes().to_vec();
        plain.push(0);
        plain.extend(data);
        crypto::seal(k, &plain, &wire(path, true))
    } else {
        Ok(data.to_vec())
    }
}
fn unpack(w: &str, bytes: Vec<u8>, key: Option<&[u8]>) -> Result<(String, Vec<u8>)> {
    let (path, data) = if let Some(k) = key {
        let plain = crypto::unseal(k, &bytes, w)?;
        let i = plain.iter().position(|b| *b == 0).ok_or("Нет пути")?;
        (
            String::from_utf8(plain[..i].to_vec()).map_err(|e| e.to_string())?,
            plain[i + 1..].to_vec(),
        )
    } else {
        (
            w.strip_prefix("realms-v1/plain/")
                .ok_or("Режим хранилища не совпадает")?
                .into(),
            bytes,
        )
    };
    if wire(&path, key.is_some()) != w {
        return Err("Путь зашифрованной записи не совпадает".into());
    }
    validate(&path, &data)?;
    Ok((path, data))
}
fn copy_file(s: &Store, digest: &str) -> PathBuf {
    s.device.join("conflict-copies").join(digest)
}
fn keep(s: &Store, bytes: Option<&Vec<u8>>) -> Result<Option<String>> {
    let Some(b) = bytes else { return Ok(None) };
    let digest = hash(b);
    atomic(&copy_file(s, &digest), b)?;
    Ok(Some(digest))
}
fn copy(s: &Store, digest: &Option<String>) -> Result<Option<Vec<u8>>> {
    digest
        .as_ref()
        .map(|d| {
            if d.len() != 64 || !d.bytes().all(|b| b.is_ascii_hexdigit()) {
                return Err("Повреждены метаданные конфликта".into());
            }
            let b = read(&copy_file(s, d))?;
            if hash(&b) != *d {
                return Err("Повреждена копия конфликта".into());
            }
            Ok(b)
        })
        .transpose()
}
pub fn conflict_view(s: &Store, c: &Conflict) -> Result<Value> {
    fn preview(path: &str, b: Option<Vec<u8>>) -> Result<Value> {
        match b {
            None => Ok(Value::Null),
            Some(b) if path.starts_with(PAGES) => view(&b),
            Some(b) => Ok(
                json!({"body":if path.ends_with(".json"){String::from_utf8_lossy(&b).into_owned()}else{format!("PNG · {} байт",b.len())}}),
            ),
        }
    }
    Ok(
        json!({"local":preview(&c.path,copy(s,&c.local)?)?,"remote":preview(&c.path,copy(s,&c.remote)?)?}),
    )
}
pub fn sync(s: &Store, state: &mut State, remote: &impl Remote, key: Option<&[u8]>) -> Result<()> {
    if state.repo.is_empty()
        || state.encrypted != key.is_some()
        || state.key_id != key.map(hash).unwrap_or_default()
    {
        return Err("Проверьте режим шифрования и ключ".into());
    }
    synchronize(s, state, remote, key, false)
}

pub fn enable_encryption(
    s: &Store,
    state: &mut State,
    remote: &impl Remote,
    key: &[u8],
) -> Result<()> {
    if state.repo.is_empty() || state.encrypted || !state.key_id.is_empty() || key.len() != 32 {
        return Err("Проверьте подключение и ключ шифрования".into());
    }
    synchronize(s, state, remote, Some(key), true)
}

fn synchronize(
    s: &Store,
    state: &mut State,
    remote: &impl Remote,
    key: Option<&[u8]>,
    upgrade: bool,
) -> Result<()> {
    let local = s.scan()?;
    let tree = remote.tree()?;
    // A second device (or a retry after a lost response) may already see sealed files.
    let converting = upgrade && tree.files.contains_key("realms-v1/plain/manifest.json");
    let read_key = if converting { None } else { key };
    let mut changes = Changes::new();
    let known: BTreeMap<_, _> = state
        .base
        .keys()
        .chain(local.keys())
        .map(|p| (wire(p, state.encrypted), p.clone()))
        .collect();
    let mut files = Tree::new();
    let mut downloads = Files::new();
    for (w, oid) in &tree.files {
        if !w.starts_with("realms-v1/") {
            continue;
        }
        let prefix = if read_key.is_some() {
            "realms-v1/sealed/"
        } else {
            "realms-v1/plain/"
        };
        if !w.starts_with(prefix) {
            if key.is_none() && w.starts_with("realms-v1/sealed/") {
                return Err("Хранилище зашифровано. Включите шифрование с тем же ключом.".into());
            }
            return Err("В репозитории обнаружен другой режим или неизвестный формат. Передача остановлена.".into());
        }
        if let Some(path) = known.get(w) {
            if !upgrade && state.base.get(path).is_some_and(|b| b.oid == *oid) {
                files.insert(path.clone(), oid.clone());
                continue;
            }
        }
        let (path, data) = unpack(w, remote.blob(oid)?, read_key)?;
        if converting {
            // Replace all plain files and include any pending edits in the same commit.
            changes.insert(w.clone(), None);
            changes.insert(wire(&path, true), Some(pack(&path, &data, key)?));
        }
        files.insert(path.clone(), oid.clone());
        downloads.insert(path, data);
    }
    if (!files.is_empty() || state.base.contains_key("manifest.json"))
        && !files.contains_key("manifest.json")
    {
        return Err("В удалённом хранилище отсутствует манифест".into());
    }
    let paths: BTreeSet<_> = local
        .keys()
        .chain(files.keys())
        .chain(state.base.keys())
        .cloned()
        .collect();
    let mut apply: Changes = Changes::new();
    let mut expected = BTreeMap::new();
    let mut conflicts = BTreeMap::new();
    for p in &paths {
        let before = state.base.get(p);
        let data = local.get(p);
        let digest = data.map(|b| hash(b));
        let oid = files.get(p);
        let lc = digest.as_deref() != before.map(|b| b.digest.as_str());
        let incoming = downloads.get(p);
        let incoming_digest = incoming.map(|b| hash(b));
        // A change in encryption alone is not a change to the document.
        let rc = if upgrade {
            incoming_digest.as_ref() != before.map(|b| &b.digest)
        } else {
            oid != before.map(|b| &b.oid)
        };
        if lc && rc && digest != incoming_digest {
            conflicts.insert(
                p.clone(),
                Conflict {
                    path: p.clone(),
                    local: keep(s, data)?,
                    remote: keep(s, incoming)?,
                    oid: oid.cloned(),
                },
            );
            continue;
        }
        if rc && !lc {
            apply.insert(p.clone(), incoming.cloned());
        }
        if lc && !rc {
            let name = wire(p, key.is_some());
            if converting && data.is_none() {
                changes.remove(&name);
            } else {
                changes.insert(name, data.map(|b| pack(p, b, key)).transpose()?);
            }
        }
        if let Some(d) = if rc { incoming_digest } else { digest } {
            expected.insert(p.clone(), d);
        }
    }
    // Conflicting originals are durable before the first local or remote mutation.
    state.conflicts = conflicts;
    state.save(s)?;
    let end = if changes.is_empty() {
        tree
    } else {
        remote.commit(&tree.head, &changes)?
    };
    if upgrade {
        for (path, conflict) in &mut state.conflicts {
            conflict.oid = end.files.get(&wire(path, true)).cloned();
        }
    }
    for (p, b) in apply {
        // Detect edits by an external editor while the network operation was running.
        let target = s.root.join(&p);
        let current = if target.try_exists().map_err(|e| e.to_string())? {
            Some(read(&target)?)
        } else {
            None
        };
        if current.as_ref() != local.get(&p) {
            return Err(
                "Локальный файл изменился во время синхронизации. Повторите попытку.".into(),
            );
        }
        s.apply(&p, b.as_deref())?;
    }
    for p in paths {
        if state.conflicts.contains_key(&p) {
            continue;
        }
        match expected.remove(&p) {
            Some(digest) => {
                let oid = end
                    .files
                    .get(&wire(&p, key.is_some()))
                    .ok_or("Не подтверждён удалённый файл")?
                    .clone();
                state.base.insert(p, Base { digest, oid });
            }
            None => {
                state.base.remove(&p);
            }
        }
    }
    if state.conflicts.is_empty() {
        state.last_success = Some(now());
    }
    if upgrade {
        state.encrypted = true;
        state.key_id = hash(key.ok_or("Введите ключ шифрования")?);
    }
    state.save(s)
}
pub fn resolve(s: &Store, state: &mut State, p: &str, choice: &str, merged: &str) -> Result<()> {
    let c = state.conflicts.get(p).ok_or("Конфликт не найден")?.clone();
    if !managed(p) {
        return Err("Некорректный путь".into());
    }
    let target = s.root.join(p);
    let local = if target.try_exists().map_err(|e| e.to_string())? {
        Some(read(&target)?)
    } else {
        None
    };
    if local.as_ref().map(|v| hash(v)) != c.local {
        return Err("Локальная версия изменилась. Повторите синхронизацию.".into());
    }
    let other = copy(s, &c.remote)?;
    match choice {
        "local" => {}
        "remote" => s.apply(p, other.as_deref())?,
        "both" if local.is_none() => s.apply(p, other.as_deref())?,
        "both" if other.is_none() => {}
        "both" if p.starts_with(PAGES) => {
            let (mut m, body) = page(other.as_ref().unwrap())?;
            m.id = new_id();
            m.title.push_str(" (удалённая копия)");
            m.touch()?;
            s.apply(&page_path(&m.id)?, Some(&markdown(&m, &body)?))?;
        }
        "merge" if p.starts_with(PAGES) => {
            let src = local
                .as_ref()
                .or(other.as_ref())
                .ok_or("Обе версии удалены")?;
            let (mut m, _) = page(src)?;
            m.touch()?;
            s.apply(p, Some(&markdown(&m, merged)?))?;
        }
        _ => return Err("Для этого типа файла выберите локальную или удалённую версию".into()),
    }
    if let (Some(digest), Some(oid)) = (c.remote, c.oid) {
        state.base.insert(p.into(), Base { digest, oid });
    } else {
        state.base.remove(p);
    }
    state.conflicts.remove(p);
    state.save(s)
}
pub fn historical(w: &str, b: Vec<u8>, key: Option<&[u8]>) -> Result<Value> {
    let (_, bytes) = unpack(w, b, key)?;
    view(&bytes)
}
pub fn check_manifest(w: &str, b: Vec<u8>, key: Option<&[u8]>) -> Result<()> {
    let (p, _) = unpack(w, b, key)?;
    if p == "manifest.json" {
        Ok(())
    } else {
        Err("Некорректный манифест".into())
    }
}
