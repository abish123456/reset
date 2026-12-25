type Tauri = { invoke(command: string, args: Record<string, unknown>): Promise<unknown> };

/** The computer app cannot open a new tab itself, so it hands the address to your browser. */
export function openLink(url: string): void {
  const tauri = (window as unknown as { __TAURI_INTERNALS__?: Tauri }).__TAURI_INTERNALS__;
  if (tauri) void tauri.invoke('plugin:opener|open_url', { url });
  else window.open(url, '_blank', 'noopener');
}
