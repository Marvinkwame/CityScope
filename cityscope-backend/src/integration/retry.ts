// Retries a failing step until it works or time runs out. A freshly started
// database container refuses connections for a few seconds, so the setup waits.
export async function retryUntil<T>(
  attempt: () => Promise<T>,
  options: { timeoutMs: number; intervalMs: number },
): Promise<T> {
  const deadline = Date.now() + options.timeoutMs;
  for (;;) {
    try {
      return await attempt();
    } catch (error) {
      if (Date.now() >= deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, options.intervalMs));
    }
  }
}
