use crate::{
    crypto,
    storage::*,
    sync::{Changes, Remote, Snapshot, Tree},
};
use serde_json::{json, Value};
use std::{
    ffi::c_void,
    ptr::{null, null_mut},
};
use windows_sys::Win32::Networking::WinHttp::*;

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(Some(0)).collect()
}
struct Handle(*mut c_void);
impl Handle {
    fn new(h: *mut c_void) -> Result<Self> {
        if h.is_null() {
            Err(network())
        } else {
            Ok(Self(h))
        }
    }
}
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe {
            WinHttpCloseHandle(self.0);
        }
    }
}
fn network() -> String {
    format!(
        "Нет соединения с GitHub: {}",
        std::io::Error::last_os_error()
    )
}
fn ok(v: i32) -> Result<()> {
    if v == 0 {
        Err(network())
    } else {
        Ok(())
    }
}
fn request(method: &str, path: &str, token: &str, body: Option<Value>) -> Result<Value> {
    if token.is_empty()
        || token.len() > 512
        || !token
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_')
    {
        return Err("Проверьте формат токена GitHub".into());
    }
    let payload = body
        .map(|v| serde_json::to_vec(&v))
        .transpose()
        .map_err(|e| e.to_string())?
        .unwrap_or_default();
    // Only the fixed HTTPS host can receive the bearer credential. WinHTTP keeps certificate verification enabled.
    unsafe {
        let session = Handle::new(WinHttpOpen(
            wide("RealmsOfMastery-StorageSpike").as_ptr(),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            null(),
            null(),
            0,
        ))?;
        ok(WinHttpSetTimeouts(session.0, 8000, 8000, 20000, 25000))?;
        let conn = Handle::new(WinHttpConnect(
            session.0,
            wide("api.github.com").as_ptr(),
            443,
            0,
        ))?;
        let req = Handle::new(WinHttpOpenRequest(
            conn.0,
            wide(method).as_ptr(),
            wide(path).as_ptr(),
            null(),
            null(),
            null(),
            WINHTTP_FLAG_SECURE,
        ))?;
        let flags = WINHTTP_DISABLE_REDIRECTS | WINHTTP_DISABLE_COOKIES;
        ok(WinHttpSetOption(
            req.0,
            WINHTTP_OPTION_DISABLE_FEATURE,
            (&flags as *const u32).cast(),
            4,
        ))?;
        let headers=wide(&format!("Authorization: Bearer {token}\r\nAccept: application/vnd.github+json\r\nContent-Type: application/json\r\nX-GitHub-Api-Version: 2022-11-28\r\n"));
        ok(WinHttpSendRequest(
            req.0,
            headers.as_ptr(),
            (headers.len() - 1) as u32,
            payload.as_ptr().cast(),
            payload.len() as u32,
            payload.len() as u32,
            0,
        ))?;
        ok(WinHttpReceiveResponse(req.0, null_mut()))?;
        let mut status = 0u32;
        let mut n = 4;
        ok(WinHttpQueryHeaders(
            req.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            null(),
            (&mut status as *mut u32).cast(),
            &mut n,
            null_mut(),
        ))?;
        if !(200..300).contains(&status) {
            return Err(match status{
            401=>"Токен недействителен или истёк".into(),403|429=>"Доступ запрещён или исчерпан лимит GitHub. Проверьте права и повторите позже".into(),
            404=>"Приватный репозиторий, ветка или объект недоступны".into(),409|422=>"GitHub отклонил изменение. Проверьте инициализацию ветки и повторите синхронизацию".into(),
            _=>format!("Ошибка GitHub HTTP {status}")});
        }
        let mut bytes = vec![];
        let mut chunk = [0u8; 16384];
        loop {
            let mut count = 0;
            ok(WinHttpReadData(
                req.0,
                chunk.as_mut_ptr().cast(),
                chunk.len() as u32,
                &mut count,
            ))?;
            if count == 0 {
                break;
            }
            if bytes.len() + count as usize > 16 * 1024 * 1024 {
                return Err("Ответ GitHub слишком велик".into());
            }
            bytes.extend_from_slice(&chunk[..count as usize]);
        }
        serde_json::from_slice(&bytes).map_err(|_| "Неожиданный ответ GitHub".into())
    }
}
fn slug(s: &str) -> bool {
    !s.is_empty()
        && s != "."
        && s != ".."
        && s.len() < 128
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
}
fn urlpart(s: &str) -> String {
    s.bytes()
        .map(|b| {
            if b.is_ascii_alphanumeric() || b"-._~".contains(&b) {
                (b as char).to_string()
            } else {
                format!("%{b:02X}")
            }
        })
        .collect()
}
fn oid(v: &Value) -> Result<String> {
    v.as_str()
        .filter(|s| s.len() == 40 && s.bytes().all(|c| c.is_ascii_hexdigit()))
        .map(str::to_owned)
        .ok_or("Некорректный Git SHA".into())
}
pub struct Github<'a> {
    base: String,
    token: &'a str,
    pub identity: String,
    branch: String,
}
impl<'a> Github<'a> {
    pub fn connect(repo: &str, token: &'a str) -> Result<Self> {
        let (owner, name) = repo
            .trim()
            .split_once('/')
            .ok_or("Укажите владелец/репозиторий")?;
        if !slug(owner) || !slug(name) {
            return Err("Некорректное имя репозитория".into());
        }
        let base = format!("/repos/{owner}/{name}");
        let meta = request("GET", &base, token, None)?;
        let account = request("GET", "/user", token, None)?;
        if account["id"].as_u64().is_none() || account["id"] != meta["owner"]["id"] {
            return Err("Выберите приватный репозиторий в своём аккаунте GitHub".into());
        }
        let identity = meta["id"].as_u64().ok_or("Нет ID репозитория")?.to_string();
        if meta["private"] != true
            || meta["full_name"]
                .as_str()
                .is_none_or(|n| !n.eq_ignore_ascii_case(repo.trim()))
        {
            return Err("Приватность выбранного репозитория не подтверждена".into());
        }
        let branch = meta["default_branch"]
            .as_str()
            .ok_or("Нет основной ветки")?
            .split('/')
            .map(urlpart)
            .collect::<Vec<_>>()
            .join("/");
        Ok(Self {
            base,
            token,
            identity,
            branch,
        })
    }
    fn api(&self, verb: &str, suffix: &str, v: Option<Value>) -> Result<Value> {
        request(verb, &format!("{}{suffix}", self.base), self.token, v)
    }
    fn private(&self) -> Result<()> {
        let v = self.api("GET", "", None)?;
        if v["private"] == true
            && v["id"].as_u64().map(|n| n.to_string()).as_ref() == Some(&self.identity)
        {
            Ok(())
        } else {
            Err("Приватность не подтверждена. Отправка остановлена".into())
        }
    }
    fn post(&self, path: &str, data: Value) -> Result<String> {
        self.private()?;
        oid(&self.api("POST", path, Some(data))?["sha"])
    }
    fn head(&self) -> Result<String> {
        oid(&self.api("GET", &format!("/git/ref/heads/{}", self.branch), None)?["object"]["sha"])
    }
    fn tree_at(&self, head: &str) -> Result<(String, Tree)> {
        let commit = self.api("GET", &format!("/git/commits/{head}"), None)?;
        let root = oid(&commit["tree"]["sha"])?;
        let tree = self.api("GET", &format!("/git/trees/{root}?recursive=1"), None)?;
        if tree["truncated"] != false {
            return Err("GitHub вернул неполное дерево".into());
        }
        let mut files = Tree::new();
        for row in tree["tree"].as_array().ok_or("Нет дерева")? {
            let path = row["path"].as_str().ok_or("Нет имени файла")?;
            if !path.starts_with("realms-v1/") || row["type"] == "tree" {
                continue;
            }
            if row["mode"] != "100644" || row["type"] != "blob" {
                return Err("Необычный тип файла в данных".into());
            }
            files.insert(path.into(), oid(&row["sha"])?);
        }
        Ok((root, files))
    }
    pub fn history(&self, path: &str) -> Result<Value> {
        let commits = self.api(
            "GET",
            &format!("/commits?per_page=20&path={}", urlpart(path)),
            None,
        )?;
        let mut out = vec![];
        for c in commits.as_array().ok_or("Нет истории")? {
            out.push(json!({"id":oid(&c["sha"])?,"date":c["commit"]["committer"]["date"]}));
        }
        Ok(out.into())
    }
    pub fn at(&self, path: &str, commit: &str) -> Result<Vec<u8>> {
        let commit = oid(&json!(commit))?;
        let (_, files) = self.tree_at(&commit)?;
        self.blob(files.get(path).ok_or("Файл удалён в этой версии")?)
    }
}
impl Remote for Github<'_> {
    fn tree(&self) -> Result<Snapshot> {
        let head = self.head()?;
        let (_, files) = self.tree_at(&head)?;
        Ok(Snapshot { head, files })
    }
    fn blob(&self, sha: &str) -> Result<Vec<u8>> {
        let sha = oid(&json!(sha))?;
        let v = self.api("GET", &format!("/git/blobs/{sha}"), None)?;
        if v["encoding"] != "base64" || v["sha"] != sha {
            return Err("Неизвестное кодирование или SHA".into());
        }
        crypto::decode(
            &v["content"]
                .as_str()
                .ok_or("Нет данных")?
                .replace(['\r', '\n'], ""),
        )
    }
    fn commit(&self, head: &str, changes: &Changes) -> Result<Snapshot> {
        if self.head()? != head {
            return Err("Ветка изменилась. Повторите синхронизацию".into());
        }
        let (root, mut files) = self.tree_at(head)?;
        let mut entries = vec![];
        for (path, data) in changes {
            let sha = if let Some(bytes) = data {
                let sha = self.post(
                    "/git/blobs",
                    json!({"content":crypto::encode(bytes),"encoding":"base64"}),
                )?;
                files.insert(path.clone(), sha.clone());
                Some(sha)
            } else {
                files.remove(path);
                None
            };
            entries.push(json!({"path":path,"mode":"100644","type":"blob","sha":sha}));
        }
        let tree = self.post("/git/trees", json!({"base_tree":root,"tree":entries}))?;
        let next = self.post(
            "/git/commits",
            json!({"message":"Realms: update personal library","tree":tree,"parents":[head]}),
        )?;
        self.private()?;
        self.api(
            "PATCH",
            &format!("/git/refs/heads/{}", self.branch),
            Some(json!({"sha":next,"force":false})),
        )?;
        Ok(Snapshot { head: next, files })
    }
}
