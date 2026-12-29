/** After one visit the game opens and works without a connection. vite.config.ts writes the worker. */
export async function goOffline(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  try {
    await navigator.serviceWorker.register('./sw.js')
  } catch {
    // Private windows may forbid it. The game works all the same while there is a connection.
  }
}
