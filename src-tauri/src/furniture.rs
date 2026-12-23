use crate::storage::*;
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{path::Path, sync::LazyLock};

pub const CASES: &str = "knowledge/bookcases";
pub const SHELVES: &str = "knowledge/shelves";
const FIRST_CASE: &str = "5ea51999-d48f-47ab-a91d-000000000001";
const FIRST_SHELF: &str = "5ea51999-d48f-47ab-a91d-000000000002";

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Place {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub trashed_pages: Option<std::collections::BTreeMap<String, u64>>,
    pub parent: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub size: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub volume_number: Option<u32>,
    pub order: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub theme: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub appearance: Option<Appearance>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Treatment {
    material: String,
    finish: String,
    relief: String,
    strength: u8,
    wear: u8,
    corners: String,
    frame: String,
    bands: String,
}

impl Treatment {
    fn valid(&self) -> bool {
        matches!(
            self.material.as_str(),
            "leather" | "cloth" | "vellum" | "suede" | "lacquer"
        ) && matches!(
            self.finish.as_str(),
            "classic" | "ink" | "gold" | "silver" | "bronze" | "copper"
        ) && matches!(self.relief.as_str(), "raised" | "flat" | "pressed")
            && self.strength <= 100
            && self.wear <= 100
            && [&self.corners, &self.frame, &self.bands]
                .iter()
                .all(|v| matches!(v.as_str(), "auto" | "show" | "hide"))
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Lettering {
    font: String,
    weight: String,
    size: u8,
    spacing: i8,
    align: String,
    direction: String,
    colour: String,
    symbol_size: u8,
    position: String,
    show_title: bool,
    show_symbol: bool,
    show_decorations: bool,
}

fn color(s: &str) -> bool {
    s.len() == 7 && s.starts_with('#') && s[1..].bytes().all(|c| c.is_ascii_hexdigit())
}

impl Lettering {
    fn valid(&self) -> bool {
        matches!(
            self.font.as_str(),
            "auto" | "georgia" | "times" | "sans" | "mono" | "italic"
        ) && matches!(self.weight.as_str(), "auto" | "normal" | "bold")
            && matches!(self.align.as_str(), "start" | "center" | "end")
            && matches!(self.direction.as_str(), "horizontal" | "up" | "down")
            && matches!(self.position.as_str(), "auto" | "before" | "after")
            && (self.colour == "auto" || color(&self.colour))
            && (75..=130).contains(&self.size)
            && (-3..=15).contains(&self.spacing)
            && (60..=150).contains(&self.symbol_size)
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Artwork {
    jpeg: String,
    zoom: u16,
    x: u8,
    y: u8,
}

impl Artwork {
    fn valid(&self) -> bool {
        const LIMIT: usize = 64 * 1024;
        if !(100..=300).contains(&self.zoom)
            || self.x > 100
            || self.y > 100
            || self.jpeg.len() > LIMIT.div_ceil(3) * 4
        {
            return false;
        }
        let Ok(raw) = crate::crypto::decode(&self.jpeg) else {
            return false;
        };
        if raw.len() > LIMIT || !raw.starts_with(&[255, 216]) || !raw.ends_with(&[255, 217]) {
            return false;
        }
        // Same JPEG frame bounds as src/storage/artwork.ts.
        let word = |i: usize| u16::from_be_bytes([raw[i], raw[i + 1]]) as usize;
        let mut i = 2;
        while i + 4 <= raw.len() {
            let size = word(i + 2);
            if raw[i] != 255 || size < 2 || i + 2 + size > raw.len() - 2 {
                return false;
            }
            match raw[i + 1] {
                0xc0 | 0xc2 => {
                    return size >= 11
                        && (1..=512).contains(&word(i + 5))
                        && (1..=512).contains(&word(i + 7));
                }
                0xda | 0xd9 => return false,
                _ => i += size + 2,
            }
        }
        false
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Appearance {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub artwork: Option<Artwork>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub layout: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub border: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cover_type: Option<Lettering>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub spine_type: Option<Lettering>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub author: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subtitle: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub treatment: Option<Treatment>,
    pub form: String,
    pub height: String,
    pub thickness: String,
    pub manual_width: u8,
    pub binding: String,
    pub trim: String,
    pub style: String,
    pub symbol: String,
    pub element: String,
    pub description: String,
}
impl Default for Appearance {
    fn default() -> Self {
        Self {
            treatment: None,
            artwork: None,
            layout: None,
            border: None,
            cover_type: None,
            spine_type: None,
            author: None,
            subtitle: None,
            form: "grimoire".into(),
            height: "normal".into(),
            thickness: "auto".into(),
            manual_width: 38,
            binding: "#315b62".into(),
            trim: "#dfc588".into(),
            style: "bands".into(),
            symbol: "✧".into(),
            element: "astral".into(),
            description: String::new(),
        }
    }
}
pub fn check(dir: &str, place: Option<&Place>) -> Result<()> {
    let Some(p) = place else {
        return if dir == BOOKS || dir == PAGES {
            Ok(())
        } else {
            Err("Нет размещения".into())
        };
    };
    if let Some(pages) = &p.trashed_pages {
        if dir != BOOKS || p.appearance.as_ref().is_some_and(|a| a.form == "volumes") {
            return Err("В корзину можно переместить только отдельную книгу".into());
        }
        for (page, revision) in pages {
            id(page)?;
            if *revision == 0 {
                return Err("Некорректная версия страницы".into());
            }
        }
    }
    if dir == PAGES
        || p.parent.is_some() != (dir != CASES)
        || p.order.is_empty()
        || p.order.len() > 4096
        || !p
            .order
            .bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
        || p.order.ends_with('0')
    {
        return Err("Некорректная позиция".into());
    }
    if let Some(parent) = &p.parent {
        id(parent)?;
    }
    if dir == CASES
        && !matches!(
            p.theme.as_deref(),
            Some("walnut" | "ebony" | "birch" | "astral")
        )
    {
        return Err("Неизвестный материал шкафа".into());
    }
    if p.size
        .as_deref()
        .is_some_and(|size| dir != CASES || !matches!(size, "compact" | "regular" | "large"))
    {
        return Err("Неизвестный размер шкафа".into());
    }
    let volume = p.appearance.as_ref().is_some_and(|a| a.form == "volume");
    if volume != p.volume_number.is_some() || p.volume_number == Some(0) {
        return Err("Неверный номер тома".into());
    }
    if dir == BOOKS {
        let a = p.appearance.as_ref().ok_or("Нет оформления книги")?;
        if !matches!(
            a.form.as_str(),
            "scroll" | "book" | "grimoire" | "volumes" | "volume"
        ) || !matches!(a.height.as_str(), "pocket" | "normal" | "large" | "tall")
            || !matches!(a.thickness.as_str(), "auto" | "manual")
            || !(16..=80).contains(&a.manual_width)
            || !color(&a.binding)
            || !color(&a.trim)
            || !matches!(a.style.as_str(), "bands" | "filigree" | "plain")
            || !matches!(
                a.element.as_str(),
                "astral" | "fire" | "nature" | "ice" | "none"
            )
            || a.treatment.as_ref().is_some_and(|t| !t.valid())
            || a.artwork.as_ref().is_some_and(|image| !image.valid())
            || !matches!(
                a.layout.as_deref(),
                None | Some("classic" | "grimoire" | "minimal" | "royal" | "illustrated" | "manuscript")
            )
            || !matches!(a.border.as_deref(), None | Some("auto" | "single" | "double" | "dotted"))
            || a.cover_type.as_ref().is_some_and(|t| !t.valid())
            || a.spine_type.as_ref().is_some_and(|t| !t.valid())
            || a.author.as_ref().is_some_and(|s| s.chars().count() > 160)
            || a.subtitle.as_ref().is_some_and(|s| s.chars().count() > 160)
            || a.description.len() > 8192
            || a.symbol.chars().count() > 4
        {
            return Err("Некорректные параметры переплёта".into());
        }
    }
    Ok(())
}
fn path(dir: &str, key: &str) -> Result<String> {
    Ok(format!("{dir}/{}.json", id(key)?))
}
fn result(s: &Store, dir: &str, meta: &Meta) -> Result<Value> {
    let mut value = json!(meta);
    value["etag"] = json!(hash(&read(&s.root.join(path(dir, &meta.id)?))?));
    Ok(value)
}
fn write(s: &Store, dir: &str, m: &Meta) -> Result<()> {
    s.apply(
        &path(dir, &m.id)?,
        Some(&serde_json::to_vec_pretty(m).map_err(|e| e.to_string())?),
    )
}
fn starter(s: &Store, dir: &str, key: &str, title: &str, parent: Option<&str>) -> Result<()> {
    if s.root
        .join(path(dir, key)?)
        .try_exists()
        .map_err(|e| e.to_string())?
    {
        return Ok(());
    }
    let mut m = Meta::new(title, None)?;
    m.id = key.into();
    m.schema_version = 2;
    m.created_at = "2026-01-01T00:00:00.000Z".into();
    m.updated_at = m.created_at.clone();
    m.place = Some(Place {
        parent: parent.map(str::to_owned),
        size: None,
        volume_number: None,
        trashed_pages: None,
        order: "8".into(),
        theme: (dir == CASES).then(|| "walnut".into()),
        appearance: None,
    });
    write(s, dir, &m)
}
// The book JSON is the only existing file changed by the migration.
pub fn migrate(s: &Store, old: &[(String, Vec<u8>)]) -> Result<()> {
    if old.is_empty() {
        return Ok(());
    }
    for (key, bytes) in old {
        let backup =
            s.device
                .join("backups/living-v1")
                .join(format!("{}-{}.json", id(key)?, hash(bytes)));
        if !backup.try_exists().map_err(|e| e.to_string())? {
            atomic(&backup, bytes)?;
        }
        if read(&backup)? != *bytes {
            return Err("Резервная копия не прошла проверку".into());
        }
    }
    starter(s, CASES, FIRST_CASE, "Личная библиотека", None)?;
    starter(s, SHELVES, FIRST_SHELF, "Первые записи", Some(FIRST_CASE))?;
    for (key, bytes) in old {
        let mut m: Meta = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
        m.place = Some(Place {
            parent: Some(FIRST_SHELF.into()),
            size: None,
            volume_number: None,
            trashed_pages: None,
            order: format!("8{}8", key.replace('-', "")),
            theme: None,
            appearance: Some(Appearance::default()),
        });
        m.schema_version = 2;
        m.revision = m.revision.checked_add(1).ok_or("Переполнение версии")?;
        s.checked(&book_path(key)?, &hash(bytes))?;
        write(s, BOOKS, &m)?;
    }
    Ok(())
}
// Derive the same group UUID on every device, including after an interrupted migration.
fn split_collection(s: &Store, original: &Meta) -> Result<Meta> {
    let digest = hash(format!("realm/volume-collection/{}", original.id).as_bytes());
    let mut group = original.clone();
    group.id = format!(
        "{}-{}-5{}-8{}-{}",
        &digest[..8],
        &digest[8..12],
        &digest[13..16],
        &digest[17..20],
        &digest[20..32]
    );
    group.schema_version = 3;
    let group_path = s.root.join(book_path(&group.id)?);
    if group_path.try_exists().map_err(|e| e.to_string())? {
        let found: Meta = json_read(&group_path)?;
        if found
            .place
            .as_ref()
            .and_then(|p| p.appearance.as_ref())
            .is_none_or(|a| a.form != "volumes")
        {
            return Err("Идентификатор собрания занят".into());
        }
        group = found;
    } else {
        write(s, BOOKS, &group)?;
    }
    let mut volume = original.clone();
    volume.schema_version = 3;
    let p = volume.place.as_mut().ok_or("Нет размещения")?;
    p.parent = Some(group.id.clone());
    p.order = "8".into();
    p.volume_number = Some(1);
    p.appearance.as_mut().ok_or("Нет оформления")?.form = "volume".into();
    write(s, BOOKS, &volume)?;
    Ok(group)
}

pub fn upgrade(s: &Store, pending: &[(String, Vec<u8>)]) -> Result<()> {
    for (path, bytes) in pending {
        let backup = s
            .device
            .join("backups/living-v2")
            .join(path)
            .with_extension(format!("{}.json", hash(bytes)));
        if !backup.try_exists().map_err(|e| e.to_string())? {
            atomic(&backup, bytes)?;
        }
        if read(&backup)? != *bytes {
            return Err("Не удалось проверить резервную копию".into());
        }
    }
    for (path, bytes) in pending {
        s.checked(path, &hash(bytes))?;
        let mut meta: Meta = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
        meta.schema_version = 3;
        let place = meta.place.as_mut().ok_or("Нет размещения")?;
        if path.starts_with(CASES) {
            place.size.get_or_insert_with(|| "regular".into());
        }
        if place
            .appearance
            .as_ref()
            .is_some_and(|a| a.form == "volumes")
        {
            split_collection(s, &meta)?;
        } else {
            write(s, directory(path)?, &meta)?;
        }
    }
    Ok(())
}

pub fn change(s: &Store, v: &Value) -> Result<Value> {
    let field = |k: &str| v[k].as_str().ok_or_else(|| format!("Нет поля {k}"));
    let dir = match field("kind")? {
        "case" => CASES,
        "shelf" => SHELVES,
        "book" => BOOKS,
        _ => return Err("Неизвестный предмет".into()),
    };
    let edit = v["id"].as_str();
    let mut m = if let Some(key) = edit {
        let bytes = s.checked(&path(dir, key)?, field("etag")?)?;
        serde_json::from_slice::<Meta>(&bytes).map_err(|e| e.to_string())?
    } else {
        Meta::with_title(field("title")?, None, dir == SHELVES)?
    };
    if v["remove"] == true {
        let key = edit.ok_or("Нужен существующий предмет")?;
        if dir == BOOKS {
            return Err("Удаление книги целиком недоступно".into());
        }
        let children = if dir == CASES { SHELVES } else { BOOKS };
        for item in std::fs::read_dir(s.root.join(children)).map_err(|e| e.to_string())? {
            let p = item.map_err(|e| e.to_string())?.path();
            if p.extension() == Some(std::ffi::OsStr::new("json"))
                && json_read::<Meta>(&p)?
                    .place
                    .filter(|p| p.trashed_pages.is_none())
                    .and_then(|p| p.parent)
                    .as_deref()
                    == Some(key)
            {
                return Err("Сначала переместите содержимое в другое место".into());
            }
        }
        s.apply(&path(dir, key)?, None)?;
        return Ok(Value::Null);
    }
    let mut place: Place = serde_json::from_value(v["place"].clone()).map_err(|e| e.to_string())?;
    if dir == CASES {
        place.size.get_or_insert_with(|| "regular".into());
    }
    check(dir, Some(&place))?;
    let form = place.appearance.as_ref().map(|a| a.form.as_str());
    let old_form = m
        .place
        .as_ref()
        .and_then(|p| p.appearance.as_ref())
        .map(|a| a.form.as_str());
    if edit.is_some() {
        crate::domain::check_form_change(old_form, form)?;
    }
    if let Some(parent) = &place.parent {
        let container = if form == Some("volume") {
            let group: Meta = json_read(&s.root.join(book_path(parent)?))?;
            if group
                .place
                .and_then(|p| p.appearance)
                .is_none_or(|a| a.form != "volumes")
                || edit.is_some()
                    && m.place.as_ref().and_then(|p| p.parent.as_ref()) != Some(parent)
            {
                return Err("Тому требуется родительское собрание".into());
            }
            BOOKS
        } else if dir == BOOKS {
            SHELVES
        } else {
            CASES
        };
        if !s.root.join(path(container, parent)?).is_file() {
            return Err("Место назначения больше не существует".into());
        }
    }
    if edit.is_none() {
        if let Some(request) = v["createId"].as_str() {
            m.id = id(request)?.into();
            let target = s.root.join(path(dir, request)?);
            if target.try_exists().map_err(|e| e.to_string())? {
                let existing: Meta = json_read(&target)?;
                if existing.title != field("title")?.trim()
                    || existing.place.as_ref().and_then(|p| p.parent.as_ref())
                        != place.parent.as_ref()
                {
                    return Err("Этот идентификатор уже занят".into());
                }
                return result(s, dir, &existing);
            }
        }
    }
    let converting = edit.is_some() && old_form != Some("volumes") && form == Some("volumes");
    m.title = field("title")?.trim().into();
    m.place = Some(place);
    m.schema_version = 3;
    if edit.is_some() {
        m.touch()?;
    }
    if converting {
        let group = split_collection(s, &m)?;
        return result(s, dir, &group);
    }
    write(s, dir, &m)?;
    result(s, dir, &m)
}

pub fn words(body: &str) -> usize {
    static MARKUP: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r"(?m)!\[(?:\\.|[^\]])*\]\([^\n]*?\)|\]\([^)\n]*\)|</?[a-zA-Z][^>\n]*>|^\s*\d+[.)]\s+|(?m:^\s*`{3,}[^\n]*)").unwrap()
    });
    static WORD: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r"[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[-’'][\p{L}\p{N}]+)*").unwrap()
    });
    WORD.find_iter(&MARKUP.replace_all(body, " ")).count()
}
pub fn directory(path: &str) -> Result<&str> {
    Path::new(path)
        .parent()
        .and_then(|p| p.to_str())
        .ok_or_else(|| "Нет каталога".into())
}
