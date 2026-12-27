//! Database file storage for the exe (ADR-0016): `std` only, no extra crates.
//!
//! Layout of the data folder (see `platform::data_dir`): `project2c.db`, `project2c.lock`,
//! `backups\`, `exports\`, on both platforms.

use crate::platform;
use std::fs;
use std::io::{self, ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};

/// Error message when another process holds the data folder; the app matches it exactly.
pub const ALREADY_OPEN: &str = "ALREADY_OPEN";
/// Error message of a save from a page that a webview reload replaced.
pub const STALE_PAGE: &str = "STALE_PAGE";
/// Error message of a backup or a save that found the disk full; the app matches it exactly.
pub const DISK_FULL: &str = "DISK_FULL";
/// Error message when another program holds the database file (or its `.tmp`) without sharing:
/// the file is whole, only out of reach for now. The app matches it exactly. Windows only: macOS
/// lets every program open a file (see `platform::held_by_another_program`).
pub const FILE_IN_USE: &str = "FILE_IN_USE";
/// Error message when the system refuses the app the data folder (read-only, no rights), or the
/// right to replace the database file: the file is whole. The app matches it exactly. Windows
/// decides by the read-only attribute and the access lists, macOS by the write bits of the folder
/// and the file and the file's lock flags (Finder's "Locked").
pub const ACCESS_DENIED: &str = "ACCESS_DENIED";
/// Error message of a save refused because the database file can no longer be replaced (read-only
/// or locked, or no right to delete it): not another program holding it. The app matches it
/// exactly. Windows refuses such a save itself. macOS replaces a read-only file all the same and
/// refuses a locked one with a bare error, so there the save refuses itself first (see [`save`]).
pub const READ_ONLY: &str = "READ_ONLY";
/// Error message of a save the system refused because the data folder no longer lets the app add a
/// file, which every save does first (its `.tmp`): neither another program nor the database file
/// itself is the cause. The app matches it exactly. Windows decides by the folder's access list,
/// macOS by its write bits.
pub const FOLDER_READ_ONLY: &str = "FOLDER_READ_ONLY";
/// Error message when the data folder `Project2C-data` next to the exe is there but its end is out
/// of reach (see `platform::data_dir`, `platform::unreadable`): a link to a folder deleted, to a
/// drive pulled out, or still in the machine but not ready, to a network not reached, links that
/// lead round in a loop; any entry by that name the system reads but whose end it cannot, save
/// the system refusing the app ([`ACCESS_DENIED`]). The file is whole, only out of reach until the
/// drive, the network or the link is back. The app matches it exactly.
pub const DATA_DIR_UNREACHABLE: &str = "DATA_DIR_UNREACHABLE";
const DB_FILE: &str = "project2c.db";
const LOCK_FILE: &str = "project2c.lock";
const BACKUP_DIR: &str = "backups";
const EXPORT_DIR: &str = "exports";
const BACKUP_PREFIX: &str = "project2c-";
const KEEP_BACKUPS: usize = 10;
/// The kinds of export: a backup (Settings → Data) and a report (Báo cáo → Xuất Excel).
const EXPORT_EXTENSIONS: [&str; 2] = [".p2cbackup", ".xlsx"];
/// How many `-n` suffixes an export tries before giving up.
const MAX_EXPORT_SUFFIX: u32 = 1000;
/// Digits of the number in a backup name, zero-padded so the folder lists in order.
const SEQ_WIDTH: usize = 8;
const SQLITE_HEADER: &[u8] = b"SQLite format 3\0";
/// How much of a backup [`find_copy`] reads at a time.
const COMPARE_BLOCK: usize = 64 * 1024;

/// Keeps the data folder to one process, and the file commands of this process to one at a time.
/// The first [`open`] holds `project2c.lock` (see `platform::lock_data_folder`: without sharing
/// on Windows, locked on macOS) until the process ends; the system releases it when the app closes
/// or crashes, so the file is never removed. [`open`], [`save`]
/// and [`backup`] each hold the lock while they run: after a webview reload, the new page's
/// `open` waits for a save the old page started, and two saves or backups never share a `.tmp`.
/// A save of the old page that arrives after the new page's `open` is refused (see [`save`]).
pub struct DataLock(Mutex<Held>);

/// What [`DataLock`] guards.
struct Held {
    /// `project2c.lock`, from the first [`open`] on.
    file: Option<fs::File>,
    /// The page (webview load) of the last [`open`]: the only one whose saves are written.
    page: Option<String>,
}

impl DataLock {
    pub const fn new() -> Self {
        Self(Mutex::new(Held {
            file: None,
            page: None,
        }))
    }

    /// Waits for the file command running in this process, then holds off the others until the
    /// guard drops.
    fn hold(&self) -> MutexGuard<'_, Held> {
        self.0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

/// Reads the database at startup; `None` on a first start (no file and no backups). The data
/// folder is locked first, so a second process touches nothing (see [`DataLock`]); later calls
/// from the same process (a webview reload) open again under the lock it holds. Another process
/// holding it → `ResourceBusy` with the message [`ALREADY_OPEN`]. A missing file with backups
/// left, or with a `backups\` the app cannot list, is an error, so the app never starts over them.
/// A file that is empty or not SQLite is an error, never a first start: the app would otherwise
/// write a new database over it. A file that is whole but out of reach → [`FILE_IN_USE`] or
/// [`ACCESS_DENIED`] (see [`out_of_reach`]), and one the app may not replace → [`ACCESS_DENIED`]
/// (see [`replace_refused`]), as is a data folder that lets no new file in (see [`add_refused`]),
/// on a first start too: the app would open it, then fail every save. A damaged or lost file keeps
/// its own error in such a folder, since the page for [`ACCESS_DENIED`] says the file needs no
/// restoring. A program holding the file without sharing delete may let go, so it does not stop
/// the start: its saves fail with Windows' own error until it does.
/// Nothing is backed up here: the app calls [`backup`] once it opened and checked the file, before
/// saving anything, so a file damaged inside never becomes the newest backup (DR-51).
pub fn open(dir: &Path, page: &str, lock: &DataLock) -> io::Result<Option<Vec<u8>>> {
    open_with(dir, page, lock, |dir| fs::create_dir_all(dir))
}

/// [`open`] with the creation of the data folder passed in, which the tests make fail.
fn open_with(
    dir: &Path,
    page: &str,
    lock: &DataLock,
    create_dir: impl FnOnce(&Path) -> io::Result<()>,
) -> io::Result<Option<Vec<u8>>> {
    let mut held = lock.hold();
    create_dir(dir).map_err(out_of_reach)?;
    if held.file.is_none() {
        held.file = Some(platform::lock_data_folder(&dir.join(LOCK_FILE)).map_err(out_of_reach)?);
        // What a crash left, cleaned by the first open of the process only: a reload's open must
        // keep an export still running, and never finds a save of the old page half done (it
        // waited for the lock). Cleaned before anything below can fail, since a retry holds the
        // lock already and skips this.
        remove_interrupted(&dir.join(EXPORT_DIR), is_interrupted_export);
        remove_interrupted(&dir.join(BACKUP_DIR), is_interrupted_backup);
        // A crash between writing and renaming; the database file itself is whole.
        remove_if_exists(&dir.join(tmp_name(DB_FILE))).map_err(out_of_reach)?;
    }
    held.page = Some(page.to_owned());
    let bytes = match fs::read(dir.join(DB_FILE)) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == ErrorKind::NotFound => return without_file(dir),
        Err(error) => return Err(out_of_reach(error)),
    };
    if !bytes.starts_with(SQLITE_HEADER) {
        return Err(io::Error::new(
            ErrorKind::InvalidData,
            format!("{DB_FILE} is not a SQLite database"),
        ));
    }
    // Such a file reads fine, but no save could write its `.tmp` in the folder (DR6-120) or
    // replace it (DR6-74, DR6-120).
    if add_refused(dir) || replace_refused(&dir.join(DB_FILE)) {
        return Err(io::Error::new(ErrorKind::PermissionDenied, ACCESS_DENIED));
    }
    Ok(Some(bytes))
}

/// [`open`] without a database file: a first start, unless `backups\` holds copies (the file was
/// lost, and a new database would push them out) or may hold some (the app cannot list it), or the
/// data folder lets no new file in (no save could write the data the app would make up, DR6-120).
fn without_file(dir: &Path) -> io::Result<Option<Vec<u8>>> {
    let copies = backup_names(&dir.join(BACKUP_DIR)).map_err(|error| {
        io::Error::new(
            error.kind(),
            format!("{DB_FILE} is missing and {BACKUP_DIR} cannot be read: {error}"),
        )
    })?;
    if !copies.is_empty() {
        return Err(io::Error::new(
            ErrorKind::NotFound,
            format!("{DB_FILE} is missing but {BACKUP_DIR} has copies"),
        ));
    }
    if add_refused(dir) {
        return Err(io::Error::new(ErrorKind::PermissionDenied, ACCESS_DENIED));
    }
    Ok(None)
}

/// Whether the app may no longer replace the database file, which is what every save does: it is
/// read-only (Windows' attribute, macOS's write bits), or the system refuses the app the right to
/// delete it, which renaming a new file over it asks (DR6-74, DR6-120; see
/// `platform::delete_refused`). Only what a save asks is asked: refusing the right to write into
/// the file (a Windows access list) does not stop the rename, so it does not count. A program
/// holding the file is no refusal either (see [`open`]).
fn replace_refused(path: &Path) -> bool {
    fs::metadata(path).is_ok_and(|meta| meta.permissions().readonly())
        || platform::delete_refused(path)
}

/// Whether the system refuses the app a new file in the folder `dir`, which every save asks first
/// to write its `.tmp` (see `platform::add_refused`). On macOS the database's `.tmp` is what is
/// tried: every caller holds the data lock, so no save writes it meanwhile, and one a crash leaves
/// is removed by the next start, like a save's.
fn add_refused(dir: &Path) -> bool {
    platform::add_refused(dir, &tmp_name(DB_FILE))
}

/// Copies the saved database file into `backups\` (at startup once the app opened it, and before
/// replacing the data) and returns the newest backup's name — an identical copy already there is
/// reused. A full disk → `StorageFull` with the message [`DISK_FULL`]. A `backups\` the app cannot
/// list is an error: the copy could not be numbered after the others (see [`next_seq`]).
pub fn backup(dir: &Path, stamp: &str, lock: &DataLock) -> io::Result<String> {
    backup_with(dir, stamp, lock, fs::File::sync_all)
}

/// [`backup`] with the flush of the copy to the disk passed in, which the tests make fail.
fn backup_with(
    dir: &Path,
    stamp: &str,
    lock: &DataLock,
    flush: impl FnOnce(&fs::File) -> io::Result<()>,
) -> io::Result<String> {
    let _held = lock.hold();
    let bytes = fs::read(dir.join(DB_FILE))?;
    copy_to_backups(&dir.join(BACKUP_DIR), &bytes, stamp, flush).map_err(disk_full)
}

/// Gives a full disk the message the app tells apart; any other error stays as it is.
fn disk_full(error: io::Error) -> io::Error {
    if error.kind() == ErrorKind::StorageFull {
        io::Error::new(ErrorKind::StorageFull, DISK_FULL)
    } else {
        error
    }
}

/// Gives a database file that is whole but out of reach the messages the app tells apart, so it
/// never tells to copy a backup over a good file (DR6-07): another program holds the file or its
/// `.tmp` ([`FILE_IN_USE`], Windows only), or the system refuses the app the data folder
/// ([`ACCESS_DENIED`]). Any other error stays as it is. The one rule of "out of reach": `db_open`
/// asks it of the data folder too (review #1362).
pub(crate) fn out_of_reach(error: io::Error) -> io::Error {
    if platform::held_by_another_program(&error) {
        io::Error::new(ErrorKind::ResourceBusy, FILE_IN_USE)
    } else if error.kind() == ErrorKind::PermissionDenied {
        io::Error::new(ErrorKind::PermissionDenied, ACCESS_DENIED)
    } else {
        error
    }
}

/// Gives a save the system refused, or that refused itself (macOS, see [`save`]), because the
/// data folder no longer lets the app add a file ([`FOLDER_READ_ONLY`]) or the database file can no
/// longer be replaced ([`READ_ONLY`]) the message the app tells apart, so it never sends the user
/// looking for a program that is not there (DR6-120). The folder is asked first, as a save writes
/// its `.tmp` before it replaces the file. Any other error stays as it is, a file another program
/// holds included.
fn refused(error: io::Error, dir: &Path) -> io::Error {
    if error.kind() != ErrorKind::PermissionDenied {
        error
    } else if add_refused(dir) {
        io::Error::new(ErrorKind::PermissionDenied, FOLDER_READ_ONLY)
    } else if replace_refused(&dir.join(DB_FILE)) {
        io::Error::new(ErrorKind::PermissionDenied, READ_ONLY)
    } else {
        error
    }
}

