//! The menu bar of macOS: Tauri's default menu with a Quit of the app's own (DR6-214). Tauri's
//! sends `terminate:`, which ends the app at once: changes still being saved are lost, and those
//! that could not be saved are dropped without a question. This one asks the window to close, as
//! its red button does, so the page saves first (`CloseGuard`). Quit in the Dock, logging out and
//! shutting down still end the app at once (ADR-0019, appendix 27/12/2026).
//!
//! No Rust test covers it: a menu is built on the main thread only on macOS, and one linked into
//! the tests on Windows keeps all of them from starting. `tauri-contract.test.ts` reads this file.

use tauri::menu::{Menu, MenuEvent, MenuItem};
use tauri::{AppHandle, Builder, Manager, Wry};

const QUIT: &str = "quit";

pub fn attach(builder: Builder<Wry>) -> Builder<Wry> {
    builder.menu(app_menu).on_menu_event(on_menu_event)
}

/// Quit is the last item of the first submenu, the app's, in Tauri's default menu: the app's own
/// takes its place, its words and its shortcut.
fn app_menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let menu = Menu::default(app)?;
    if let Some(own) = menu.items()?.first().and_then(|item| item.as_submenu()) {
        let text = format!("Quit {}", app.package_info().name);
        let quit = MenuItem::with_id(app, QUIT, text, true, Some("Cmd+Q"))?;
        own.remove_at(own.items()?.len().saturating_sub(1))?;
        own.append(&quit)?;
    }
    Ok(menu)
}

fn on_menu_event(app: &AppHandle, event: MenuEvent) {
    if event.id() != QUIT {
        return;
    }
    let Some(window) = app.get_webview_window("main") else {
        app.exit(0);
        return;
    };
    // Out of the Dock first: the page may ask about changes it could not save.
    let _ = window.unminimize();
    let _ = window.close();
}
