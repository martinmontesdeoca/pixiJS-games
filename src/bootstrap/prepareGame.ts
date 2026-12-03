/** Load code and owned shell resources concurrently; release the shell on either failure. */
export async function prepareGame<S extends { destroy(): void }, M>(shellTask: Promise<S>, moduleTask: Promise<M>,
  start: (shell: S, module: M) => Promise<() => void>): Promise<() => void> {
  const [shell, module] = await Promise.allSettled([shellTask, moduleTask]);
  if (shell.status === 'rejected') throw shell.reason;
  if (module.status === 'rejected') { shell.value.destroy(); throw module.reason; }
  try { return await start(shell.value, module.value); }
  catch (error) { shell.value.destroy(); throw error; }
}