/// Writes `bytes` as the next backup, keeping the ten newest; returns the name of the copy.
/// Starts on a file that did not change must not push the older backups out, so an identical copy
/// is reused instead of written twice, and the backups are pruned again then: a prune another
/// program held off is retried (DR-31). The oldest backup goes before the copy is written, so a
/// nearly full disk needs room for one copy only (DR-57); a copy that still fails costs that one.
fn copy_to_backups(
    backups: &Path,
    bytes: &[u8],
    stamp: &str,
    flush: impl FnOnce(&fs::File) -> io::Result<()>,
) -> io::Result<String> {
    if let Some(name) = find_copy(backups, bytes).and_then(|name| as_newest(backups, name)) {
        prune_backups(backups, KEEP_BACKUPS);
        return Ok(name);
    }
    prune_backups(backups, KEEP_BACKUPS - 1);
    let name = backup_name(next_seq(backups)?, stamp);
    write_atomic_with(backups, &name, bytes, flush)?;
    Ok(name)
}

/// Replaces the database file atomically. A save from another page than the last [`open`]'s (one
/// still on its way from before a webview reload) is refused with [`STALE_PAGE`]: the new page
/// read the file without it, and its next save would write over it unseen. A full disk →
/// `StorageFull` with the message [`DISK_FULL`]; a file the app may no longer replace (it turned
/// read-only or locked, or its access list changed) → `PermissionDenied` with the message
/// [`READ_ONLY`], and a data folder that no longer lets the app add a file → [`FOLDER_READ_ONLY`]
/// (see [`refused`]). macOS replaces a read-only file all the same and refuses a locked one only
/// with a bare error once the `.tmp` is written, so there the save asks [`replace_refused`] before
/// it writes anything (`platform::REFUSES_REPLACING_READ_ONLY`, review #1219): the file keeps its data and
/// its mark, as on Windows.
pub fn save(dir: &Path, bytes: &[u8], page: &str, lock: &DataLock) -> io::Result<()> {
    save_with(dir, bytes, page, lock, fs::File::sync_all)
}

/// [`save`] with the flush to the disk passed in, which the tests make fail.
fn save_with(
    dir: &Path,
    bytes: &[u8],
    page: &str,
    lock: &DataLock,
    flush: impl FnOnce(&fs::File) -> io::Result<()>,
) -> io::Result<()> {
    let held = lock.hold();
    if held.page.as_deref().is_some_and(|opened| opened != page) {
        return Err(io::Error::other(STALE_PAGE));
    }
    // Where the system does not refuse itself what `replace_refused` names (macOS), the save asks
    // first: it would replace a read-only file, and refuse a locked one only once the whole `.tmp`
    // is written, with a bare error.
    let written = if !platform::REFUSES_REPLACING_READ_ONLY && replace_refused(&dir.join(DB_FILE)) {
        Err(io::Error::from(ErrorKind::PermissionDenied))
    } else {
        write_atomic_with(dir, DB_FILE, bytes, flush)
    };
    written
        .map_err(disk_full)
        .map_err(|error| refused(error, dir))
}

/// Writes an export file into `exports\` and returns its path. An earlier export is never
/// overwritten: a taken name gets `-2`, `-3`… before its extension (spec §6). The final name
/// appears only with the whole file in it; an interrupted export leaves just its `.claim` and
/// `.tmp`, which the next app start removes (see [`remove_interrupted`]).
pub fn write_export(dir: &Path, name: &str, bytes: &[u8]) -> io::Result<PathBuf> {
    if !is_export_name(name) {
        return Err(io::Error::new(
            ErrorKind::InvalidInput,
            format!("invalid export name: {name}"),
        ));
    }
    let exports = dir.join(EXPORT_DIR);
    fs::create_dir_all(&exports)?;
    let free = claim_export_name(&exports, name)?;
    let claim = exports.join(claim_name(&free));
    // The claimed name is ours alone, so its `.tmp` is too, and nothing sits under it to replace.
    let result = write_atomic(&exports, &free, bytes);
    let _ = fs::remove_file(claim);
    result.map(|()| exports.join(free))
}

/// Takes the first name with neither a file nor a claim under it and returns it. The claim is an
/// empty `<name>.claim` made with `create_new`, so two exports at once never get the same name.
fn claim_export_name(exports: &Path, name: &str) -> io::Result<String> {
    let extension = export_extension(name).unwrap_or_default();
    let stem = &name[..name.len() - extension.len()];
    for n in 1..=MAX_EXPORT_SUFFIX {
        let candidate = if n == 1 {
            name.to_owned()
        } else {
            format!("{stem}-{n}{extension}")
        };
        let claim = exports.join(claim_name(&candidate));
        match fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&claim)
        {
            // A claim that cannot be removed (another program holds it) only keeps its name
            // taken; the next app start removes it.
            Ok(_) if fs::symlink_metadata(exports.join(&candidate)).is_ok() => {
                let _ = fs::remove_file(&claim);
            }
            Ok(_) => return Ok(candidate),
            // Windows reports a folder under that name as access denied, not as existing.
            Err(error)
                if error.kind() == ErrorKind::AlreadyExists
                    || fs::symlink_metadata(&claim).is_ok() => {}
            Err(error) => return Err(error),
        }
    }
    Err(io::Error::new(
        ErrorKind::AlreadyExists,
        format!("no free export name for {name}"),
    ))
}

fn claim_name(name: &str) -> String {
    format!("{name}.claim")
}

/// Removes the files of `folder` that a crash `left`, told by their name. Runs only when [`open`]
/// takes the data lock for this process, before any export of this process can start and while no
/// other app instance can export; every backup holds that lock, so none is running either. A
/// webview reload opens again under the lock already held and skips this, so an export still
/// running keeps its claim and `.tmp`. Best effort: a file another program holds stays until a
/// later start, and a folder the app cannot list is left as it is.
fn remove_interrupted(folder: &Path, left: impl Fn(&str) -> bool) {
    for entry in entries(folder).unwrap_or_default() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if left(&name) && entry.file_type().is_ok_and(|kind| kind.is_file()) {
            let _ = fs::remove_file(entry.path());
        }
    }
}

/// What an export cut short by a crash leaves in `exports\`: its claim and its `.tmp`.
fn is_interrupted_export(name: &str) -> bool {
    EXPORT_EXTENSIONS.iter().any(|extension| {
        name.ends_with(&format!("{extension}.claim")) || name.ends_with(&format!("{extension}.tmp"))
    })
}

/// What a backup cut short by a crash leaves in `backups\`: its `.tmp`, as big as the database,
/// and never pruned, since it is not named like a backup (DR6-09).
fn is_interrupted_backup(name: &str) -> bool {
    name.strip_suffix(".tmp").and_then(backup_seq).is_some()
}

/// Formats seconds since 1970 (already shifted to local time) as `YYYYMMDD-HHMMSS`.
pub fn stamp(local_secs: i64) -> String {
    let days = local_secs.div_euclid(86_400);
    let secs = local_secs.rem_euclid(86_400);
    let (year, month, day) = civil_from_days(days);
    format!(
        "{year:04}{month:02}{day:02}-{:02}{:02}{:02}",
        secs / 3600,
        secs % 3600 / 60,
        secs % 60
    )
}

/// Days since 1970-01-01 → (year, month, day); Howard Hinnant's `civil_from_days`.
fn civil_from_days(days: i64) -> (i64, i64, i64) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + i64::from(month <= 2);
    (year, month, day)
}

fn tmp_name(name: &str) -> String {
    format!("{name}.tmp")
}

/// Writes `name.tmp`, flushes it to disk, then renames it over `name`: never a half-written file.
fn write_atomic(dir: &Path, name: &str, bytes: &[u8]) -> io::Result<()> {
    write_atomic_with(dir, name, bytes, fs::File::sync_all)
}

/// [`write_atomic`] with the flush to the disk passed in.
fn write_atomic_with(
    dir: &Path,
    name: &str,
    bytes: &[u8],
    flush: impl FnOnce(&fs::File) -> io::Result<()>,
) -> io::Result<()> {
    fs::create_dir_all(dir)?;
    let tmp = dir.join(tmp_name(name));
    let result = (|| {
        let mut file = fs::File::create(&tmp)?;
        file.write_all(bytes)?;
        flush(&file)?;
        drop(file);
        fs::rename(&tmp, dir.join(name))
    })();
    if result.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    result
}

fn remove_if_exists(path: &Path) -> io::Result<()> {
    match fs::remove_file(path) {
        Err(error) if error.kind() != ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

/// `project2c-s<seq>-<stamp>.db`: `seq` is the order of the backups, never from the clock; the
/// stamp, when the content was copied, is only for people reading the folder.
fn backup_name(seq: u64, stamp: &str) -> String {
    format!("{BACKUP_PREFIX}s{seq:0SEQ_WIDTH$}-{stamp}.db")
}

/// The number of a backup name; `None` for any other name.
fn backup_seq(name: &str) -> Option<u64> {
    let rest = name.strip_prefix(BACKUP_PREFIX)?.strip_suffix(".db")?;
    let (seq, stamp) = rest.strip_prefix('s')?.split_once('-')?;
    if !all_digits(seq) || !is_stamp(stamp) {
        return None;
    }
    seq.parse().ok()
}

/// `YYYYMMDD-HHMMSS` as [`stamp`] makes it.
fn is_stamp(s: &str) -> bool {
    s.split_once('-').is_some_and(|(date, time)| {
        date.len() == 8 && time.len() == 6 && all_digits(date) && all_digits(time)
    })
}

/// The next number: one past the highest numbered name in the folder (any entry, so a
/// folder squatting on a name is never overwritten); 1 when there is none. A folder the app cannot
/// list is an error: a copy numbered from 1 again would read as the oldest.
fn next_seq(backups: &Path) -> io::Result<u64> {
    Ok(entries(backups)?
        .iter()
        .filter_map(|entry| backup_seq(&entry.file_name().to_string_lossy()))
        .max()
        .map_or(1, |seq| seq.saturating_add(1)))
}

fn all_digits(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())
}

/// What `folder` holds; nothing when there is no such folder. A folder the app cannot list is an
/// error, never an empty one: `backups\` may hold copies.
fn entries(folder: &Path) -> io::Result<Vec<fs::DirEntry>> {
    match fs::read_dir(folder) {
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(Vec::new()),
        listing => listing?.collect(),
    }
}

/// Our backups, oldest first. Only files named like our backups count; anything else in
/// the folder is left alone. A folder the app cannot list is an error (see [`entries`]).
fn backup_names(backups: &Path) -> io::Result<Vec<String>> {
    let mut names: Vec<String> = entries(backups)?
        .into_iter()
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_file()))
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .filter(|name| backup_seq(name).is_some())
        .collect();
    names.sort_by_key(|name| backup_seq(name));
    Ok(names)
}

/// The name of the newest backup (Settings → Data); `None` when there is none, or when the
/// app cannot list the folder.
pub fn latest_backup(dir: &Path) -> Option<String> {
    backup_names(&dir.join(BACKUP_DIR)).ok()?.pop()
}

/// The folder Settings → Data opens, created if missing. Only `exports` and `backups`: the
/// webview never names a path.
pub fn folder(dir: &Path, kind: &str) -> io::Result<PathBuf> {
    let name = match kind {
        "exports" => EXPORT_DIR,
        "backups" => BACKUP_DIR,
        _ => {
            return Err(io::Error::new(
                ErrorKind::InvalidInput,
                format!("unknown folder: {kind}"),
            ))
        }
    };
    let path = dir.join(name);
    fs::create_dir_all(&path)?;
    Ok(path)
}

/// The newest backup with the same bytes. An unchanged file matches the newest, so it is tried
/// first; each one is read a block at a time and left at its first difference, since backups of
/// the same size usually differ in the header already (DR-53). A folder the app cannot list has
/// none to reuse, and gets no new copy either (see [`next_seq`]).
fn find_copy(backups: &Path, bytes: &[u8]) -> Option<String> {
    backup_names(backups)
        .unwrap_or_default()
        .into_iter()
        .rev()
        .find(|name| has_same_bytes(&backups.join(name), bytes).unwrap_or(false))
}

