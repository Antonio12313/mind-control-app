#[test]
fn inclui_sqlcipher() {
    let db = rusqlite::Connection::open_in_memory().unwrap();
    let version: String = db
        .query_row("PRAGMA cipher_version", [], |row| row.get(0))
        .unwrap();
    assert!(!version.is_empty());
}
