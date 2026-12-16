// Element factory: builds an S47Element from a schema (defaults come from it) and a draw function
// that receives props already merged with the defaults.
import type { DrawCtx, JSONSchema, SfxCue } from '@s47/core';
import type { S47Element } from '../types.ts';
import { schemaDefaults, sObj } from '../util/params.ts';

export interface ElementSpec {
  id: string; name: string; hi: string; description: string; tags: string[]; fonts?: string[];
  props: Record<string, JSONSchema>;
  draw(c: DrawCtx, t: number, p: Record<string, unknown>): void;
  cues?(p: Record<string, unknown>): SfxCue[];
}
export function defineElement(s: ElementSpec): S47Element {
  const schema = sObj(s.props, s.name);
  const defaults = schemaDefaults(schema);
  const el: S47Element = {
    id: s.id, name: s.name, hi: s.hi, description: s.description, tags: s.tags, fonts: s.fonts, schema, defaults,
    draw(c, localT, props) {
      const p = { ...defaults, ...(props ?? {}) };
      s.draw(c, Number.isFinite(localT) ? localT : 0, p);
    },
  };
  if (s.cues) { const cues = s.cues; el.cues = (props) => cues({ ...defaults, ...(props ?? {}) }); }
  return el;
}