/// Gives the copy `name` the next number, keeping its stamp, unless it is the newest already, so
/// that it lasts like a copy just written (DR6-215); returns its name. `None` when it cannot be
/// renamed (another program holds it, Finder's "Locked"): the old name would be pruned too soon.
fn as_newest(backups: &Path, name: String) -> Option<String> {
    if backup_names(backups).ok()?.last() == Some(&name) {
        return Some(name);
    }
    let stamp = name.strip_suffix(".db")?.splitn(3, '-').nth(2)?;
    let newest = backup_name(next_seq(backups).ok()?, stamp);
    fs::rename(backups.join(&name), backups.join(&newest)).ok()?;
    Some(newest)
}

/// Whether the file at `path` has exactly `bytes` in it.
fn has_same_bytes(path: &Path, bytes: &[u8]) -> io::Result<bool> {
    let mut file = fs::File::open(path)?;
    if file.metadata()?.len() != bytes.len() as u64 {
        return Ok(false);
    }
    let mut block = vec![0; COMPARE_BLOCK];
    for expected in bytes.chunks(COMPARE_BLOCK) {
        let read = &mut block[..expected.len()];
        file.read_exact(read)?;
        if read != expected {
            return Ok(false);
        }
    }
    Ok(true)
}

/// Deletes the oldest backups until `count` remain, never the two newest: the copy reported last,
/// and the newest before it, whose data may be in no other file.
/// Best effort, so it never blocks startup: a backup another program holds open stays, and a
/// later start tries again.
fn prune_backups(backups: &Path, count: usize) {
    let names = backup_names(backups).unwrap_or_default();
    let mut excess = names.len().saturating_sub(count);
    for name in names.iter().rev().skip(2).rev() {
        if excess == 0 {
            break;
        }
        if fs::remove_file(backups.join(name)).is_ok() {
            excess -= 1;
        }
    }
}

/// The extension of an export file name, `None` for any other name.
fn export_extension(name: &str) -> Option<&'static str> {
    EXPORT_EXTENSIONS
        .into_iter()
        .find(|extension| name.ends_with(extension))
}

