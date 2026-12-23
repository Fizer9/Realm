use crate::{crypto, library::run, storage::*, sync::*};
use serde_json::{json, Value};
use std::{
    cell::{Cell, RefCell},
    fs,
    path::PathBuf,
};
struct Sandbox(PathBuf);
impl Sandbox {
    fn new() -> Self {
        Self(std::env::temp_dir().join(format!("realm-storage-test-{}", new_id())))
    }
    fn open(&self) -> Store {
        Store::open(&self.0).unwrap()
    }
}
impl Drop for Sandbox {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
fn setup(s: &Store) -> (String, String) {
    let b = s.create("Исследования", None).unwrap().id();
    let p = s.create("Основы REST API", Some(b.clone())).unwrap().id();
    (b, p)
}
trait EntityId {
    fn id(&self) -> String;
}
impl EntityId for Value {
    fn id(&self) -> String {
        self["id"].as_str().unwrap().to_owned()
    }
}
fn save(s: &Store, p: &str, body: &str) {
    let e = s.load(p).unwrap();
    s.save(p, e["etag"].as_str().unwrap(), "Русский заголовок", body)
        .unwrap();
}
fn remove(s: &Store, p: &str) {
    let e = s.load(p).unwrap();
    run(s, "delete", &json!({"id":p,"etag":e["etag"]})).unwrap();
}

#[test]
fn shared_page_contract() {
    let cases: Vec<Value> =
        serde_json::from_str(include_str!("../../tests/page-contract.json")).unwrap();
    let temp = Sandbox::new();
    let store = temp.open();
    let (book, source) = setup(&store);
    let (_, foreign) = setup(&store);
    let same = store.create("Same", Some(book.clone())).unwrap().id();
    let deleted = store.create("Deleted", Some(book.clone())).unwrap().id();
    remove(&store, &deleted);
    let targets = json!({
        "sameBook":same, "otherBook":foreign, "deleted":deleted, "missing":new_id(), "self":source
    });
    for case in cases {
        let target = &targets[case["target"].as_str().unwrap()];
        let args = json!({"book":book, "title":"Child", "parent":target});
        let child = run(&store, "newPage", &args);
        assert_eq!(child.is_ok(), case["parent"], "{case}");
        if let Ok(page) = child {
            assert_eq!(page["parentId"], *target);
        }
        let entry = store.load(&source).unwrap();
        let link = json!({"id":source, "etag":entry["etag"], "target":target});
        let linked = run(&store, "toggleLink", &link);
        assert_eq!(linked.is_ok(), case["link"], "{case}");
    }
}

#[test]
fn restart_rename_history_trash_attachment_and_stale_write() {
    let temp = Sandbox::new();
    let s = temp.open();
    assert!(Store::open(&temp.0).is_err());
    let (book, p) = setup(&s);
    let e = s.load(&p).unwrap();
    let b = &s.snapshot().unwrap()["books"][0];
    s.rename_book(&book, b["etag"].as_str().unwrap(), "Мой гримуар")
        .unwrap();
    save(&s, &p, "# Знания\n\n**Курсив и жирный**");
    assert!(s
        .save(&p, e["etag"].as_str().unwrap(), "Старое", "потеря")
        .is_err());
    let png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+i6QAAAABJRU5ErkJggg==";
    let attachment = run(&s, "attach", &json!({"data":png})).unwrap();
    let body = format!("![Звезда]({})", attachment.as_str().unwrap());
    save(&s, &p, &body);
    drop(s);
    let s = temp.open();
    assert_eq!(s.load(&p).unwrap()["body"], body);
    assert_eq!(run(&s, "image", &json!({"src":attachment})).unwrap(), png);
    assert_eq!(s.snapshot().unwrap()["books"][0]["title"], "Мой гримуар");
    let h = s.history(&p).unwrap();
    assert!(h
        .iter()
        .any(|v| v["body"].as_str().unwrap().contains("Знания")));
    save(&s, &p, h[0]["body"].as_str().unwrap());
    remove(&s, &p);
    assert_eq!(s.snapshot().unwrap()["trash"][0]["id"], p);
    s.undelete(&p).unwrap();
    assert!(s.load(&p).unwrap()["meta"]["revision"].as_u64().unwrap() >= 4);
}
#[test]
fn invalid_files_are_preserved_and_external_edits_detected() {
    let tmp = Sandbox::new();
    let s = tmp.open();
    let (_, p) = setup(&s);
    let path = page_path(&p).unwrap();
    let before = read(&s.root.join(&path)).unwrap();
    assert!(s.apply(&path, Some(b"invalid")).is_err());
    assert_eq!(read(&s.root.join(&path)).unwrap(), before);
    assert!(!managed("../../outside"));
    assert!(page_path("../anything").is_err());
    atomic(&s.root.join(&path), b"invalid").unwrap();
    assert!(s.snapshot().is_err());
    assert_eq!(read(&s.root.join(path)).unwrap(), b"invalid");
}
#[test]
fn gcm_authenticates_nonce_context_ciphertext_and_key() {
    let key = crypto::random::<32>().unwrap();
    let bytes = "Секретный заголовок".as_bytes();
    let enc = crypto::seal(&key, bytes, "page").unwrap();
    assert_ne!(enc, crypto::seal(&key, bytes, "page").unwrap());
    assert_eq!(crypto::unseal(&key, &enc, "page").unwrap(), bytes);
    assert!(crypto::unseal(&[0; 32], &enc, "page").is_err());
    assert!(crypto::unseal(&key, &enc, "other").is_err());
    for i in [0, 6, 20, 33] {
        let mut bad = enc.clone();
        bad[i] ^= 1;
        assert!(crypto::unseal(&key, &bad, "page").is_err());
    }
}
#[derive(Default)]
struct Fake {
    files: RefCell<Files>,
    head: Cell<usize>,
    fail: Cell<bool>,
    reads: Cell<usize>,
    writes: Cell<usize>,
}
impl Remote for Fake {
    fn tree(&self) -> Result<Snapshot> {
        Ok(Snapshot {
            head: self.head.get().to_string(),
            files: self
                .files
                .borrow()
                .iter()
                .map(|(p, b)| (p.clone(), hash(b)))
                .collect(),
        })
    }
    fn blob(&self, oid: &str) -> Result<Vec<u8>> {
        self.reads.set(self.reads.get() + 1);
        self.files
            .borrow()
            .values()
            .find(|b| hash(b) == oid)
            .cloned()
            .ok_or("unknown".into())
    }
    fn commit(&self, head: &str, changes: &Changes) -> Result<Snapshot> {
        if self.fail.get() || head != self.head.get().to_string() {
            return Err("offline or stale".into());
        }
        self.writes.set(self.writes.get() + changes.len());
        for (p, b) in changes {
            if let Some(bytes) = b {
                self.files.borrow_mut().insert(p.clone(), bytes.clone());
            } else {
                self.files.borrow_mut().remove(p);
            }
        }
        self.head.set(self.head.get() + 1);
        self.tree()
    }
}
fn roundtrip(key: Option<&[u8]>) {
    let ta = Sandbox::new();
    let tb = Sandbox::new();
    let a = ta.open();
    let b = tb.open();
    let (_, p) = setup(&a);
    let path = page_path(&p).unwrap();
    let remote = Fake::default();
    let mut sa = State::default();
    let mut sb = State::default();
    sa.bind("spike", key).unwrap();
    sb.bind("spike", key).unwrap();
    save(&a, &p, "первая версия");
    sync(&a, &mut sa, &remote, key).unwrap();
    sync(&b, &mut sb, &remote, key).unwrap();
    assert_eq!(b.load(&p).unwrap()["body"], "первая версия");
    if key.is_some() {
        for (p, v) in remote.files.borrow().iter() {
            assert!(p.contains("/sealed/"));
            assert!(!String::from_utf8_lossy(v).contains("версия"));
        }
    }
    let reads = remote.reads.get();
    let writes = remote.writes.get();
    sync(&b, &mut sb, &remote, key).unwrap();
    assert_eq!(remote.reads.get(), reads);
    assert_eq!(remote.writes.get(), writes);
    save(&a, &p, "изменение А");
    save(&b, &p, "изменение Б");
    remote.fail.set(true);
    assert!(sync(&a, &mut sa, &remote, key).is_err());
    remote.fail.set(false);
    sync(&a, &mut sa, &remote, key).unwrap();
    assert_eq!(remote.writes.get(), writes + 1);
    sync(&b, &mut sb, &remote, key).unwrap();
    let c = conflict_view(&b, &sb.conflicts[&path]).unwrap();
    assert_eq!(c["local"]["body"], "изменение Б");
    assert_eq!(c["remote"]["body"], "изменение А");
    resolve(&b, &mut sb, &path, "both", "").unwrap();
    sync(&b, &mut sb, &remote, key).unwrap();
    sync(&a, &mut sa, &remote, key).unwrap();
    assert_eq!(a.snapshot().unwrap()["pages"].as_array().unwrap().len(), 2);
    save(&a, &p, "после расхождения");
    remove(&b, &p);
    sync(&b, &mut sb, &remote, key).unwrap();
    sync(&a, &mut sa, &remote, key).unwrap();
    let c = conflict_view(&a, &sa.conflicts[&path]).unwrap();
    assert_eq!(c["remote"], Value::Null);
    assert!(c["local"]["body"].is_string());
    resolve(&a, &mut sa, &path, "merge", "Объединённый текст").unwrap();
    sync(&a, &mut sa, &remote, key).unwrap();
    sync(&b, &mut sb, &remote, key).unwrap();
    assert_eq!(b.load(&p).unwrap()["body"], "Объединённый текст");
    remove(&a, &p);
    sync(&a, &mut sa, &remote, key).unwrap();
    sync(&b, &mut sb, &remote, key).unwrap();
    assert!(b.load(&p).is_err());
    b.undelete(&p).unwrap();
    sync(&b, &mut sb, &remote, key).unwrap();
    sync(&a, &mut sa, &remote, key).unwrap();
    assert!(a.load(&p).is_ok());
    assert_eq!(State::load(&a).unwrap().pending(&a).unwrap(), 0);
}
#[test]
fn two_devices_plain() {
    roundtrip(None)
}
#[test]
fn two_devices_encrypted() {
    roundtrip(Some(&[7; 32]))
}

#[test]
fn upgrade_encryption_in_place_and_join_with_offline_edits() {
    let ta = Sandbox::new();
    let tb = Sandbox::new();
    let a = ta.open();
    let b = tb.open();
    let (book, p) = setup(&a);
    let q = a.create("Вторая", Some(book.clone())).unwrap().id();
    let deleted = a.create("Удалить", Some(book)).unwrap().id();
    let remote = Fake::default();
    let mut sa = State::default();
    let mut sb = State::default();
    sa.bind("repo", None).unwrap();
    sb.bind("repo", None).unwrap();
    sync(&a, &mut sa, &remote, None).unwrap();
    sync(&b, &mut sb, &remote, None).unwrap();
    let original = remote.files.borrow().clone();
    save(&a, &p, "pending private text");
    remove(&a, &deleted);
    save(&b, &q, "offline changes");
    let key = [41; 32];
    remote.fail.set(true);
    assert!(enable_encryption(&a, &mut sa, &remote, &key).is_err());
    assert_eq!(*remote.files.borrow(), original);
    assert!(!State::load(&a).unwrap().encrypted);
    remote.fail.set(false);
    enable_encryption(&a, &mut sa, &remote, &key).unwrap();
    assert_eq!(remote.head.get(), 2);
    assert_eq!(remote.files.borrow().len(), original.len() - 1);
    assert!(remote.files.borrow().iter().all(|(p, b)| {
        p.starts_with("realms-v1/sealed/") && b.starts_with(b"RMG1")
    }));
    assert!(State::load(&a).unwrap().encrypted);
    assert_eq!(sa.pending(&a).unwrap(), 0);
    assert!(enable_encryption(&a, &mut sa, &remote, &key).is_err());
    assert!(sync(&b, &mut sb, &remote, None).is_err());
    assert!(enable_encryption(&b, &mut sb, &remote, &[42; 32]).is_err());
    assert_eq!(remote.head.get(), 2);
    enable_encryption(&b, &mut sb, &remote, &key).unwrap();
    assert!(sb.conflicts.is_empty());
    assert_eq!(b.load(&p).unwrap()["body"], "pending private text");
    assert!(b.load(&deleted).is_err());
    sync(&a, &mut sa, &remote, Some(&key)).unwrap();
    assert_eq!(a.load(&q).unwrap()["body"], "offline changes");
    assert_eq!(remote.head.get(), 3);
}

#[test]
fn migration_preserves_conflict_copies_and_rejects_mixed_trees() {
    let ta = Sandbox::new();
    let tb = Sandbox::new();
    let a = ta.open();
    let b = tb.open();
    let (_, p) = setup(&a);
    let remote = Fake::default();
    let mut sa = State::default();
    let mut sb = State::default();
    sa.bind("repo", None).unwrap();
    sb.bind("repo", None).unwrap();
    sync(&a, &mut sa, &remote, None).unwrap();
    sync(&b, &mut sb, &remote, None).unwrap();
    save(&a, &p, "from A");
    save(&b, &p, "from B");
    sync(&a, &mut sa, &remote, None).unwrap();
    let key = [22; 32];
    let stray = wire("manifest.json", true);
    remote.files.borrow_mut().insert(stray.clone(), vec![0]);
    assert!(enable_encryption(&b, &mut sb, &remote, &key).is_err());
    assert_eq!(remote.head.get(), 2);
    remote.files.borrow_mut().remove(&stray);
    enable_encryption(&b, &mut sb, &remote, &key).unwrap();
    let path = page_path(&p).unwrap();
    let c = conflict_view(&b, &sb.conflicts[&path]).unwrap();
    assert_eq!(c["local"]["body"], "from B");
    assert_eq!(c["remote"]["body"], "from A");
    resolve(&b, &mut sb, &path, "local", "").unwrap();
    sync(&b, &mut sb, &remote, Some(&key)).unwrap();
    assert!(sb.conflicts.is_empty());
    enable_encryption(&a, &mut sa, &remote, &key).unwrap();
    assert_eq!(a.load(&p).unwrap()["body"], "from B");
}

#[test]
fn living_migrates_once_and_backs_up_exact_bytes() {
    let tmp = Sandbox::new();
    let s = tmp.open();
    let (book, p) = setup(&s);
    let path = book_path(&book).unwrap();
    let old = read(&s.root.join(&path)).unwrap();
    save(&s,&p,"# Звёздный путь\n\n1. **Moodle API** [работает](https://example.org/long) <u>снова</u> ![PNG](../../attachments/file.png)");
    let page_before = s.load(&p).unwrap();
    let first = s.snapshot().unwrap();
    assert_eq!(first["pages"][0]["words"], 6);
    assert_eq!(first["books"][0]["id"], book);
    assert_eq!(first["books"][0]["schemaVersion"], 3);
    assert_eq!(first["cases"].as_array().unwrap().len(), 1);
    assert_eq!(first["shelves"].as_array().unwrap().len(), 1);
    assert_eq!(
        read(
            &s.device
                .join("backups/living-v1")
                .join(format!("{book}-{}.json", hash(&old)))
        )
        .unwrap(),
        old
    );
    drop(s);
    let reopened = tmp.open();
    assert_eq!(first, reopened.snapshot().unwrap());
    assert_eq!(page_before, reopened.load(&p).unwrap());
}
#[test]
fn living_layout_moves_syncs_reopens_and_rejects_stale_or_occupied_edits() {
    let a_dir = Sandbox::new();
    let b_dir = Sandbox::new();
    let a = a_dir.open();
    let b = b_dir.open();
    let (book, page_id) = setup(&a);
    save(&a, &page_id, "Живая страница");
    let snapshot = a.snapshot().unwrap();
    let initial = &snapshot["books"][0];
    let change = |v: Value| run(&a, "furniture", &v);
    let case=change(json!({"kind":"case","title":"Астрономия","place":{"parent":null,"order":"b","theme":"astral"}})).unwrap();
    let shelf =
        change(json!({"kind":"shelf","title":"Орбиты","place":{"parent":case.id(),"order":"9"}}))
            .unwrap();
    let mut place = initial["place"].clone();
    place["parent"] = shelf["id"].clone();
    place["order"] = json!("a");
    place["appearance"]["form"] = json!("scroll");
    place["appearance"]["manualWidth"] = json!(61);
    let contract: Value =
        serde_json::from_str(include_str!("../../tests/binding-contract.json")).unwrap();
    place["appearance"]["treatment"] = contract["valid"].clone();
    place["appearance"]["coverType"] = contract["letters"].clone();
    place["appearance"]["spineType"] = contract["letters"].clone();
    place["appearance"]["spineType"]["direction"] = json!("down");
    place["appearance"]["author"] = json!("Мария");
    place["appearance"]["subtitle"] = json!("Глава I");
    place["appearance"]["layout"] = json!("illustrated");
    place["appearance"]["artwork"] = contract["artwork"].clone();
    for patch in contract["invalidArtwork"].as_array().unwrap() {
        let mut invalid = place.clone();
        invalid["appearance"]["artwork"]
            .as_object_mut()
            .unwrap()
            .extend(patch.as_object().unwrap().clone());
        let rejected = json!({"kind":"book","id":book,"etag":initial["etag"],"title":"Наблюдения","place":invalid});
        assert!(change(rejected).is_err(), "{patch}");
    }
    place["appearance"]["border"] = json!("double");
    for patch in contract["invalidLetters"].as_array().unwrap() {
        let mut invalid = place.clone();
        invalid["appearance"]["spineType"]
            .as_object_mut()
            .unwrap()
            .extend(patch.as_object().unwrap().clone());
        let rejected = json!({"kind":"book","id":book,"etag":initial["etag"],"title":"Наблюдения","place":invalid});
        assert!(change(rejected).is_err(), "{patch}");
    }
    for patch in contract["invalid"].as_array().unwrap() {
        let mut invalid = place.clone();
        invalid["appearance"]["treatment"]
            .as_object_mut()
            .unwrap()
            .extend(patch.as_object().unwrap().clone());
        let rejected = json!({"kind":"book","id":book,"etag":initial["etag"],"title":"Наблюдения","place":invalid});
        assert!(change(rejected).is_err(), "{patch}");
    }
    let edit =
        json!({"kind":"book","id":book,"etag":initial["etag"],"title":"Наблюдения","place":place});
    let before = a.load(&page_id).unwrap();
    change(edit.clone()).unwrap();
    assert!(change(edit).is_err());
    let after = a.snapshot().unwrap();
    assert!(change(json!({"kind":"shelf","id":shelf.id(),"etag":after["shelves"].as_array().unwrap().iter().find(|v|v["id"]==shelf["id"]).unwrap()["etag"],"remove":true})).is_err());
    assert_eq!(a.load(&page_id).unwrap(), before);
    let remote = Fake::default();
    let mut sa = State::default();
    let mut sb = State::default();
    sa.bind("test", None).unwrap();
    sb.bind("test", None).unwrap();
    sync(&a, &mut sa, &remote, None).unwrap();
    sync(&b, &mut sb, &remote, None).unwrap();
    drop(b);
    let b = b_dir.open();
    let received = b.snapshot().unwrap();
    for key in ["cases", "shelves", "books", "pages"] {
        assert_eq!(received[key], after[key]);
    }
    assert_eq!(received["books"][0]["place"], place);
}
#[test]
fn furniture_rename_reorder_and_move_survive_reopening() {
    let tmp = Sandbox::new();
    let s = tmp.open();
    let (book, p) = setup(&s);
    let initial = s.snapshot().unwrap();
    let c = &initial["cases"][0];
    let shelf = &initial["shelves"][0];
    let change = |v: Value| run(&s, "furniture", &v);
    let second = change(
        json!({"kind":"case","title":"Второй","place":{"parent":null,"order":"c","theme":"birch"}}),
    )
    .unwrap();
    let new_shelf =
        change(json!({"kind":"shelf","title":"Раздел","place":{"parent":second.id(),"order":"6"}}))
            .unwrap();
    let args = json!({"kind":"book","createId":new_id(),"title":"Карта","place":{"parent":new_shelf.id(),"order":"a","appearance":initial["books"][0]["place"]["appearance"]}});
    assert_eq!(
        change(args.clone()).unwrap().id(),
        change(args).unwrap().id()
    );
    change(json!({"kind":"case","id":c.id(),"title":"Архив","etag":c["etag"],"place":{"parent":null,"order":"e","theme":"ebony"}})).unwrap();
    change(json!({"kind":"shelf","id":shelf.id(),"title":"Источники","etag":shelf["etag"],"place":{"parent":second.id(),"order":"2"}})).unwrap();
    let mut place = initial["books"][0]["place"].clone();
    place["order"] = json!("3");
    place["parent"] = new_shelf["id"].clone();
    change(json!({"kind":"book","id":book,"title":"Атлас","etag":initial["books"][0]["etag"],"place":place})).unwrap();
    let child = s
        .create_in_section("Вложенная страница", Some(book.clone()), Some(&p))
        .unwrap();
    drop(s);
    let s = tmp.open();
    let catalog = s.snapshot().unwrap();
    let find = |key: &str, id: &str| {
        catalog[key]
            .as_array()
            .unwrap()
            .iter()
            .find(|i| i["id"] == id)
            .unwrap()
    };
    assert_eq!(find("cases", &c.id())["title"], "Архив");
    assert_eq!(find("cases", &c.id())["place"]["order"], "e");
    assert_eq!(find("shelves", &shelf.id())["title"], "Источники");
    assert_eq!(find("shelves", &shelf.id())["place"]["parent"], second.id());
    assert_eq!(find("books", &book)["place"], place);
    assert_eq!(find("pages", &child.id())["parentId"], p);
    let empty = find("cases", &c.id());
    run(
        &s,
        "furniture",
        &json!({"kind":"case","id":c.id(),"etag":empty["etag"],"remove":true}),
    )
    .unwrap();
    assert_eq!(s.snapshot().unwrap()["books"].as_array().unwrap().len(), 2);
}
#[test]
#[ignore = "synthetic catalog timing; run explicitly with --ignored --nocapture"]
fn living_catalog_timings() {
    let tmp = Sandbox::new();
    let store = tmp.open();
    let (first, p) = setup(&store);
    save(&store, &p, &"Звезда Atlas ".repeat(128));
    let initial = store.snapshot().unwrap();
    let template = initial["books"][0]["place"].clone();
    let body = "Звезда Atlas ".repeat(128);
    for i in 2..=500 {
        let mut place = template.clone();
        place["order"] = json!(format!("{i:04x}8"));
        let book = run(
            &store,
            "furniture",
            &json!({"kind":"book","place":place,"title":format!("Том {i}")}),
        )
        .unwrap();
        let page = store.create("Наблюдение", Some(book.id())).unwrap();
        save(&store, &page.id(), &body);
        if [10, 100, 500].contains(&i) {
            let mut samples = vec![];
            for _ in 0..3 {
                let started = std::time::Instant::now();
                let c = store.snapshot().unwrap();
                samples.push(started.elapsed().as_millis());
                assert_eq!(c["books"].as_array().unwrap().len(), i);
                assert_eq!(c["pages"].as_array().unwrap().len(), i);
            }
            samples.sort();
            println!(
                "CATALOG {i} books, 256 words/page: median {} ms",
                samples[1]
            );
        }
    }
    assert!(store.root.join(book_path(&first).unwrap()).is_file());
}
#[test]
fn living_failed_migration_keeps_original_book() {
    let tmp = Sandbox::new();
    let s = tmp.open();
    let (b, _) = setup(&s);
    let target = s.root.join(book_path(&b).unwrap());
    let before = read(&target).unwrap();
    atomic(&s.device.join("backups"), b"synthetic obstacle").unwrap();
    assert!(s.snapshot().is_err());
    assert_eq!(read(&target).unwrap(), before);
}
#[test]
fn reject_mode_or_key_switch() {
    let mut s = State::default();
    s.bind("repo", Some(&[1; 32])).unwrap();
    assert!(s.bind("repo", None).is_err());
    assert!(s.bind("repo", Some(&[2; 32])).is_err());
    assert!(s.bind("other", Some(&[1; 32])).is_err());
}

#[test]
fn legacy_collection_keeps_original_volume_pages_and_recovers_after_interruption() {
    let tmp = Sandbox::new();
    let s = tmp.open();
    let (book, first) = setup(&s);
    let snapshot = s.snapshot().unwrap();
    let mut old = snapshot["books"][0].clone();
    old.as_object_mut().unwrap().remove("etag");
    old["schemaVersion"] = json!(2);
    old["place"]["appearance"]["form"] = json!("volumes");
    let second = s
        .create_in_section("Раздел", Some(book.clone()), Some(&first))
        .unwrap()
        .id();
    let link = s.load(&first).unwrap();
    s.toggle_link(&first, link["etag"].as_str().unwrap(), &second)
        .unwrap();
    let png = run(&s, "attach", &json!({"data":"iVBORw0KGgo="})).unwrap();
    save(&s, &first, &format!("![Звезда]({})", png.as_str().unwrap()));
    save(&s, &second, "Заметка");
    remove(&s, &second);
    let active = s.load(&first).unwrap();
    let history = s.history(&first).unwrap();
    let content = s.scan().unwrap();
    let path = book_path(&book).unwrap();
    let bytes = serde_json::to_vec_pretty(&old).unwrap();
    s.apply(&path, Some(&bytes)).unwrap();
    let first_run = s.snapshot().unwrap();
    assert_eq!(first_run["books"].as_array().unwrap().len(), 2);
    let volume = first_run["books"]
        .as_array()
        .unwrap()
        .iter()
        .find(|v| v["id"] == book)
        .unwrap();
    assert_eq!(volume["place"]["volumeNumber"], 1);
    let group = first_run["books"]
        .as_array()
        .unwrap()
        .iter()
        .find(|v| v["id"] == volume["place"]["parent"])
        .unwrap();
    assert_eq!(group["place"], old["place"]);
    // Simulate a stop between creating the group and writing the original volume.
    s.apply(&path, Some(&bytes)).unwrap();
    assert_eq!(s.snapshot().unwrap(), first_run);
    assert_eq!(s.load(&first).unwrap(), active);
    assert_eq!(s.history(&first).unwrap(), history);
    for (p, b) in content {
        if p.starts_with(PAGES) || p.starts_with("attachments/") {
            assert_eq!(read(&s.root.join(p)).unwrap(), b);
        }
    }
    assert_eq!(s.snapshot().unwrap()["trash"][0]["id"], second);
    s.undelete(&second).unwrap();
    assert_eq!(s.load(&second).unwrap()["meta"]["grimoireId"], book);
    drop(s);
    let reopened = tmp.open();
    assert_eq!(reopened.snapshot().unwrap()["books"], first_run["books"]);
}

#[test]
fn two_devices_preserve_volume_content_and_conflicting_layouts() {
    use crate::furniture::{CASES, SHELVES};
    let ad = Sandbox::new();
    let bd = Sandbox::new();
    let a = ad.open();
    let b = bd.open();
    let (book, first) = setup(&a);
    save(&a, &first, "Первый том");
    let baseline = a.snapshot().unwrap();
    let shelf = baseline["shelves"][0].id();
    let cabinet = baseline["cases"][0].id();
    let mut place = baseline["books"][0]["place"].clone();
    place["appearance"]["form"] = json!("volumes");
    let group=run(&a,"furniture",&json!({"kind":"book","id":book,"title":"Собрание","etag":baseline["books"][0]["etag"],"place":place})).unwrap().id();
    place["appearance"]["form"] = json!("volume");
    place["volumeNumber"] = json!(2);
    place["parent"] = json!(group);
    place["order"] = json!("c");
    let v = run(
        &a,
        "furniture",
        &json!({"kind":"book","title":"Второй","place":place}),
    )
    .unwrap()
    .id();
    let second = a.create("Страница второго", Some(v.clone())).unwrap().id();
    save(&a, &second, "Начальная версия");
    let remote = Fake::default();
    let mut sa = State::default();
    let mut sb = State::default();
    sa.bind("test", None).unwrap();
    sb.bind("test", None).unwrap();
    sync(&a, &mut sa, &remote, None).unwrap();
    sync(&b, &mut sb, &remote, None).unwrap();
    for (store, size, rank, number, body) in [
        (&a, "large", "4", 3, "Чтение A"),
        (&b, "compact", "a", 4, "Чтение Б"),
    ] {
        let c = store.snapshot().unwrap();
        for (kind, key, id, field, value) in [
            ("case", "cases", &cabinet, "size", json!(size)),
            ("shelf", "shelves", &shelf, "order", json!(rank)),
            ("book", "books", &group, "order", json!(rank)),
            ("book", "books", &v, "volumeNumber", json!(number)),
        ] {
            let obj = c[key]
                .as_array()
                .unwrap()
                .iter()
                .find(|i| i["id"] == *id)
                .unwrap();
            let mut placement = obj["place"].clone();
            placement[field] = value;
            run(store,"furniture",&json!({"kind":kind,"id":id,"etag":obj["etag"],"title":obj["title"],"place":placement})).unwrap();
        }
        save(store, &second, body);
    }
    sync(&a, &mut sa, &remote, None).unwrap();
    sync(&b, &mut sb, &remote, None).unwrap();
    let page = page_path(&second).unwrap();
    let conflict = conflict_view(&b, &sb.conflicts[&page]).unwrap();
    assert_eq!(conflict["local"]["body"], "Чтение Б");
    assert_eq!(conflict["remote"]["body"], "Чтение A");
    for p in [
        format!("{CASES}/{cabinet}.json"),
        format!("{SHELVES}/{shelf}.json"),
        book_path(&group).unwrap(),
        book_path(&v).unwrap(),
    ] {
        assert!(sb.conflicts.contains_key(&p));
        resolve(&b, &mut sb, &p, "remote", "").unwrap();
    }
    assert_eq!(b.load(&second).unwrap()["body"], "Чтение Б");
    resolve(&b, &mut sb, &page, "both", "").unwrap();
    sync(&b, &mut sb, &remote, None).unwrap();
    sync(&a, &mut sa, &remote, None).unwrap();
    let restored = a.snapshot().unwrap();
    let pages = restored["pages"].as_array().unwrap();
    let mut bodies = pages
        .iter()
        .filter(|p| p["grimoireId"] == v)
        .map(|p| {
            a.load(&p.id()).unwrap()["body"]
                .as_str()
                .unwrap()
                .to_owned()
        })
        .collect::<Vec<_>>();
    bodies.sort();
    assert_eq!(bodies, ["Чтение A", "Чтение Б"]);
    assert_eq!(a.load(&first).unwrap()["body"], "Первый том");
    assert_eq!(restored["cases"][0]["place"]["size"], "large");
    assert_eq!(restored["books"], b.snapshot().unwrap()["books"]);
}

#[test]
fn shelf_titles_are_optional_without_rewriting_existing_files() {
    let tmp = Sandbox::new();
    let s = tmp.open();
    let (_, page) = setup(&s);
    let baseline = s.snapshot().unwrap();
    let shelf = &baseline["shelves"][0];
    let case_id = baseline["cases"][0].id();
    let existing_path = format!("{}/{}.json", crate::furniture::SHELVES, shelf.id());
    let existing = read(&s.root.join(&existing_path)).unwrap();
    let original_page = s.load(&page).unwrap();
    let create = |title: &str| {
        run(
            &s,
            "furniture",
            &json!({"kind":"shelf","title":title,"place":{"parent":case_id,"order":"d"}}),
        )
        .unwrap()
    };
    let unnamed = create("   ");
    assert_eq!(unnamed["title"], "");
    let same = create(shelf["title"].as_str().unwrap());
    assert_ne!(same.id(), shelf.id());
    let rename = |object: &Value, title: &str| {
        run(&s,"furniture",&json!({"kind":"shelf","id":object.id(),"etag":object["etag"],"title":title,"place":object["place"]})).unwrap()
    };
    let named = rename(&unnamed, "Атласы");
    let cleared = rename(&named, "");
    assert_eq!(cleared.id(), unnamed.id());
    assert_eq!(cleared["place"], unnamed["place"]);
    assert!(run(
        &s,
        "furniture",
        &json!({"kind":"case","title":"","place":{"parent":null,"theme":"walnut","order":"e"}})
    )
    .is_err());
    assert!(s.create("", None).is_err());
    drop(s);
    let reopened = tmp.open();
    let snapshot = reopened.snapshot().unwrap();
    assert_eq!(
        snapshot["shelves"]
            .as_array()
            .unwrap()
            .iter()
            .find(|x| x["id"] == unnamed["id"])
            .unwrap()["title"],
        ""
    );
    assert_eq!(existing, read(&reopened.root.join(existing_path)).unwrap());
    assert_eq!(original_page, reopened.load(&page).unwrap());
}

#[test]
fn trash_book_round_trip_preserves_pages_and_syncs() {
    let a_dir = Sandbox::new();
    let b_dir = Sandbox::new();
    let a = a_dir.open();
    let b = b_dir.open();
    let (book, page_id) = setup(&a);
    let initial = a.snapshot().unwrap();
    let item = &initial["books"][0];
    let mut place = item["place"].clone();
    place["trashedPages"] = json!({(page_id.clone()):initial["pages"][0]["revision"]});
    let edit = json!({"kind":"book","id":book,"etag":item["etag"],"title":item["title"],"place":place});
    run(&a, "furniture", &edit).unwrap();
    let remote = Fake::default();
    let mut sa = State::default();
    let mut sb = State::default();
    sa.bind("test", None).unwrap();
    sb.bind("test", None).unwrap();
    sync(&a, &mut sa, &remote, None).unwrap();
    sync(&b, &mut sb, &remote, None).unwrap();
    let received = b.snapshot().unwrap();
    let deleted = &received["books"][0];
    assert_eq!(deleted["place"], place);
    let restore = json!({"kind":"book","id":book,"etag":deleted["etag"],"title":item["title"],"place":item["place"]});
    run(&b, "furniture", &restore).unwrap();
    sync(&b, &mut sb, &remote, None).unwrap();
    sync(&a, &mut sa, &remote, None).unwrap();
    assert_eq!(a.snapshot().unwrap()["books"][0]["place"], item["place"]);
    assert_eq!(a.load(&page_id).unwrap(), b.load(&page_id).unwrap());
}
