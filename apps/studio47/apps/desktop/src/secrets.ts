/**
 * Secret store backed by Electron safeStorage (DPAPI on Windows, Keychain on macOS,
 * libsecret/kwallet on Linux). Values are encrypted individually and stored base64 in
 * userData/secrets.json (written atomically). Plain-text storage is never used: when
 * encryption is unavailable `set` throws ENCRYPTION_UNAVAILABLE.
 */
import fs from 'node:fs';
import { codeError, writeAtomic } from './fsutil';

export interface SafeStorageLike {
  isEncryptionAvailable(): boolean;
  encryptString(plain: string): Buffer;
  decryptString(enc: Buffer): string;
  /** Electron >= 45 async API (the sync one is deprecated); used when present. */
  isAsyncEncryptionAvailable?(): Promise<boolean>;
  encryptStringAsync?(plain: string): Promise<Buffer>;
  decryptStringAsync?(enc: Buffer): Promise<string | { result: string; shouldReEncrypt?: boolean }>;
}

const NAME_RE = /^[A-Za-z0-9_.:-]{1,128}$/;

export class SecretStore {
  /** set/delete are read-modify-write on one file: serialise them so none is lost. */
  private lock: Promise<unknown> = Promise.resolve();

  constructor(private readonly file: string, private readonly safe: SafeStorageLike) {}

  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.lock.then(fn, fn);
    this.lock = run.catch(() => {});
    return run;
  }

  async available(): Promise<boolean> {
    try {
      if (this.safe.isAsyncEncryptionAvailable) return await this.safe.isAsyncEncryptionAvailable();
      return this.safe.isEncryptionAvailable();
    } catch {
      return false;
    }
  }

  private async encrypt(v: string): Promise<Buffer> {
    return this.safe.encryptStringAsync ? this.safe.encryptStringAsync(v) : this.safe.encryptString(v);
  }

  private async decrypt(b: Buffer): Promise<{ value: string; reEncrypt: boolean }> {
    if (!this.safe.decryptStringAsync) return { value: this.safe.decryptString(b), reEncrypt: false };
    const r = await this.safe.decryptStringAsync(b);
    return typeof r === 'string' ? { value: r, reEncrypt: false } : { value: r.result, reEncrypt: !!r.shouldReEncrypt };
  }

  private async load(): Promise<Record<string, string>> {
    try {
      const j = JSON.parse(await fs.promises.readFile(this.file, 'utf8'));
      return j && typeof j === 'object' && j.v === 1 && j.items ? j.items : {};
    } catch {
      return {};
    }
  }

  private save(items: Record<string, string>) {
    return writeAtomic(this.file, JSON.stringify({ v: 1, items }, null, 1));
  }

  async get(name: string): Promise<string | null> {
    check(name);
    const items = await this.load();
    const enc = items[name];
    if (!enc) return null;
    if (!(await this.available())) throw codeError('ENCRYPTION_UNAVAILABLE', 'OS encryption is not available');
    let r: { value: string; reEncrypt: boolean };
    try {
      r = await this.decrypt(Buffer.from(enc, 'base64'));
    } catch (e) {
      // e.g. secrets.json copied from another Windows user/PC: DPAPI cannot decrypt it.
      throw codeError('ENCRYPTION_UNAVAILABLE', `cannot decrypt secret ${name} (set it again): ${(e as Error).message}`);
    }
    const { value, reEncrypt } = r;
    // Key rotated / better backend available: store a fresh ciphertext.
    if (reEncrypt) await this.set(name, value);
    return value;
  }

  async set(name: string, value: string): Promise<void> {
    check(name);
    if (typeof value !== 'string') throw codeError('INVALID_ARG', 'secret value must be a string');
    if (!(await this.available())) throw codeError('ENCRYPTION_UNAVAILABLE', 'OS encryption is not available; secret not saved');
    const enc = (await this.encrypt(value)).toString('base64');
    await this.exclusive(async () => {
      const items = await this.load();
      items[name] = enc;
      await this.save(items);
    });
  }

  async delete(name: string): Promise<boolean> {
    check(name);
    return this.exclusive(async () => {
      const items = await this.load();
      if (!(name in items)) return false;
      delete items[name];
      await this.save(items);
      return true;
    });
  }
}

function check(name: string) {
  if (typeof name !== 'string' || !NAME_RE.test(name)) throw codeError('INVALID_ARG', `bad secret name ${String(name)}`);
}
