//! Library rules independent of Tauri, files, and serialization.

pub fn check_title(title: &str) -> Result<(), String> {
    if title.trim().is_empty() || title.len() > 1024 {
        Err("Введите название длиной до 1024 байт".into())
    } else {
        Ok(())
    }
}

pub fn check_page_owner(trashed: bool, form: Option<&str>) -> Result<(), String> {
    if trashed {
        return Err("Сначала восстановите книгу из корзины".into());
    }
    if form == Some("volumes") {
        return Err("Выберите отдельный том".into());
    }
    Ok(())
}

pub fn check_section(book: Option<&str>, section_book: Option<&str>) -> Result<(), String> {
    if book.is_none() || book != section_book {
        return Err("Раздел принадлежит другой книге".into());
    }
    Ok(())
}

pub fn check_link(
    source: &str,
    book: Option<&str>,
    target: &str,
    target_book: Option<&str>,
) -> Result<(), String> {
    if source == target || book.is_none() || target_book != book {
        return Err("Выберите другую запись этого гримуара".into());
    }
    Ok(())
}

pub fn check_form_change(previous: Option<&str>, form: Option<&str>) -> Result<(), String> {
    if previous == Some("volumes") && form != previous
        || (previous == Some("volume")) != (form == Some("volume"))
    {
        return Err("Структуру собрания и принадлежность тома нужно сохранить".into());
    }
    Ok(())
}
