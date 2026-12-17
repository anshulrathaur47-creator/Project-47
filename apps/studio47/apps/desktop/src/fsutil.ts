/** Small fs helpers shared by the main-process modules. */
import fs from 'node:fs';
import path from 'node:path';

/** Write a file atomically: tmp file + fsync + rename (same directory). */
export async function writeAtomic(file: string, data: string | Uint8Array): Promise<void> {
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  const fh = await fs.promises.open(tmp, 'w');
  try {
    await fh.writeFile(data);
    await fh.sync();
  } finally {
    await fh.close();
  }
  try {
    await fs.promises.rename(tmp, file);
  } catch (e) {
    await fs.promises.rm(tmp, { force: true });
    throw e;
  }
}

/** Error with a stable code prefix, see S47ErrorCode in the IPC contract. */
export function codeError(code: string, message: string): Error {
  return new Error(`${code}: ${message}`);
}

/** Validate ids/names that become file names. */
export function safeName(s: unknown, what = 'name'): string {
  // Also refuse names Windows cannot create (CON, NUL, COM1..., trailing dot).
  if (typeof s !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(s) || s.startsWith('.') || s.endsWith('.')
    || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(s)) {
    throw codeError('INVALID_ARG', `bad ${what}: ${String(s)}`);
  }
  return s;
}
