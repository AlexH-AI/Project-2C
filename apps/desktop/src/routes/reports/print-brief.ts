/** Minimal window surface used to open the OS print dialog (web, WebView2, WKWebView). */
export interface PrintTarget {
  print?: () => void | Promise<unknown>;
}

/** Result of trying to open the system print dialog. */
export type PrintOutcome = { readonly ok: true } | { readonly ok: false; readonly error: string };

/**
 * Opens the OS print dialog for the current page (ADR-0011 round e, Issue 1704):
 * - Web and Windows 11 (WebView2): native `window.print()` runs synchronously.
 * - macOS (WKWebView): Tauri 2's built-in webview plugin overrides `window.print()` to return
 *   `invoke('plugin:webview|print')` (requires `core:webview:allow-print` in capabilities), which
 *   runs `WKWebView.printOperationWithPrintInfo` and presents the native macOS print sheet.
 * Awaits any returned promise so async ACL/OS errors are surfaced cleanly instead of unhandled.
 */
export async function printBrief(
  target: PrintTarget | null = typeof window === 'undefined' ? null : window,
): Promise<PrintOutcome> {
  if (typeof target?.print !== 'function') {
    return { ok: false, error: 'window.print unavailable' };
  }
  try {
    await target.print();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
