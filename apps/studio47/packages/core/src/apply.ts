// applyCommand: the single pure entry point for project mutations.
import type { Command, CommandResult, Id, Project } from './model.ts';
import { COMMAND_TYPES, isCommandType, type CommandPayloads, type CommandType } from './commands/types.ts';
import { CommandError, type Ctx } from './commands/util.ts';
import { newId as defaultNewId } from './project.ts';
import * as P from './commands/project.ts';
import * as T from './commands/track.ts';
import * as C from './commands/clip.ts';
import * as X from './commands/content.ts';
import * as R from './commands/range.ts';

type Handler<K extends CommandType> = (p: Project, payload: CommandPayloads[K], ctx: Ctx) => Project;

/** Handler table: one entry per {@link COMMAND_TYPES} key (checked by the type below). */
export const HANDLERS: { [K in CommandType]: Handler<K> } = {
  'project.create': P.projectCreate, 'project.setFormat': P.projectSetFormat, 'project.setDefaults': P.projectSetDefaults,
  'project.setBrand': P.projectSetBrand, 'project.setName': P.projectSetName, 'project.bumpVersion': P.projectBumpVersion,
  'asset.add': P.assetAdd, 'asset.remove': P.assetRemove, 'asset.update': P.assetUpdate, 'analysis.set': P.analysisSet,
  'track.add': T.trackAdd, 'track.remove': T.trackRemove, 'track.update': T.trackUpdate, 'track.reorder': T.trackReorder,
  'clip.add': C.clipAdd, 'clip.remove': C.clipRemove, 'clip.move': C.clipMove, 'clip.trim': C.clipTrim, 'clip.split': C.clipSplit,
  'clip.slip': C.clipSlip, 'clip.slide': C.clipSlide, 'clip.setSpeed': C.clipSetSpeed, 'clip.update': C.clipUpdate,
  'clip.duplicate': C.clipDuplicate, 'clip.group': C.clipGroup, 'clip.link': C.clipLink,
  'text.set': X.textSet, 'captions.setCues': X.captionsSetCues,
  'effect.add': X.effectAdd, 'effect.remove': X.effectRemove, 'effect.update': X.effectUpdate, 'effect.reorder': X.effectReorder,
  'transition.set': X.transitionSet, 'transition.clear': X.transitionClear,
  'keyframe.add': X.keyframeAdd, 'keyframe.remove': X.keyframeRemove, 'keyframe.update': X.keyframeUpdate, 'param.set': X.paramSet,
  'marker.add': P.markerAdd, 'marker.addMany': P.markerAddMany, 'marker.remove': P.markerRemove, 'marker.update': P.markerUpdate,
  'deleteRange': R.deleteRange, 'deleteRanges': R.deleteRanges, 'insertGap': R.insertGap,
};

export interface ApplyOptions {
  /** Clock for `updatedAt` (default Date.now()). */
  now?: number;
  /** Id source for created entities (default nanoid(8)). */
  newId?: () => Id;
}
export interface ApplyOutput { project: Project; result: CommandResult }

function run(project: Project, cmds: readonly Command[], opts: ApplyOptions): ApplyOutput {
  const ctx: Ctx = { now: opts.now ?? Date.now(), newId: opts.newId ?? defaultNewId, warnings: [], changed: new Set(), created: [] };
  let p = project;
  for (let i = 0; i < cmds.length; i++) {
    const c = cmds[i];
    try {
      if (!c || typeof c !== 'object') throw new CommandError('command must be an object');
      if (!isCommandType(c.type)) throw new CommandError(`unknown command type: ${String(c.type)}`);
      if (c.payload === null || typeof c.payload !== 'object') throw new CommandError(`${c.type}: payload must be an object`);
      const h = HANDLERS[c.type] as Handler<CommandType>;
      p = h(p, c.payload as CommandPayloads[CommandType], ctx);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!(e instanceof CommandError) && !(e instanceof Error)) throw e;
      const where = cmds.length > 1 ? ` (command ${i + 1}/${cmds.length}: ${c?.type})` : '';
      return { project, result: { ok: false, changedIds: [], error: msg + where, warnings: ctx.warnings.length ? ctx.warnings : undefined } };
    }
  }
  if (p !== project) p = { ...p, updatedAt: ctx.now };
  const result: CommandResult = { ok: true, changedIds: [...ctx.changed] };
  if (ctx.warnings.length) result.warnings = ctx.warnings;
  if (ctx.created.length) result.createdIds = ctx.created;
  return { project: p, result };
}

/**
 * Apply one command. Pure: the input project is never mutated; untouched tracks/clips/assets are
 * shared with the output (structural sharing). On error the input project is returned with
 * `result.ok = false` and `result.error`.
 */
export function applyCommand(project: Project, cmd: Command, opts: ApplyOptions = {}): ApplyOutput {
  return run(project, [cmd], opts);
}
/** Apply several commands atomically: all succeed or the original project is returned. */
export function applyCommands(project: Project, cmds: readonly Command[], opts: ApplyOptions = {}): ApplyOutput {
  return run(project, cmds, opts);
}

/** Names of every supported command type. */
export const commandTypeList = Object.keys(COMMAND_TYPES) as CommandType[];
