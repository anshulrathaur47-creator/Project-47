// AiTool 'director': project analysis (+ optional screen-cue frames) → template recommendation.
import type { AiOutput, AiTool, Command } from '@s47/core';
import { cmd } from '@s47/core';
import { ALL_PLATFORMS } from '../util.ts';
import type { PixelSampler } from '../frames.ts';
import { profileFromProject, routeTemplate, screenRecordingScore, type DirectorPick, type MediaProfile } from './router.ts';

export const directorTool: AiTool = {
  id: 'director',
  name: 'Director (template suggest)',
  offline: true,
  platforms: ALL_PLATFORMS,
  models: [],
  /**
   * options: `profile` (a full/partial {@link MediaProfile}, merged over the one derived from the project),
   * `assetIds`, `hasLyrics`, `aspect` (target), `pixelSampler` (samples 5 frames of the main video for
   * the screen-recording test), `apply` (also set the project's default caption style).
   */
  async run(input, ctx, _signal, onProgress): Promise<AiOutput> {
    const o = input.options ?? {};
    const ids = (o.assetIds as string[] | undefined) ?? (input.assetId ? [input.assetId] : undefined);
    const extra: Partial<MediaProfile> = { ...(o.profile as Partial<MediaProfile> | undefined) };
    if (o.hasLyrics !== undefined) extra.hasLyrics = !!o.hasLyrics;
    let profile = profileFromProject(ctx.project, ids, extra);
    const ps = o.pixelSampler as PixelSampler | undefined;
    if (ps && profile.duration > 0 && extra.screenScore === undefined) {
      const frames = [];
      for (let k = 1; k <= 5; k++) { const f = await ps((profile.duration * k) / 6); if (f) frames.push(f); onProgress(k / 6); }
      const name = ids?.[0] ? ctx.project.assets[ids[0]]?.name ?? '' : '';
      profile = { ...profile, screenScore: screenRecordingScore(frames, name) };
    }
    const pick: DirectorPick = routeTemplate(profile, (o.aspect as DirectorPick['aspect'] | undefined) ?? '9:16');
    const commands: Command[] = o.apply ? [cmd('project.setDefaults', { patch: { captionStyle: pick.captionStyle } }, 'Director')] : [];
    onProgress(1);
    return { commands, data: { pick, profile }, warnings: [] };
  },
};