fn is_export_name(name: &str) -> bool {
    export_extension(name).is_some_and(|extension| name.len() > extension.len())
        && !name.starts_with('.')
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::temp_dir;

    fn names(dir: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(dir)
            .unwrap()
            .map(|e| e.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        names
    }

    /// `open` as one process start: a fresh lock, released when the call returns.
    fn open(dir: &Path) -> io::Result<Option<Vec<u8>>> {
        super::open(dir, PAGE, &DataLock::new())
    }

    fn save(dir: &Path, bytes: &[u8]) -> io::Result<()> {
        super::save(dir, bytes, PAGE, &DataLock::new())
    }

    /// `save` whose flush to the disk does `flush` instead.
    fn save_flushing(
        dir: &Path,
        bytes: &[u8],
        flush: impl FnOnce(&fs::File) -> io::Result<()>,
    ) -> io::Result<()> {
        save_with(dir, bytes, PAGE, &DataLock::new(), flush)
    }

    fn backup(dir: &Path, stamp: &str) -> io::Result<String> {
        super::backup(dir, stamp, &DataLock::new())
    }

    /// `backup` whose flush of the copy to the disk does `flush` instead.
    fn backup_flushing(
        dir: &Path,
        stamp: &str,
        flush: impl FnOnce(&fs::File) -> io::Result<()>,
    ) -> io::Result<String> {
        backup_with(dir, stamp, &DataLock::new(), flush)
    }

    /// The page (webview load) the tests open and save from.
    const PAGE: &str = "page-1";

    /// Long enough for a command that is not held off to finish on any disk.
    const HELD_OFF: std::time::Duration = std::time::Duration::from_millis(200);

    #[test]
    fn each_file_command_waits_while_another_one_runs() {
        let dir = temp_dir();
        let lock = DataLock::new();
        super::save(&dir, &db("before"), PAGE, &lock).unwrap();
        let commands: [(&str, &(dyn Fn() -> io::Result<()> + Sync)); 3] = [
            ("save", &|| super::save(&dir, &db("after"), PAGE, &lock)),
            ("backup", &|| {
                super::backup(&dir, "20261006-080000", &lock).map(drop)
            }),
            ("open", &|| super::open(&dir, PAGE, &lock).map(drop)),
        ];
        for (name, command) in commands {
            std::thread::scope(|scope| {
                let running = lock.hold();
                let waiting = scope.spawn(command);
                std::thread::sleep(HELD_OFF);
                assert!(!waiting.is_finished(), "{name} ran while held off");
                drop(running);
                waiting.join().unwrap().unwrap();
            });
        }
    }

    #[test]
    fn two_saves_at_once_never_mix_their_files() {
        let dir = temp_dir();
        let lock = DataLock::new();
        let writers = 8;
        let barrier = std::sync::Barrier::new(writers);
        for _ in 0..3 {
            std::thread::scope(|scope| {
                for n in 0..writers {
                    let (dir, lock, barrier) = (&dir, &lock, &barrier);
                    scope.spawn(move || {
                        let bytes = vec![b'a' + n as u8; 1 << 20];
                        barrier.wait();
                        super::save(dir, &bytes, PAGE, lock).unwrap();
                    });
                }
            });
            let file = fs::read(dir.join(DB_FILE)).unwrap();
            assert_eq!(file.len(), 1 << 20);
            assert!(file.iter().all(|byte| *byte == file[0]), "mixed file");
            assert_eq!(names(&dir), vec![DB_FILE]);
        }
    }

    #[test]
    fn two_backups_at_once_write_one_copy() {
        let dir = temp_dir();
        let lock = DataLock::new();
        save(&dir, &db("data")).unwrap();
        let barrier = std::sync::Barrier::new(2);
        let copies: Vec<String> = std::thread::scope(|scope| {
            let threads: Vec<_> = ["20261006-080000", "20261006-080001"]
                .into_iter()
                .map(|stamp| {
                    let (dir, lock, barrier) = (&dir, &lock, &barrier);
                    scope.spawn(move || {
                        barrier.wait();
                        super::backup(dir, stamp, lock).unwrap()
                    })
                })
                .collect();
            threads.into_iter().map(|t| t.join().unwrap()).collect()
        });
        assert_eq!(copies[0], copies[1]);
        assert_eq!(names(&dir.join(BACKUP_DIR)), vec![copies[0].clone()]);
    }

    /// A database file whose content is `tag` after the SQLite header.
    fn db(tag: &str) -> Vec<u8> {
        [b"SQLite format 3\0".as_slice(), tag.as_bytes()].concat()
    }

    /// Ten starts on ten different files: backups `project2c-s<1..10>-202609<10..19>-080000.db`.
    fn ten_backups(dir: &Path) {
        for day in 10..20 {
            save(dir, &db(&format!("day {day}"))).unwrap();
            backup(dir, &format!("202609{day}-080000")).unwrap();
        }
    }

    #[test]
    fn open_without_a_file_creates_the_folder_and_returns_none() {
        let dir = temp_dir();
        assert_eq!(open(&dir).unwrap(), None);
        assert!(dir.is_dir());
        assert!(!dir.join(BACKUP_DIR).exists());
    }

    #[test]
    fn save_then_open_returns_the_saved_bytes_and_leaves_no_tmp_file() {
        let dir = temp_dir();
        save(&dir, &db("first")).unwrap();
        save(&dir, &db("second")).unwrap();
        assert_eq!(names(&dir), vec![DB_FILE]);
        assert_eq!(open(&dir).unwrap(), Some(db("second")));
    }

    #[test]
    fn open_leaves_the_backup_to_the_app_once_it_opened_the_file() {
        // A file damaged inside still has the SQLite header: only the app can tell, so the app
        // backs it up after opening it (DR-51), and a damaged file never becomes the newest copy.
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        assert_eq!(open(&dir).unwrap(), Some(db("data")));
        assert!(!dir.join(BACKUP_DIR).exists());
    }

    #[test]
    fn backup_copies_the_saved_file_and_returns_its_name() {
        let dir = temp_dir();
        save(&dir, &db("before reload")).unwrap();
        let name = backup(&dir, "20260927-101500").unwrap();
        assert_eq!(name, "project2c-s00000001-20260927-101500.db");
        assert_eq!(
            fs::read(dir.join(BACKUP_DIR).join(&name)).unwrap(),
            db("before reload")
        );
    }

    #[test]
    fn backup_of_an_already_copied_file_returns_the_existing_copy() {
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        backup(&dir, "20260927-080000").unwrap();
        assert_eq!(
            backup(&dir, "20260927-101500").unwrap(),
            "project2c-s00000001-20260927-080000.db"
        );
        assert_eq!(
            names(&dir.join(BACKUP_DIR)),
            vec!["project2c-s00000001-20260927-080000.db"]
        );
    }

    #[test]
    fn backup_keeps_only_the_ten_newest_backups() {
        let dir = temp_dir();
        ten_backups(&dir);
        save(&dir, &db("before reload")).unwrap();
        backup(&dir, "20260927-101500").unwrap();
        let kept = names(&dir.join(BACKUP_DIR));
        assert_eq!(kept.len(), 10);
        assert_eq!(kept[9], "project2c-s00000011-20260927-101500.db");
    }

    #[test]
    fn backup_reusing_a_copy_still_keeps_only_the_ten_newest() {
        // Eleven left by a prune another program held off: the next start on an unchanged file
        // reuses its copy and prunes again (DR-31).
        let dir = temp_dir();
        ten_backups(&dir);
        let backups = dir.join(BACKUP_DIR);
        let eleventh = backup_name(11, "20260927-080000");
        fs::write(backups.join(&eleventh), db("latest")).unwrap();
        save(&dir, &db("latest")).unwrap();
        assert_eq!(backup(&dir, "20260927-090000").unwrap(), eleventh);
        let kept = backup_names(&backups).unwrap();
        assert_eq!(kept.len(), 10);
        assert_eq!(kept[0], "project2c-s00000002-20260911-080000.db");
    }

    #[test]
    fn backup_reusing_the_oldest_copy_keeps_it_and_prunes_the_next() {
        let dir = temp_dir();
        ten_backups(&dir);
        let backups = dir.join(BACKUP_DIR);
        fs::write(
            backups.join(backup_name(11, "20260927-080000")),
            db("latest"),
        )
        .unwrap();
        save(&dir, &db("day 10")).unwrap();
        let renumbered = "project2c-s00000012-20260910-080000.db";
        assert_eq!(backup(&dir, "20260927-090000").unwrap(), renumbered);
        let kept = backup_names(&backups).unwrap();
        assert_eq!(kept.len(), 10);
        assert_eq!(kept[0], "project2c-s00000003-20260912-080000.db");
        assert_eq!(kept[9], renumbered);
    }

    #[test]
    fn a_backup_put_back_is_the_newest_again_and_outlives_nine_more() {
        // The app tells the user the name it gets, so that copy must still be there at the next
        // start, however old the backup the user went back to was (DR6-215).
        for day in 10..19 {
            let dir = temp_dir();
            ten_backups(&dir);
            let backups = dir.join(BACKUP_DIR);
            let put_back = db(&format!("day {day}"));
            save(&dir, &put_back).unwrap();
            let copy = backup(&dir, "20260927-080000").unwrap();
            assert_eq!(copy, format!("project2c-s00000011-202609{day}-080000.db"));
            assert_eq!(latest_backup(&dir).as_ref(), Some(&copy));
            assert_eq!(names(&backups).len(), 10);
            for later in 0..9 {
                save(&dir, &db(&format!("later {later}"))).unwrap();
                backup(&dir, "20260928-080000").unwrap();
            }
            assert_eq!(fs::read(backups.join(&copy)).unwrap(), put_back);
        }
    }

    #[test]
    fn of_two_identical_copies_the_newer_one_goes_past_the_highest_number() {
        let dir = temp_dir();
        let backups = dir.join(BACKUP_DIR);
        fs::create_dir_all(&backups).unwrap();
        for (name, tag) in [
            ("project2c-s00000002-20260902-080000.db", "put back"),
            ("project2c-s00000005-20260905-080000.db", "put back"),
            ("project2c-s00000009-20260909-080000.db", "other"),
        ] {
            fs::write(backups.join(name), db(tag)).unwrap();
        }
        save(&dir, &db("put back")).unwrap();
        // The second backup finds that copy the newest already and changes nothing.
        for stamp in ["20260927-080000", "20260927-090000"] {
            let copy = backup(&dir, stamp).unwrap();
            assert_eq!(copy, "project2c-s00000010-20260905-080000.db");
            assert_eq!(
                names(&backups),
                [
                    "project2c-s00000002-20260902-080000.db",
                    "project2c-s00000009-20260909-080000.db",
                    "project2c-s00000010-20260905-080000.db",
                ]
            );
        }
    }

    #[test]
    fn the_newest_copy_keeps_its_name_next_to_a_folder_named_like_a_later_backup() {
        // The next number counts that folder, so "the newest" is not "the next number less one".
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        let copy = backup(&dir, "20261001-080000").unwrap();
        let backups = dir.join(BACKUP_DIR);
        fs::create_dir_all(backups.join(backup_name(99, "20261001-000000"))).unwrap();
        let before = names(&backups);
        assert_eq!(backup(&dir, "20261002-080000").unwrap(), copy);
        assert_eq!(names(&backups), before);
    }

    /// Keeps the backup at `path` readable but not to be renamed or deleted until this drops:
    /// another program holds it, or on macOS, where none can, Finder's "Locked".
    #[cfg(windows)]
    fn pinned(path: &Path) -> fs::File {
        use std::os::windows::fs::OpenOptionsExt;
        const FILE_SHARE_READ: u32 = 1;
        fs::OpenOptions::new()
            .read(true)
            .share_mode(FILE_SHARE_READ)
            .open(path)
            .unwrap()
    }

    #[cfg(not(windows))]
    fn pinned(path: &Path) -> Locked<'_> {
        Locked::new(path)
    }

    #[test]
    fn an_old_copy_that_cannot_be_renamed_is_copied_again() {
        // Its old name would be the next one pruned, so it is never the name the app gets.
        let dir = temp_dir();
        ten_backups(&dir);
        let backups = dir.join(BACKUP_DIR);
        let old = backups.join("project2c-s00000001-20260910-080000.db");
        save(&dir, &db("day 10")).unwrap();
        let held = pinned(&old);
        let full = backup_flushing(&dir, "20260927-080000", |_| {
            Err(io::Error::from(ErrorKind::StorageFull))
        });
        let copy = backup(&dir, "20260927-090000");
        drop(held);
        assert_eq!(full.unwrap_err().to_string(), DISK_FULL);
        let copy = copy.unwrap();
        assert_eq!(copy, "project2c-s00000011-20260927-090000.db");

        save(&dir, &db("latest")).unwrap();
        backup(&dir, "20260928-080000").unwrap();
        assert_eq!(fs::read(backups.join(&copy)).unwrap(), db("day 10"));
        assert_eq!(names(&backups).len(), 10);
    }

    #[test]
    fn going_back_to_an_old_copy_keeps_the_newest_when_the_older_ones_cannot_go() {
        // The data the user goes back from is in no other file. Nine older copies are held: the
        // one put back is one of them (copied again), then a free one (renumbered).
        for (put_back, newest) in [("day 12", "day 19"), ("day 19", "latest")] {
            let dir = temp_dir();
            ten_backups(&dir);
            let backups = dir.join(BACKUP_DIR);
            let mut older: Vec<PathBuf> = names(&backups).iter().map(|n| backups.join(n)).collect();
            older.pop();
            let held: Vec<_> = older.iter().map(|path| pinned(path)).collect();
            for data in [newest, put_back] {
                save(&dir, &db(data)).unwrap();
                backup(&dir, "20260928-080000").unwrap();
            }
            drop(held);
            let kept = names(&backups)
                .iter()
                .any(|name| fs::read(backups.join(name)).unwrap() == db(newest));
            assert!(kept, "{newest} is gone after going back to {put_back}");
        }
    }

    #[test]
    fn a_prune_that_can_delete_no_other_backup_leaves_the_copy_just_reused() {
        // Eleven copies, all but the one reused held: the newest, then the oldest (renumbered).
        // Still there after the next start too, on other data.
        for reused in [10, 0] {
            let dir = temp_dir();
            ten_backups(&dir);
            let backups = dir.join(BACKUP_DIR);
            let eleventh = backup_name(11, "20260927-080000");
            fs::write(backups.join(eleventh), db("latest")).unwrap();
            let mut others: Vec<PathBuf> =
                names(&backups).iter().map(|n| backups.join(n)).collect();
            let data = fs::read(others.remove(reused)).unwrap();
            save(&dir, &data).unwrap();
            let held: Vec<_> = others.iter().map(|path| pinned(path)).collect();
            let copy = backup(&dir, "20260928-080000").unwrap();
            assert_eq!(names(&backups).len(), 11);
            save(&dir, &db("next start")).unwrap();
            backup(&dir, "20260929-080000").unwrap();
            drop(held);
            assert_eq!(fs::read(backups.join(copy)).unwrap(), data);
        }
    }

    #[test]
    fn backup_makes_room_before_it_writes_the_copy() {
        // A nearly full disk then only needs room for the copy over the one it replaces (DR-57).
        let dir = temp_dir();
        ten_backups(&dir);
        let backups = dir.join(BACKUP_DIR);
        // A folder under the copy's `.tmp` name makes the write fail, like a full disk.
        let tmp = tmp_name(&backup_name(11, "20260927-080000"));
        fs::create_dir_all(backups.join(&tmp)).unwrap();
        save(&dir, &db("latest")).unwrap();
        assert!(backup(&dir, "20260927-080000").is_err());
        let kept = backup_names(&backups).unwrap();
        assert_eq!(kept.len(), 9);
        assert_eq!(kept[0], "project2c-s00000002-20260911-080000.db");
    }

    #[test]
    fn a_full_disk_is_reported_as_disk_full() {
        let full = disk_full(io::Error::from(ErrorKind::StorageFull));
        assert_eq!(full.kind(), ErrorKind::StorageFull);
        assert_eq!(full.to_string(), DISK_FULL);
        // Windows `ERROR_HANDLE_DISK_FULL` and `ERROR_DISK_FULL`.
        #[cfg(windows)]
        for code in [39, 112] {
            let full = disk_full(io::Error::from_raw_os_error(code));
            assert_eq!(full.to_string(), DISK_FULL, "os error {code}");
        }
        let other = disk_full(io::Error::from(ErrorKind::PermissionDenied));
        assert_eq!(other.kind(), ErrorKind::PermissionDenied);
        assert_ne!(other.to_string(), DISK_FULL);
    }

    #[test]
    fn a_save_that_finds_the_disk_full_is_reported_as_disk_full() {
        // The save warning then tells to free some room, not to look for a program (DR6-07).
        let dir = temp_dir();
        save(&dir, &db("old")).unwrap();
        let error =
            save_flushing(&dir, &db("new"), |_| Err(ErrorKind::StorageFull.into())).unwrap_err();
        assert_eq!(error.kind(), ErrorKind::StorageFull);
        assert_eq!(error.to_string(), DISK_FULL);
        assert_eq!(fs::read(dir.join(DB_FILE)).unwrap(), db("old"));
    }

    #[test]
    fn a_backup_that_finds_the_disk_full_is_reported_as_disk_full() {
        // The startup page then tells the disk is full, not that the file could not be backed up
        // for some other reason (DR6-07, DR6-138).
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        let error = backup_flushing(&dir, "20261001-080000", |_| {
            Err(ErrorKind::StorageFull.into())
        })
        .unwrap_err();
        assert_eq!(error.kind(), ErrorKind::StorageFull);
        assert_eq!(error.to_string(), DISK_FULL);
        assert!(names(&dir.join(BACKUP_DIR)).is_empty());
    }

    #[test]
    fn a_save_flushes_the_written_file_to_the_disk_before_it_replaces_the_old_one() {
        let dir = temp_dir();
        save(&dir, &db("old")).unwrap();
        // A flush that fails: the save fails, the old file stays, no `.tmp` is left.
        let error = save_flushing(&dir, &db("new"), |_| Err(io::Error::other("flush failed")));
        assert_eq!(error.unwrap_err().to_string(), "flush failed");
        assert_eq!(fs::read(dir.join(DB_FILE)).unwrap(), db("old"));
        assert_eq!(names(&dir), vec![DB_FILE]);

        // The flush runs on the whole new file while the old one is still in place.
        let mut flushed = false;
        save_flushing(&dir, &db("new"), |file| {
            assert_eq!(file.metadata()?.len(), db("new").len() as u64);
            assert_eq!(fs::read(dir.join(DB_FILE))?, db("old"));
            flushed = true;
            Ok(())
        })
        .unwrap();
        assert!(flushed);
        assert_eq!(fs::read(dir.join(DB_FILE)).unwrap(), db("new"));
    }

    #[test]
    fn a_whole_file_out_of_reach_is_reported_by_its_cause() {
        // Another program holds it: Windows `ERROR_SHARING_VIOLATION`, `ERROR_LOCK_VIOLATION`.
        #[cfg(windows)]
        for code in [32, 33] {
            let held = out_of_reach(io::Error::from_raw_os_error(code));
            assert_eq!(held.to_string(), FILE_IN_USE, "os error {code}");
        }
        // Windows `ERROR_ACCESS_DENIED` among others: the app may not write the data folder.
        let denied = out_of_reach(io::Error::from(ErrorKind::PermissionDenied));
        assert_eq!(denied.kind(), ErrorKind::PermissionDenied);
        assert_eq!(denied.to_string(), ACCESS_DENIED);
        // A file that is missing, damaged or another process's keeps its own error.
        for kind in [
            ErrorKind::NotFound,
            ErrorKind::InvalidData,
            ErrorKind::StorageFull,
        ] {
            assert_eq!(out_of_reach(io::Error::from(kind)).kind(), kind);
        }
        let open = out_of_reach(io::Error::new(ErrorKind::ResourceBusy, ALREADY_OPEN));
        assert_eq!(open.to_string(), ALREADY_OPEN);
    }

    #[test]
    fn backup_of_a_file_of_the_same_size_that_differs_only_at_the_end_writes_a_copy() {
        // Compared block by block (DR-53): a partial last block and a late difference still count.
        let dir = temp_dir();
        let mut bytes = db(&"x".repeat(3 * COMPARE_BLOCK));
        save(&dir, &bytes).unwrap();
        let first = backup(&dir, "20261006-080000").unwrap();
        *bytes.last_mut().unwrap() = b'y';
        save(&dir, &bytes).unwrap();
        let second = backup(&dir, "20261006-080001").unwrap();
        assert_ne!(second, first);
        assert_eq!(fs::read(dir.join(BACKUP_DIR).join(second)).unwrap(), bytes);
    }

    #[test]
    fn backup_of_a_file_a_longer_backup_starts_with_writes_a_copy() {
        // Only a copy with exactly the same bytes is reused, not one that goes on after them.
        let dir = temp_dir();
        save(&dir, &db("data and more")).unwrap();
        let longer = backup(&dir, "20261006-080000").unwrap();
        save(&dir, &db("data")).unwrap();
        let copy = backup(&dir, "20261006-080001").unwrap();
        assert_ne!(copy, longer);
        assert_eq!(
            fs::read(dir.join(BACKUP_DIR).join(copy)).unwrap(),
            db("data")
        );
    }

    #[test]
    fn backup_without_a_file_is_an_error() {
        let dir = temp_dir();
        fs::create_dir_all(&dir).unwrap();
        assert_eq!(
            backup(&dir, "20260927-101500").unwrap_err().kind(),
            ErrorKind::NotFound
        );
    }

    #[test]
    fn backups_keep_the_ten_newest_and_leave_other_files_alone() {
        let dir = temp_dir();
        let backups = dir.join(BACKUP_DIR);
        fs::create_dir_all(&backups).unwrap();
        fs::write(backups.join("notes.txt"), b"not a backup").unwrap();
        for day in 10..22 {
            save(&dir, &db(&format!("day {day}"))).unwrap();
            backup(&dir, &format!("202609{day}-080000")).unwrap();
        }
        let kept = names(&backups);
        assert_eq!(kept.len(), 11);
        assert_eq!(kept[0], "notes.txt");
        assert_eq!(kept[1], "project2c-s00000003-20260912-080000.db");
        assert_eq!(kept[10], "project2c-s00000012-20260921-080000.db");
    }

    #[test]
    fn backup_prunes_only_backups_it_named() {
        let dir = temp_dir();
        let backups = dir.join(BACKUP_DIR);
        fs::create_dir_all(backups.join("project2c-20260101-000000.db")).unwrap();
        let foreign = [
            // Named before the numbers existed (R2-02: no longer read as backups).
            "project2c-20260101-080000.db",
            "project2c-000-important.db",
            "project2c-notes.db",
            "project2c-20260101-00000x.db",
            "project2c-20260101-000000-x.db",
            "project2c-20260101-000000-0.db",
            "project2c-s-20260101-000000.db",
            "project2c-s1x-20260101-000000.db",
            "project2c-s00000099-20260101.db",
            "project2c-s00000099-20260101-000000-1.db",
        ];
        for name in foreign {
            fs::write(backups.join(name), b"keep").unwrap();
        }
        for day in 10..22 {
            save(&dir, &db(&format!("day {day}"))).unwrap();
            backup(&dir, &format!("202609{day}-080000")).unwrap();
        }
        let kept = names(&backups);
        assert_eq!(kept.len(), 21);
        for name in foreign {
            assert_eq!(fs::read(backups.join(name)).unwrap(), b"keep", "{name}");
        }
        assert!(backups.join("project2c-20260101-000000.db").is_dir());
        assert!(backups
            .join("project2c-s00000003-20260912-080000.db")
            .exists());
        assert!(!backups
            .join("project2c-s00000002-20260911-080000.db")
            .exists());
    }

    #[test]
    fn a_folder_named_like_a_backup_costs_no_backup() {
        // Made by hand or by a sync tool, it is no copy: counted as one, it would push a real
        // backup out (DR6-138).
        let dir = temp_dir();
        ten_backups(&dir);
        let backups = dir.join(BACKUP_DIR);
        let folder = backup_name(5, "20261001-000001");
        fs::create_dir_all(backups.join(&folder)).unwrap();
        save(&dir, &db("latest")).unwrap();
        let copy = backup(&dir, "20261001-080000").unwrap();
        let files: Vec<String> = names(&backups)
            .into_iter()
            .filter(|name| backups.join(name).is_file())
            .collect();
        assert_eq!(files.len(), KEEP_BACKUPS);
        assert_eq!(files[0], "project2c-s00000002-20260911-080000.db");
        assert_eq!(files[9], copy);
        assert!(backups.join(&folder).is_dir());
    }

    #[test]
    fn two_backups_in_the_same_second_are_both_kept() {
        let dir = temp_dir();
        let backups = dir.join(BACKUP_DIR);
        for version in ["a", "b", "c"] {
            save(&dir, &db(version)).unwrap();
            backup(&dir, "20260927-080000").unwrap();
        }
        assert_eq!(
            fs::read(backups.join("project2c-s00000001-20260927-080000.db")).unwrap(),
            db("a")
        );
        assert_eq!(
            fs::read(backups.join("project2c-s00000002-20260927-080000.db")).unwrap(),
            db("b")
        );
        assert_eq!(
            fs::read(backups.join("project2c-s00000003-20260927-080000.db")).unwrap(),
            db("c")
        );
        // Eight later backups push out one: the first written in that second.
        for day in 10..18 {
            save(&dir, &db(&format!("day {day}"))).unwrap();
            backup(&dir, &format!("202610{day}-080000")).unwrap();
        }
        assert!(!backups
            .join("project2c-s00000001-20260927-080000.db")
            .exists());
        assert!(backups
            .join("project2c-s00000002-20260927-080000.db")
            .exists());
    }

    #[test]
    fn open_refuses_an_empty_database_file() {
        let dir = temp_dir();
        save(&dir, b"").unwrap();
        let error = open(&dir).unwrap_err();
        assert_eq!(error.kind(), ErrorKind::InvalidData);
        assert!(!dir.join(BACKUP_DIR).exists());
    }

    #[test]
    fn open_refuses_a_file_that_is_not_sqlite_without_touching_the_backups() {
        let dir = temp_dir();
        ten_backups(&dir);
        let before = names(&dir.join(BACKUP_DIR));
        save(&dir, b"not a database").unwrap();
        let error = open(&dir).unwrap_err();
        assert_eq!(error.kind(), ErrorKind::InvalidData);
        assert_eq!(names(&dir.join(BACKUP_DIR)), before);
    }

    #[test]
    fn restarts_on_an_unchanged_file_keep_the_older_backups() {
        // Every start backs the file up once the app opened it: starts that changed nothing must
        // not push out the older backups.
        let dir = temp_dir();
        ten_backups(&dir);
        save(&dir, &db("damaged")).unwrap();
        for minute in 10..20 {
            backup(&dir, &format!("20260927-08{minute}00")).unwrap();
        }
        let backups = dir.join(BACKUP_DIR);
        let kept = names(&backups);
        assert_eq!(kept.len(), 10);
        let damaged = kept
            .iter()
            .filter(|name| fs::read(backups.join(name)).unwrap() == db("damaged"))
            .count();
        assert_eq!(damaged, 1);
    }

    #[test]
    fn a_missing_file_with_backups_left_is_an_error_not_a_first_start() {
        // Quarantined or deleted by mistake: a new database would push the backups out.
        let dir = temp_dir();
        ten_backups(&dir);
        let before = names(&dir.join(BACKUP_DIR));
        fs::remove_file(dir.join(DB_FILE)).unwrap();
        let error = open(&dir).unwrap_err();
        assert_eq!(error.kind(), ErrorKind::NotFound);
        assert_eq!(names(&dir.join(BACKUP_DIR)), before);
        assert!(!dir.join(DB_FILE).exists());
    }

    #[test]
    fn a_missing_file_with_only_foreign_files_in_backups_is_a_first_start() {
        let dir = temp_dir();
        let backups = dir.join(BACKUP_DIR);
        fs::create_dir_all(&backups).unwrap();
        fs::write(backups.join("notes.txt"), b"not a backup").unwrap();
        assert_eq!(open(&dir).unwrap(), None);
    }

    #[test]
    fn a_missing_file_with_only_a_folder_named_like_a_backup_is_a_first_start() {
        // No copy of a lost file is there to keep (DR6-138).
        let dir = temp_dir();
        fs::create_dir_all(dir.join(BACKUP_DIR).join(backup_name(1, "20261001-080000"))).unwrap();
        assert_eq!(open(&dir).unwrap(), None);
    }

    #[test]
    fn a_missing_file_with_a_backups_folder_it_cannot_list_is_an_error_not_a_first_start() {
        // A file under the folder's name cannot be listed on any platform, like a folder whose
        // access list refuses it: the folder may hold copies of the lost file.
        let dir = temp_dir();
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join(BACKUP_DIR), b"not a folder").unwrap();
        let error = open(&dir).unwrap_err();
        assert!(error.to_string().contains("cannot be read"), "{error}");
        assert_eq!(names(&dir), vec![BACKUP_DIR, LOCK_FILE]);
    }

    #[test]
    fn a_backup_made_with_the_clock_set_back_is_kept() {
        let dir = temp_dir();
        ten_backups(&dir);
        save(&dir, &db("latest")).unwrap();
        backup(&dir, "20250101-080000").unwrap();
        let backups = dir.join(BACKUP_DIR);
        assert_eq!(names(&backups).len(), 10);
        assert_eq!(
            fs::read(backups.join("project2c-s00000011-20250101-080000.db")).unwrap(),
            db("latest")
        );
    }

    #[test]
    fn a_clock_going_back_and_forth_keeps_the_ten_last_written_backups() {
        let dir = temp_dir();
        let stamps = [
            "20260927-080000",
            "20000101-000000",
            "20260101-120000",
            "19991231-235959",
            "20260927-080000",
            "20301231-000000",
            "20000101-000000",
            "20100505-050505",
            "20260926-080000",
            "20000102-000000",
            "20260928-080000",
            "19990101-000000",
            "20260927-075959",
            "20000101-000000",
            "20150615-101010",
        ];
        for (i, stamp) in stamps.iter().enumerate() {
            save(&dir, &db(&format!("start {i}"))).unwrap();
            backup(&dir, stamp).unwrap();
        }
        let expected: Vec<String> = (1..)
            .zip(stamps)
            .skip(stamps.len() - KEEP_BACKUPS)
            .map(|(seq, stamp)| backup_name(seq, stamp))
            .collect();
        assert_eq!(backup_names(&dir.join(BACKUP_DIR)).unwrap(), expected);
        // The zero-padded number also lists the folder in order.
        assert_eq!(names(&dir.join(BACKUP_DIR)), expected);
    }

    #[test]
    fn next_seq_is_one_past_the_highest_numbered_backup() {
        let dir = temp_dir();
        assert_eq!(next_seq(&dir).unwrap(), 1);
        fs::create_dir_all(&dir).unwrap();
        assert_eq!(next_seq(&dir).unwrap(), 1);
        fs::write(dir.join("project2c-s00000077-2026.db"), b"foreign").unwrap();
        assert_eq!(next_seq(&dir).unwrap(), 1);
        // Lower numbers already pruned: counting goes on from the highest left.
        fs::write(dir.join(backup_name(5, "20260927-080000")), b"x").unwrap();
        fs::write(dir.join(backup_name(9, "20000101-000000")), b"x").unwrap();
        assert_eq!(next_seq(&dir).unwrap(), 10);
        // A folder squatting on a numbered name is never written over.
        fs::create_dir_all(dir.join(backup_name(12, "20000101-000000"))).unwrap();
        assert_eq!(next_seq(&dir).unwrap(), 13);
    }

    #[cfg(windows)]
    #[test]
    fn a_locked_old_backup_does_not_block_a_backup() {
        use std::os::windows::fs::OpenOptionsExt;
        let dir = temp_dir();
        ten_backups(&dir);
        let backups = dir.join(BACKUP_DIR);
        let oldest = backups.join("project2c-s00000001-20260910-080000.db");
        // Another program (a SQLite browser, an antivirus scan) holds the file open.
        let _lock = fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(&oldest)
            .unwrap();
        save(&dir, &db("latest")).unwrap();
        assert_eq!(
            backup(&dir, "20260927-080000").unwrap(),
            "project2c-s00000011-20260927-080000.db"
        );
        assert_eq!(names(&backups).len(), 10);
        assert!(oldest.exists());
        assert!(!backups
            .join("project2c-s00000002-20260911-080000.db")
            .exists());
    }

    #[cfg(windows)]
    #[test]
    fn a_prune_held_off_is_done_by_the_next_backup_of_the_unchanged_file() {
        use std::os::windows::fs::OpenOptionsExt;
        let dir = temp_dir();
        ten_backups(&dir);
        let backups = dir.join(BACKUP_DIR);
        // Every older backup is held open by another program, so none of them can go.
        let held: Vec<fs::File> = names(&backups)
            .iter()
            .map(|name| {
                fs::OpenOptions::new()
                    .read(true)
                    .share_mode(0)
                    .open(backups.join(name))
                    .unwrap()
            })
            .collect();
        save(&dir, &db("latest")).unwrap();
        let name = backup(&dir, "20260927-080000").unwrap();
        assert_eq!(fs::read(backups.join(&name)).unwrap(), db("latest"));
        assert_eq!(names(&backups).len(), 11);

        // Released: the next start on the unchanged file prunes again (DR-31).
        drop(held);
        assert_eq!(backup(&dir, "20260927-090000").unwrap(), name);
        let kept = names(&backups);
        assert_eq!(kept.len(), 10);
        assert_eq!(kept[0], "project2c-s00000002-20260911-080000.db");
    }

    #[cfg(windows)]
    #[test]
    fn open_while_another_process_holds_the_lock_touches_nothing() {
        use std::os::windows::fs::OpenOptionsExt;
        let dir = temp_dir();
        save(&dir, &db("changed")).unwrap();
        let other = fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .share_mode(0)
            .open(dir.join(LOCK_FILE))
            .unwrap();
        fs::write(dir.join("project2c.db.tmp"), b"being written").unwrap();

        let error = open(&dir).unwrap_err();
        assert_eq!(error.kind(), ErrorKind::ResourceBusy);
        assert_eq!(error.to_string(), ALREADY_OPEN);
        assert_eq!(fs::read(dir.join(DB_FILE)).unwrap(), db("changed"));
        assert_eq!(
            fs::read(dir.join("project2c.db.tmp")).unwrap(),
            b"being written"
        );

        drop(other);
        assert_eq!(open(&dir).unwrap(), Some(db("changed")));
        assert!(!dir.join("project2c.db.tmp").exists());
    }

    /// Opens `path` as another program does that lets no one else in (a sync or backup tool, an
    /// antivirus scan, a SQLite browser).
    #[cfg(windows)]
    fn hold(path: &Path) -> fs::File {
        use std::os::windows::fs::OpenOptionsExt;
        fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(path)
            .unwrap()
    }

    #[cfg(windows)]
    #[test]
    fn open_reports_a_database_file_another_program_holds_as_in_use() {
        // The file is whole: the app must not tell to copy a backup over it (DR6-07).
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        let holder = hold(&dir.join(DB_FILE));
        let error = open(&dir).unwrap_err();
        assert_eq!(error.kind(), ErrorKind::ResourceBusy);
        assert_eq!(error.to_string(), FILE_IN_USE);

        drop(holder);
        assert_eq!(open(&dir).unwrap(), Some(db("data")));
    }

    #[cfg(windows)]
    #[test]
    fn open_reports_a_db_tmp_another_program_holds_as_in_use() {
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        fs::write(dir.join("project2c.db.tmp"), b"half").unwrap();
        let holder = hold(&dir.join("project2c.db.tmp"));
        assert_eq!(open(&dir).unwrap_err().to_string(), FILE_IN_USE);

        drop(holder);
        assert_eq!(open(&dir).unwrap(), Some(db("data")));
        assert!(!dir.join("project2c.db.tmp").exists());
    }

    #[cfg(windows)]
    #[test]
    fn open_reports_a_data_folder_it_may_not_write_as_access_denied() {
        // A read-only lock file, as in a folder copied from a read-only place: the database file
        // is whole (DR6-07).
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        let lock_file = dir.join(LOCK_FILE);
        fs::write(&lock_file, b"").unwrap();
        let writable = fs::metadata(&lock_file).unwrap().permissions();
        let mut read_only = writable.clone();
        read_only.set_readonly(true);
        fs::set_permissions(&lock_file, read_only).unwrap();
        let error = open(&dir).unwrap_err();
        fs::set_permissions(&lock_file, writable).unwrap();
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), ACCESS_DENIED);

        assert_eq!(open(&dir).unwrap(), Some(db("data")));
    }

    #[test]
    fn open_reports_a_data_folder_it_may_not_create_as_access_denied() {
        // The exe in Program Files or on a read-only drive: Windows refuses to create the data
        // folder (DR6-07).
        let dir = temp_dir();
        let error = open_with(&dir, PAGE, &DataLock::new(), |_| {
            Err(io::Error::from(ErrorKind::PermissionDenied))
        })
        .unwrap_err();
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), ACCESS_DENIED);
        assert!(!dir.exists());
    }

    #[cfg(windows)]
    #[test]
    fn open_reports_a_read_only_database_file_as_access_denied() {
        // It reads fine, but no save could replace it (DR6-74); the file is whole.
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        let file = dir.join(DB_FILE);
        let writable = fs::metadata(&file).unwrap().permissions();
        let mut read_only = writable.clone();
        read_only.set_readonly(true);
        fs::set_permissions(&file, read_only).unwrap();
        let error = open(&dir).unwrap_err();
        fs::set_permissions(&file, writable).unwrap();
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), ACCESS_DENIED);
        assert_eq!(fs::read(&file).unwrap(), db("data"));

        assert_eq!(open(&dir).unwrap(), Some(db("data")));
    }

    /// Everyone is refused `rights` (`icacls` letters) on `path` until this drops, so a test that
    /// fails still leaves the file or folder as it was. By SID, not by name: no account is looked
    /// up, and the refusal reaches whoever runs the test, an administrator included.
    #[cfg(windows)]
    struct Denied<'a>(&'a Path);

    #[cfg(windows)]
    impl<'a> Denied<'a> {
        fn new(path: &'a Path, rights: &str) -> Self {
            let output = std::process::Command::new("icacls")
                .arg(path)
                .args(["/deny", &format!("*S-1-1-0:{rights}")])
                .output()
                .unwrap();
            assert!(output.status.success(), "icacls: {output:?}");
            Self(path)
        }
    }

    #[cfg(windows)]
    impl Drop for Denied<'_> {
        fn drop(&mut self) {
            // Never panics: a test that already failed would abort instead of reporting.
            let _ = std::process::Command::new("icacls")
                .arg(self.0)
                .args(["/remove:d", "*S-1-1-0"])
                .output();
        }
    }

    /// A database file that reads fine and is not read-only, yet that nothing can replace: its
    /// access list refuses the right to write into it and to delete it, and the folder's refuses
    /// the right to delete in it (which stands in for the file's own).
    #[cfg(windows)]
    fn refuse_replacing<'a>(dir: &'a Path, file: &'a Path) -> [Denied<'a>; 2] {
        [
            Denied::new(dir, "(DC)"),
            Denied::new(file, "(WD,AD,WA,WEA,DE)"),
        ]
    }

    #[cfg(windows)]
    #[test]
    fn open_reports_a_database_file_its_access_list_does_not_let_the_app_replace_as_access_denied()
    {
        // It reads fine and its attribute is not read-only, yet no save could replace it: a file
        // moved over from another account (DR6-120).
        let dir = temp_dir();
        let file = dir.join(DB_FILE);
        save(&dir, &db("data")).unwrap();
        let denied = refuse_replacing(&dir, &file);
        assert!(!fs::metadata(&file).unwrap().permissions().readonly());
        assert_eq!(fs::read(&file).unwrap(), db("data"));
        let refused = save(&dir, &db("new")).unwrap_err();
        assert_eq!(refused.kind(), ErrorKind::PermissionDenied);
        let error = open(&dir).unwrap_err();
        drop(denied);
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), ACCESS_DENIED);
        assert_eq!(fs::read(&file).unwrap(), db("data"));
        assert_eq!(names(&dir), vec![DB_FILE, LOCK_FILE]);

        assert_eq!(open(&dir).unwrap(), Some(db("data")));
    }

    #[cfg(windows)]
    #[test]
    fn a_save_the_access_list_refuses_is_reported_as_read_only() {
        // The access list changed after the app opened the file: the warning must not send the
        // user looking for a program that holds it (DR6-120).
        let dir = temp_dir();
        let file = dir.join(DB_FILE);
        save(&dir, &db("old")).unwrap();
        let denied = refuse_replacing(&dir, &file);
        let error = save(&dir, &db("new")).unwrap_err();
        drop(denied);
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), READ_ONLY);
        assert_eq!(fs::read(&file).unwrap(), db("old"));
        assert_eq!(names(&dir), vec![DB_FILE]);

        save(&dir, &db("new")).unwrap();
        assert_eq!(fs::read(&file).unwrap(), db("new"));
    }

    #[cfg(windows)]
    #[test]
    fn a_save_after_the_file_turned_read_only_is_reported_as_read_only() {
        // The attribute set while the app runs (a tool, the user): `open` saw a writable file.
        let dir = temp_dir();
        let lock = DataLock::new();
        let file = dir.join(DB_FILE);
        super::save(&dir, &db("old"), PAGE, &lock).unwrap();
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("old")));
        let writable = fs::metadata(&file).unwrap().permissions();
        let mut read_only = writable.clone();
        read_only.set_readonly(true);
        fs::set_permissions(&file, read_only).unwrap();
        let error = super::save(&dir, &db("new"), PAGE, &lock).unwrap_err();
        fs::set_permissions(&file, writable).unwrap();
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), READ_ONLY);
        assert_eq!(fs::read(&file).unwrap(), db("old"));
        assert_eq!(names(&dir), vec![DB_FILE, LOCK_FILE]);

        super::save(&dir, &db("new"), PAGE, &lock).unwrap();
        assert_eq!(fs::read(&file).unwrap(), db("new"));
    }

    #[cfg(windows)]
    #[test]
    fn a_save_a_program_holding_the_file_refuses_keeps_the_error_of_windows() {
        // Neither read-only nor refused by the access list: the program is there, and may let go.
        use std::os::windows::fs::OpenOptionsExt;
        let dir = temp_dir();
        let file = dir.join(DB_FILE);
        save(&dir, &db("old")).unwrap();
        // No sharing at all (NT-DB-09), and the sharing of a SQLite browser: read and write, no
        // delete (K14 of the third deep review).
        for share in [0, 1 | 2] {
            let holder = fs::OpenOptions::new()
                .read(true)
                .share_mode(share)
                .open(&file)
                .unwrap();
            let error = save(&dir, &db("new")).unwrap_err();
            drop(holder);
            assert_ne!(error.to_string(), READ_ONLY, "share {share}");
            assert!(error.raw_os_error().is_some(), "share {share}: {error}");
            assert_eq!(fs::read(&file).unwrap(), db("old"));
            assert_eq!(names(&dir), vec![DB_FILE]);
        }
        save(&dir, &db("new")).unwrap();
        assert_eq!(fs::read(&file).unwrap(), db("new"));
    }

    #[cfg(windows)]
    #[test]
    fn open_opens_a_file_another_program_holds_without_sharing_delete() {
        // The program may let go, and the next save retries: only what stays refused is refused at
        // startup (DR6-120, K14 of the third deep review).
        use std::os::windows::fs::OpenOptionsExt;
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        let _holder = fs::OpenOptions::new()
            .read(true)
            .share_mode(1 | 2)
            .open(dir.join(DB_FILE))
            .unwrap();
        assert_eq!(open(&dir).unwrap(), Some(db("data")));
    }

    #[cfg(windows)]
    #[test]
    fn an_access_list_that_only_refuses_writing_into_the_file_does_not_stop_the_app() {
        // A save writes a new file and renames it over the old one: the right to write into the
        // old one is never asked, so refusing it is no reason to refuse the file (DR6-120).
        let dir = temp_dir();
        let file = dir.join(DB_FILE);
        save(&dir, &db("old")).unwrap();
        let _folder = Denied::new(&dir, "(DC)");
        let _file = Denied::new(&file, "(WD,AD,WA,WEA)");
        assert_eq!(open(&dir).unwrap(), Some(db("old")));
        save(&dir, &db("new")).unwrap();
        assert_eq!(fs::read(&file).unwrap(), db("new"));
    }

    #[cfg(windows)]
    #[test]
    fn open_reports_a_data_folder_that_lets_no_new_file_in_as_access_denied() {
        // The lock file is left from an earlier start, so opening creates nothing, and the file
        // reads fine and may be replaced; yet every save first writes its `.tmp` in the folder.
        let dir = temp_dir();
        let file = dir.join(DB_FILE);
        save(&dir, &db("data")).unwrap();
        fs::write(dir.join(LOCK_FILE), b"").unwrap();
        let denied = Denied::new(&dir, "(WD)");
        assert_eq!(fs::read(&file).unwrap(), db("data"));
        let refused = save(&dir, &db("new")).unwrap_err();
        assert_eq!(refused.kind(), ErrorKind::PermissionDenied);
        let error = open(&dir).unwrap_err();
        drop(denied);
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), ACCESS_DENIED);
        assert_eq!(fs::read(&file).unwrap(), db("data"));
        assert_eq!(names(&dir), vec![DB_FILE, LOCK_FILE]);

        assert_eq!(open(&dir).unwrap(), Some(db("data")));
    }

    #[cfg(windows)]
    #[test]
    fn a_first_start_in_a_data_folder_that_lets_no_new_file_in_is_access_denied() {
        // No database file yet, and the lock file left from an earlier start, so opening creates
        // nothing: the app would make up data that no save could write (PR #764).
        let dir = temp_dir();
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join(LOCK_FILE), b"").unwrap();
        let denied = Denied::new(&dir, "(WD)");
        let refused = save(&dir, &db("new")).unwrap_err();
        assert_eq!(refused.kind(), ErrorKind::PermissionDenied);
        let error = open(&dir).unwrap_err();
        drop(denied);
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), ACCESS_DENIED);
        assert_eq!(names(&dir), vec![LOCK_FILE]);

        assert_eq!(open(&dir).unwrap(), None);
    }

    #[cfg(windows)]
    #[test]
    fn a_damaged_or_lost_file_in_a_data_folder_that_lets_no_new_file_in_keeps_its_own_error() {
        // Their pages tell to put a backup in place, which the page of `ACCESS_DENIED` says is not
        // needed (`storage.accessDeniedHelp`): what is wrong with the file comes first.
        let dir = temp_dir();
        ten_backups(&dir);
        let before = names(&dir.join(BACKUP_DIR));
        fs::write(dir.join(LOCK_FILE), b"").unwrap();
        save(&dir, b"not a database").unwrap();
        let denied = Denied::new(&dir, "(WD)");
        let damaged = open(&dir).unwrap_err();
        fs::remove_file(dir.join(DB_FILE)).unwrap();
        let lost = open(&dir).unwrap_err();
        drop(denied);
        assert_eq!(damaged.kind(), ErrorKind::InvalidData);
        assert_eq!(lost.kind(), ErrorKind::NotFound);
        assert_eq!(names(&dir.join(BACKUP_DIR)), before);
    }

    #[cfg(windows)]
    #[test]
    fn a_backups_folder_the_app_cannot_list_is_an_error_never_an_empty_one() {
        let dir = temp_dir();
        let backups = dir.join(BACKUP_DIR);
        save(&dir, &db("old")).unwrap();
        backup(&dir, "20261024-080000").unwrap();
        save(&dir, &db("new")).unwrap();
        let before = names(&backups);
        let denied = Denied::new(&backups, "(RD)");
        assert!(fs::read_dir(&backups).is_err());
        // A copy numbered from 1 again would read as the oldest, and go first when pruned.
        let refused = backup(&dir, "20261024-090000").unwrap_err();
        // The lost file's copies may be there: a first start would push them out.
        fs::remove_file(dir.join(DB_FILE)).unwrap();
        let lost = open(&dir).unwrap_err();
        drop(denied);
        assert_eq!(refused.kind(), ErrorKind::PermissionDenied);
        assert!(lost.to_string().contains("cannot be read"), "{lost}");
        assert_eq!(names(&backups), before);
        assert_eq!(names(&dir), vec![BACKUP_DIR, LOCK_FILE]);
    }

    #[cfg(windows)]
    #[test]
    fn a_save_the_data_folder_refuses_is_reported_as_folder_read_only() {
        // The access list of the folder changed after the app opened the file: the warning must
        // send the user neither looking for a program nor to the file, which is fine.
        let dir = temp_dir();
        let lock = DataLock::new();
        let file = dir.join(DB_FILE);
        super::save(&dir, &db("old"), PAGE, &lock).unwrap();
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("old")));
        let denied = Denied::new(&dir, "(WD)");
        let error = super::save(&dir, &db("new"), PAGE, &lock).unwrap_err();
        drop(denied);
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), FOLDER_READ_ONLY);
        assert_eq!(fs::read(&file).unwrap(), db("old"));
        assert_eq!(names(&dir), vec![DB_FILE, LOCK_FILE]);

        super::save(&dir, &db("new"), PAGE, &lock).unwrap();
        assert_eq!(fs::read(&file).unwrap(), db("new"));
    }

    #[test]
    fn a_temp_dir_goes_with_all_it_holds_once_dropped() {
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        let path = dir.to_path_buf();
        drop(dir);
        assert!(!path.exists());
    }

    #[test]
    fn open_while_another_process_holds_the_data_folder_touches_nothing_on_every_platform() {
        // Windows refuses the second process by sharing, macOS by its lock (review #1204).
        let dir = temp_dir();
        let lock = DataLock::new();
        save(&dir, &db("changed")).unwrap();
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("changed")));
        // Same process again (a webview reload): still opens.
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("changed")));
        fs::write(dir.join("project2c.db.tmp"), b"being written").unwrap();

        let error = open(&dir).unwrap_err();
        assert_eq!(error.kind(), ErrorKind::ResourceBusy);
        assert_eq!(error.to_string(), ALREADY_OPEN);
        assert_eq!(
            fs::read(dir.join("project2c.db.tmp")).unwrap(),
            b"being written"
        );

        drop(lock);
        assert_eq!(open(&dir).unwrap(), Some(db("changed")));
        assert!(!dir.join("project2c.db.tmp").exists());
    }

    /// `path` read-only for everyone (no write bit) until this drops, so a test that fails still
    /// leaves it as it was. macOS has no access list for the app to ask: the mode bits decide.
    #[cfg(not(windows))]
    struct ReadOnly<'a>(&'a Path, fs::Permissions);

    #[cfg(not(windows))]
    impl<'a> ReadOnly<'a> {
        fn new(path: &'a Path) -> Self {
            let writable = fs::metadata(path).unwrap().permissions();
            let mut read_only = writable.clone();
            read_only.set_readonly(true);
            fs::set_permissions(path, read_only).unwrap();
            Self(path, writable)
        }
    }

    #[cfg(not(windows))]
    impl Drop for ReadOnly<'_> {
        fn drop(&mut self) {
            // Never panics: a test that already failed would abort instead of reporting.
            let _ = fs::set_permissions(self.0, self.1.clone());
        }
    }

    #[cfg(not(windows))]
    #[test]
    fn open_reports_a_read_only_data_folder_or_database_file_as_access_denied_on_macos() {
        // As on Windows (DR6-74, DR6-120, review #1204): refused before anything is written, the file
        // whole. The lock file is left from an earlier start, so opening creates nothing.
        let dir = temp_dir();
        let file = dir.join(DB_FILE);
        save(&dir, &db("data")).unwrap();
        fs::write(dir.join(LOCK_FILE), b"").unwrap();
        for path in [&*dir, file.as_path()] {
            let read_only = ReadOnly::new(path);
            let error = open(&dir).unwrap_err();
            drop(read_only);
            assert_eq!(error.kind(), ErrorKind::PermissionDenied, "{path:?}");
            assert_eq!(error.to_string(), ACCESS_DENIED, "{path:?}");
            assert_eq!(fs::read(&file).unwrap(), db("data"));
            assert_eq!(names(&dir), vec![DB_FILE, LOCK_FILE]);
        }

        assert_eq!(open(&dir).unwrap(), Some(db("data")));
    }

    #[cfg(not(windows))]
    #[test]
    fn a_first_start_in_a_read_only_data_folder_is_access_denied_on_macos() {
        // The app would make up data that no save could write (PR #764).
        let dir = temp_dir();
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join(LOCK_FILE), b"").unwrap();
        let read_only = ReadOnly::new(&dir);
        let error = open(&dir).unwrap_err();
        drop(read_only);
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), ACCESS_DENIED);
        assert_eq!(names(&dir), vec![LOCK_FILE]);

        assert_eq!(open(&dir).unwrap(), None);
    }

    #[cfg(not(windows))]
    #[test]
    fn a_save_the_read_only_data_folder_refuses_is_reported_as_folder_read_only_on_macos() {
        // The folder turned read-only after the app opened the file: the warning must send the
        // user neither looking for a program nor to the file, which is fine.
        let dir = temp_dir();
        let lock = DataLock::new();
        let file = dir.join(DB_FILE);
        super::save(&dir, &db("old"), PAGE, &lock).unwrap();
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("old")));
        let read_only = ReadOnly::new(&dir);
        let error = super::save(&dir, &db("new"), PAGE, &lock).unwrap_err();
        drop(read_only);
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), FOLDER_READ_ONLY);
        assert_eq!(fs::read(&file).unwrap(), db("old"));
        assert_eq!(names(&dir), vec![DB_FILE, LOCK_FILE]);

        super::save(&dir, &db("new"), PAGE, &lock).unwrap();
        assert_eq!(fs::read(&file).unwrap(), db("new"));
    }

    #[cfg(not(windows))]
    #[test]
    fn a_save_after_the_file_turned_read_only_is_reported_as_read_only_on_macos() {
        // As on Windows: macOS would rename over the file all the same, so its data and its mark
        // would go unseen (review #1219). With the folder read-only too, the folder is named first.
        let dir = temp_dir();
        let lock = DataLock::new();
        let file = dir.join(DB_FILE);
        super::save(&dir, &db("old"), PAGE, &lock).unwrap();
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("old")));
        let read_only = ReadOnly::new(&file);
        let error = super::save(&dir, &db("new"), PAGE, &lock).unwrap_err();
        let folder = ReadOnly::new(&dir);
        let both = super::save(&dir, &db("new"), PAGE, &lock).unwrap_err();
        drop(folder);
        let kept_read_only = fs::metadata(&file).unwrap().permissions().readonly();
        drop(read_only);
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        assert_eq!(error.to_string(), READ_ONLY);
        assert_eq!(both.kind(), ErrorKind::PermissionDenied);
        assert_eq!(both.to_string(), FOLDER_READ_ONLY);
        assert!(kept_read_only);
        assert_eq!(fs::read(&file).unwrap(), db("old"));
        assert_eq!(names(&dir), vec![DB_FILE, LOCK_FILE]);

        super::save(&dir, &db("new"), PAGE, &lock).unwrap();
        assert_eq!(fs::read(&file).unwrap(), db("new"));
    }

    /// Finder's "Locked" (`uchg`, user immutable) on `path` until this drops: its write bits stay,
    /// yet the system refuses to delete or replace it.
    #[cfg(not(windows))]
    struct Locked<'a>(&'a Path);

    #[cfg(not(windows))]
    impl<'a> Locked<'a> {
        fn new(path: &'a Path) -> Self {
            let output = std::process::Command::new("/usr/bin/chflags")
                .arg("uchg")
                .arg(path)
                .output()
                .unwrap();
            assert!(output.status.success(), "chflags: {output:?}");
            Self(path)
        }

        /// Whether `path` still carries the flag (`UF_IMMUTABLE`).
        fn is_set(path: &Path) -> bool {
            let meta = fs::metadata(path).unwrap();
            std::os::macos::fs::MetadataExt::st_flags(&meta) & 0x2 != 0
        }
    }

    #[cfg(not(windows))]
    impl Drop for Locked<'_> {
        fn drop(&mut self) {
            // Never panics: a test that already failed would abort instead of reporting.
            let _ = std::process::Command::new("/usr/bin/chflags")
                .arg("nouchg")
                .arg(self.0)
                .output();
        }
    }

    #[cfg(not(windows))]
    #[test]
    fn a_locked_database_file_is_refused_at_open_and_at_save_on_macos() {
        // The codes of a read-only file, never the bare "Operation not permitted" (review #1219): the file
        // keeps its data and its flag.
        let dir = temp_dir();
        let lock = DataLock::new();
        let file = dir.join(DB_FILE);
        super::save(&dir, &db("old"), PAGE, &lock).unwrap();
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("old")));
        let locked = Locked::new(&file);
        let writable = !fs::metadata(&file).unwrap().permissions().readonly();
        let saved = super::save(&dir, &db("new"), PAGE, &lock).unwrap_err();
        let opened = super::open(&dir, PAGE, &lock).unwrap_err();
        let kept_locked = Locked::is_set(&file);
        drop(locked);
        assert!(writable);
        assert_eq!(saved.kind(), ErrorKind::PermissionDenied);
        assert_eq!(saved.to_string(), READ_ONLY);
        assert_eq!(opened.kind(), ErrorKind::PermissionDenied);
        assert_eq!(opened.to_string(), ACCESS_DENIED);
        assert!(kept_locked);
        assert_eq!(fs::read(&file).unwrap(), db("old"));
        assert_eq!(names(&dir), vec![DB_FILE, LOCK_FILE]);

        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("old")));
        super::save(&dir, &db("new"), PAGE, &lock).unwrap();
        assert_eq!(fs::read(&file).unwrap(), db("new"));
    }

    #[cfg(windows)]
    #[test]
    fn open_keeps_the_lock_and_does_not_lock_itself_out() {
        let dir = temp_dir();
        let lock = DataLock::new();
        save(&dir, &db("data")).unwrap();
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("data")));
        // Same process again (a webview reload): still opens.
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("data")));
        // A second process is refused while the first one runs.
        assert_eq!(open(&dir).unwrap_err().to_string(), ALREADY_OPEN);
        drop(lock);
        assert!(open(&dir).is_ok());
    }

    #[test]
    fn open_removes_a_tmp_file_left_by_a_crash() {
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        fs::write(dir.join("project2c.db.tmp"), b"half").unwrap();
        assert_eq!(open(&dir).unwrap(), Some(db("data")));
        assert!(!dir.join("project2c.db.tmp").exists());
    }

    #[test]
    fn open_removes_the_tmp_of_a_backup_cut_short_and_keeps_everything_else() {
        // A crash while copying leaves a `.tmp` as big as the database, never pruned (DR6-09).
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        let kept = backup(&dir, "20261015-080000").unwrap();
        let backups = dir.join(BACKUP_DIR);
        fs::write(
            backups.join(tmp_name(&backup_name(2, "20261015-090000"))),
            b"half",
        )
        .unwrap();
        let folder = tmp_name(&backup_name(3, "20261015-090000"));
        fs::create_dir_all(backups.join(&folder)).unwrap();
        let foreign = ["notes.tmp", "project2c-notes.db.tmp"];
        for name in foreign {
            fs::write(backups.join(name), b"not ours").unwrap();
        }

        open(&dir).unwrap();

        let mut expected = vec![kept, folder];
        expected.extend(foreign.map(String::from));
        expected.sort();
        assert_eq!(names(&backups), expected);
    }

    #[cfg(windows)]
    #[test]
    fn a_save_whose_rename_fails_keeps_the_old_file_byte_for_byte() {
        use std::os::windows::fs::OpenOptionsExt;
        let dir = temp_dir();
        save(&dir, &db("old")).unwrap();
        // Another program holds the `.tmp` without letting it be renamed (no share delete): the
        // new bytes are written, the rename fails.
        let tmp = dir.join("project2c.db.tmp");
        let holder = fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .share_mode(1 | 2)
            .open(&tmp)
            .unwrap();
        assert!(save(&dir, &db("new")).is_err());
        assert_eq!(fs::read(dir.join(DB_FILE)).unwrap(), db("old"));

        drop(holder);
        save(&dir, &db("new")).unwrap();
        assert_eq!(fs::read(dir.join(DB_FILE)).unwrap(), db("new"));
        assert_eq!(names(&dir), vec![DB_FILE]);
    }

    #[test]
    fn a_save_that_fails_leaves_no_tmp_behind() {
        // A folder under the database's name: the write succeeds, the rename over it fails.
        let dir = temp_dir();
        fs::create_dir_all(dir.join(DB_FILE)).unwrap();
        fs::write(dir.join(DB_FILE).join("inside"), b"kept").unwrap();
        assert!(save(&dir, &db("new")).is_err());
        assert_eq!(names(&dir), vec![DB_FILE]);
        assert_eq!(fs::read(dir.join(DB_FILE).join("inside")).unwrap(), b"kept");
    }

    #[test]
    fn a_save_from_the_page_before_a_reload_is_refused_once_the_new_page_opened() {
        // A save still on its way from the old page must not land over the file the new page
        // read and shows: the new page's next save would write over it unseen.
        let dir = temp_dir();
        let lock = DataLock::new();
        super::save(&dir, &db("first"), "old", &lock).unwrap();
        super::open(&dir, "old", &lock).unwrap();
        super::save(&dir, &db("old page"), "old", &lock).unwrap();

        assert_eq!(
            super::open(&dir, "new", &lock).unwrap(),
            Some(db("old page"))
        );
        let error = super::save(&dir, &db("late"), "old", &lock).unwrap_err();
        assert_eq!(error.to_string(), STALE_PAGE);
        assert_eq!(fs::read(dir.join(DB_FILE)).unwrap(), db("old page"));
        assert_eq!(names(&dir), vec![DB_FILE, LOCK_FILE]);

        super::save(&dir, &db("new page"), "new", &lock).unwrap();
        assert_eq!(fs::read(dir.join(DB_FILE)).unwrap(), db("new page"));
    }

    #[test]
    fn open_again_in_the_same_process_leaves_the_db_tmp_alone() {
        // Only the first open of a process cleans up after a crash (DR-01).
        let dir = temp_dir();
        let lock = DataLock::new();
        super::save(&dir, &db("data"), PAGE, &lock).unwrap();
        super::open(&dir, PAGE, &lock).unwrap();
        fs::write(dir.join("project2c.db.tmp"), b"being written").unwrap();
        assert_eq!(super::open(&dir, PAGE, &lock).unwrap(), Some(db("data")));
        assert_eq!(
            fs::read(dir.join("project2c.db.tmp")).unwrap(),
            b"being written"
        );
    }

    #[test]
    fn write_export_writes_into_exports_and_rejects_unsafe_names() {
        let dir = temp_dir();
        let path = write_export(&dir, "project2c-20260927.p2cbackup", b"x").unwrap();
        assert_eq!(
            path,
            dir.join(EXPORT_DIR).join("project2c-20260927.p2cbackup")
        );
        assert_eq!(fs::read(&path).unwrap(), b"x");
        for name in [
            "",
            "..\\evil.p2cbackup",
            // Starts like a plain name: only the character rule stops the path.
            r"x\..\..\evil.p2cbackup",
            "a/b.p2cbackup",
            ".p2cbackup",
            // Long enough, and only allowed characters: only the rule on a leading dot stops it.
            "..p2cbackup",
            "a.db",
        ] {
            let error = write_export(&dir, name, b"x").unwrap_err();
            assert_eq!(error.kind(), ErrorKind::InvalidInput, "{name}");
        }
    }

    #[test]
    fn write_export_never_overwrites_an_earlier_export() {
        let dir = temp_dir();
        let name = "project2c-20260930-0745.p2cbackup";
        let first = write_export(&dir, name, b"first").unwrap();
        let second = write_export(&dir, name, b"second").unwrap();
        let third = write_export(&dir, name, b"third").unwrap();
        let exports = dir.join(EXPORT_DIR);
        assert_eq!(first, exports.join(name));
        assert_eq!(second, exports.join("project2c-20260930-0745-2.p2cbackup"));
        assert_eq!(third, exports.join("project2c-20260930-0745-3.p2cbackup"));
        assert_eq!(fs::read(&first).unwrap(), b"first");
        assert_eq!(fs::read(&second).unwrap(), b"second");
        assert_eq!(fs::read(&third).unwrap(), b"third");
        let mut left: Vec<_> = fs::read_dir(&exports)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        left.sort();
        assert_eq!(left.len(), 3, "no .tmp left behind: {left:?}");
    }

    #[test]
    fn write_export_takes_a_report_and_suffixes_it_before_xlsx() {
        let dir = temp_dir();
        let name = "bao-cao_2026-10_toan-bo_2026-10-15.xlsx";
        let first = write_export(&dir, name, b"first").unwrap();
        let second = write_export(&dir, name, b"second").unwrap();
        let exports = dir.join(EXPORT_DIR);
        assert_eq!(first, exports.join(name));
        assert_eq!(
            second,
            exports.join("bao-cao_2026-10_toan-bo_2026-10-15-2.xlsx")
        );
        assert_eq!(fs::read(&first).unwrap(), b"first");
        for name in [".xlsx", ".a.xlsx", "a.xls", "a.xlsx.exe", "a b.xlsx"] {
            let error = write_export(&dir, name, b"x").unwrap_err();
            assert_eq!(error.kind(), ErrorKind::InvalidInput, "{name}");
        }
    }

    #[test]
    fn write_export_skips_a_name_taken_by_a_folder() {
        let dir = temp_dir();
        let exports = dir.join(EXPORT_DIR);
        fs::create_dir_all(exports.join("a.p2cbackup")).unwrap();
        let path = write_export(&dir, "a.p2cbackup", b"x").unwrap();
        assert_eq!(path, exports.join("a-2.p2cbackup"));
        assert_eq!(fs::read(&path).unwrap(), b"x");
    }

    #[test]
    fn write_export_skips_a_name_whose_claim_is_taken_by_a_folder() {
        // Windows reports the folder as access denied, not as existing.
        let dir = temp_dir();
        let exports = dir.join(EXPORT_DIR);
        fs::create_dir_all(exports.join("a.p2cbackup.claim")).unwrap();
        let path = write_export(&dir, "a.p2cbackup", b"x").unwrap();
        assert_eq!(path, exports.join("a-2.p2cbackup"));
        assert_eq!(fs::read(&path).unwrap(), b"x");
    }

    #[test]
    fn write_export_leaves_no_claim_behind() {
        let dir = temp_dir();
        write_export(&dir, "a.p2cbackup", b"x").unwrap();
        assert_eq!(names(&dir.join(EXPORT_DIR)), vec!["a.p2cbackup"]);
    }

    #[test]
    fn write_export_skips_a_name_whose_claim_is_left() {
        // Another export in this process holds the name, or a crash left its claim.
        let dir = temp_dir();
        let exports = dir.join(EXPORT_DIR);
        fs::create_dir_all(&exports).unwrap();
        fs::write(exports.join("a.p2cbackup.claim"), b"").unwrap();
        let path = write_export(&dir, "a.p2cbackup", b"x").unwrap();
        assert_eq!(path, exports.join("a-2.p2cbackup"));
        assert!(!exports.join("a.p2cbackup").exists());
    }

    #[test]
    fn open_removes_what_an_interrupted_export_left_and_keeps_real_exports() {
        let dir = temp_dir();
        let exports = dir.join(EXPORT_DIR);
        fs::create_dir_all(exports.join("folder.p2cbackup")).unwrap();
        // A crash mid-export: its claim and its half-written `.tmp`.
        fs::write(exports.join("b.p2cbackup.claim"), b"").unwrap();
        fs::write(exports.join("b.p2cbackup.tmp"), b"half").unwrap();
        fs::write(exports.join("c.p2cbackup"), b"real export").unwrap();
        fs::write(exports.join("d.xlsx.claim"), b"").unwrap();
        fs::write(exports.join("d.xlsx.tmp"), b"half").unwrap();
        fs::write(exports.join("e.xlsx"), b"real report").unwrap();
        fs::write(exports.join("notes.txt"), b"").unwrap();

        open(&dir).unwrap();

        assert_eq!(
            names(&exports),
            vec!["c.p2cbackup", "e.xlsx", "folder.p2cbackup", "notes.txt"]
        );
        // The freed names are used again; a real export is still never overwritten.
        assert_eq!(
            write_export(&dir, "b.p2cbackup", b"new").unwrap(),
            exports.join("b.p2cbackup")
        );
        assert_eq!(
            write_export(&dir, "c.p2cbackup", b"new").unwrap(),
            exports.join("c-2.p2cbackup")
        );
        assert_eq!(
            fs::read(exports.join("c.p2cbackup")).unwrap(),
            b"real export"
        );
    }

    #[test]
    fn open_again_in_the_same_process_keeps_a_running_export() {
        // A webview reload mid-export opens the data again with the lock the process holds.
        let dir = temp_dir();
        let lock = DataLock::new();
        let exports = dir.join(EXPORT_DIR);
        fs::create_dir_all(&exports).unwrap();
        fs::write(exports.join("a.p2cbackup.claim"), b"").unwrap();
        fs::write(exports.join("a.p2cbackup.tmp"), b"half").unwrap();
        super::open(&dir, PAGE, &lock).unwrap();
        assert_eq!(names(&exports), Vec::<String>::new());

        fs::write(exports.join("b.p2cbackup.claim"), b"").unwrap();
        fs::write(exports.join("b.p2cbackup.tmp"), b"half").unwrap();
        super::open(&dir, PAGE, &lock).unwrap();
        assert_eq!(
            names(&exports),
            vec!["b.p2cbackup.claim", "b.p2cbackup.tmp"]
        );
    }

    #[test]
    fn the_first_open_cleans_exports_even_when_it_cannot_remove_the_db_tmp() {
        // A folder under the `.tmp` name makes its removal fail on every platform, like a
        // `.tmp` file an antivirus holds.
        let dir = temp_dir();
        let lock = DataLock::new();
        let exports = dir.join(EXPORT_DIR);
        fs::create_dir_all(&exports).unwrap();
        fs::create_dir_all(dir.join("project2c.db.tmp")).unwrap();
        fs::write(exports.join("a.p2cbackup.claim"), b"").unwrap();
        fs::write(exports.join("a.p2cbackup.tmp"), b"half").unwrap();

        assert!(super::open(&dir, PAGE, &lock).is_err());
        assert_eq!(names(&exports), Vec::<String>::new());

        // The retry opens under the lock already held and leaves a running export alone.
        fs::remove_dir(dir.join("project2c.db.tmp")).unwrap();
        fs::write(exports.join("b.p2cbackup.claim"), b"").unwrap();
        super::open(&dir, PAGE, &lock).unwrap();
        assert_eq!(names(&exports), vec!["b.p2cbackup.claim"]);
    }

    #[test]
    fn latest_backup_is_the_last_written_and_none_without_backups() {
        let dir = temp_dir();
        assert_eq!(latest_backup(&dir), None);
        save(&dir, &db("a")).unwrap();
        backup(&dir, "20260920-080000").unwrap();
        save(&dir, &db("b")).unwrap();
        // The clock set back: the number still decides, not the stamp.
        backup(&dir, "20260910-080000").unwrap();
        assert_eq!(
            latest_backup(&dir).as_deref(),
            Some("project2c-s00000002-20260910-080000.db")
        );
    }

    #[test]
    fn a_folder_named_like_a_later_backup_is_never_the_latest_backup() {
        // Settings → Data shows the newest backup: a copy, never a folder (DR6-138).
        let dir = temp_dir();
        save(&dir, &db("data")).unwrap();
        let copy = backup(&dir, "20261001-080000").unwrap();
        fs::create_dir_all(
            dir.join(BACKUP_DIR)
                .join(backup_name(99, "20261001-000000")),
        )
        .unwrap();
        assert_eq!(latest_backup(&dir), Some(copy));
    }

    #[test]
    fn folder_takes_only_exports_or_backups_and_creates_it() {
        let dir = temp_dir();
        assert_eq!(folder(&dir, "exports").unwrap(), dir.join(EXPORT_DIR));
        assert!(dir.join(EXPORT_DIR).is_dir());
        assert_eq!(folder(&dir, "backups").unwrap(), dir.join(BACKUP_DIR));
        assert!(dir.join(BACKUP_DIR).is_dir());
        for kind in ["", "..", "Backups", "C:\\Windows", "exports\\..\\.."] {
            let error = folder(&dir, kind).unwrap_err();
            assert_eq!(error.kind(), ErrorKind::InvalidInput);
        }
    }

    #[test]
    fn stamp_formats_calendar_date_and_time() {
        assert_eq!(stamp(0), "19700101-000000");
        // 2026-09-27 08:05:09
        assert_eq!(stamp(1_790_496_309), "20260927-080509");
        // 2028-02-29 23:59:59 (leap day)
        assert_eq!(stamp(1_835_481_599), "20280229-235959");
    }
}
