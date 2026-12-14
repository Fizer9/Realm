use crate::storage::Result;
use base64::{engine::general_purpose::STANDARD, Engine};
use std::{
    mem::size_of,
    ptr::{null, null_mut},
};
use windows_sys::Win32::Security::Cryptography::*;

const MAGIC: &[u8; 4] = b"RMG1";
pub fn encode(data: &[u8]) -> String {
    STANDARD.encode(data)
}
pub fn decode(data: &str) -> Result<Vec<u8>> {
    STANDARD
        .decode(data)
        .map_err(|_| "Некорректный Base64".into())
}
pub fn random<const N: usize>() -> Result<[u8; N]> {
    let mut bytes = [0; N];
    check(unsafe {
        BCryptGenRandom(
            null_mut(),
            bytes.as_mut_ptr(),
            N as u32,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        )
    })?;
    Ok(bytes)
}
fn check(status: i32) -> Result<()> {
    if status < 0 {
        Err(
            "Ошибка AES-GCM: неверный ключ, повреждённые данные или отказ системного провайдера"
                .into(),
        )
    } else {
        Ok(())
    }
}
struct Algorithm(BCRYPT_ALG_HANDLE);
impl Drop for Algorithm {
    fn drop(&mut self) {
        unsafe {
            BCryptCloseAlgorithmProvider(self.0, 0);
        }
    }
}
struct SymmetricKey(BCRYPT_KEY_HANDLE);
impl Drop for SymmetricKey {
    fn drop(&mut self) {
        unsafe {
            BCryptDestroyKey(self.0);
        }
    }
}
fn crypt(
    secret: &[u8],
    encrypt: bool,
    input: &[u8],
    nonce: &mut [u8],
    tag: &mut [u8],
    context: &str,
) -> Result<Vec<u8>> {
    if secret.len() != 32 || nonce.len() != 12 || tag.len() != 16 {
        return Err("Неверная длина ключа или заголовка".into());
    }
    let mut alg = null_mut();
    unsafe {
        check(BCryptOpenAlgorithmProvider(
            &mut alg,
            BCRYPT_AES_ALGORITHM,
            null(),
            0,
        ))?;
        let alg = Algorithm(alg);
        let mode: Vec<u16> = "ChainingModeGCM\0".encode_utf16().collect();
        check(BCryptSetProperty(
            alg.0,
            BCRYPT_CHAINING_MODE,
            mode.as_ptr().cast(),
            (mode.len() * 2) as u32,
            0,
        ))?;
        let mut key = null_mut();
        check(BCryptGenerateSymmetricKey(
            alg.0,
            &mut key,
            null_mut(),
            0,
            secret.as_ptr(),
            32,
            0,
        ))?;
        let key = SymmetricKey(key);
        let aad = format!("realms-storage-v1/{context}");
        let info = BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO {
            cbSize: size_of::<BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO>() as u32,
            dwInfoVersion: 1,
            pbNonce: nonce.as_mut_ptr(),
            cbNonce: 12,
            pbTag: tag.as_mut_ptr(),
            cbTag: 16,
            pbAuthData: aad.as_ptr().cast_mut(),
            cbAuthData: aad.len() as u32,
            ..Default::default()
        };
        let mut out = vec![0; input.len().max(1)];
        let mut written = 0;
        let f = if encrypt {
            BCryptEncrypt
        } else {
            BCryptDecrypt
        };
        check(f(
            key.0,
            input.as_ptr(),
            input.len() as u32,
            (&info as *const BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO).cast(),
            null_mut(),
            0,
            out.as_mut_ptr(),
            out.len() as u32,
            &mut written,
            0,
        ))?;
        out.truncate(written as usize);
        Ok(out)
    }
}
pub fn seal(key: &[u8], bytes: &[u8], context: &str) -> Result<Vec<u8>> {
    let mut nonce = random::<12>()?;
    let mut tag = [0; 16];
    let cipher = crypt(key, true, bytes, &mut nonce, &mut tag, context)?;
    let mut out = MAGIC.to_vec();
    out.extend(nonce);
    out.extend(tag);
    out.extend(cipher);
    Ok(out)
}
pub fn unseal(key: &[u8], bytes: &[u8], context: &str) -> Result<Vec<u8>> {
    if bytes.len() < 32 || !bytes.starts_with(MAGIC) {
        return Err("Неизвестная версия зашифрованного файла".into());
    }
    crypt(
        key,
        false,
        &bytes[32..],
        &mut bytes[4..16].to_vec(),
        &mut bytes[16..32].to_vec(),
        context,
    )
}
