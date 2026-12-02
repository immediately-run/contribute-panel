// The form state → contribute() options mapping, extracted from the component so the
// branch-name rule is unit-testable (R3-985): a valid non-empty name rides along in PR
// mode, an empty field sends NO branchName (the host generates the default — the
// placeholder text is never a value), and an invalid name is refused before the host
// is called. The transcript request hint (R3-659) rides the same mapping: present
// as `true` when asked for, absent otherwise.
import type { ContributeMode, ContributeOptions, VcsState } from '@immediately-run/sdk';
import { validateBranchName } from './branchName';

export type SaveOptionsInput = {
  message: string;
  branchName: string;
  mode: ContributeMode;
  /** The "Commit session transcript" checkbox, as it stands for this run. Optional so
   *  the validation-only call (the inline branch-name check) need not name it. */
  transcriptRequested?: boolean;
  /** The target is a git-serve repository (GIT_SERVE_SPEC §8a): `pr` is a commit to
   *  a new branch, which must be named (there is no default), and there is no
   *  transcript. */
  git?: boolean;
};

export type SaveOptions =
  | { ok: true; options: ContributeOptions }
  | { ok: false; reason: string };

export const BRANCH_NAME_PLACEHOLDER =
  'immediately-run/<message-slug>-<commit> — leave empty to use it';

/** A git target's new-branch field has no default name to leave it empty for. */
export const GIT_BRANCH_NAME_PLACEHOLDER = 'Name of the new branch';

/** Why a git new-branch save cannot start yet. */
export const GIT_BRANCH_NAME_REQUIRED = 'Name the new branch to commit to.';

/** The one place this app reads `target.provider`: a git-serve repository, which
 *  saves as a commit with no pull request (GIT_SERVE_SPEC §8a). An older host sends
 *  no provider, which is GitHub. */
export const isGitTarget = (state: Pick<VcsState, 'target'>): boolean =>
  state.target?.provider === 'git';

export function saveOptions(input: SaveOptionsInput): SaveOptions {
  // The name is PR-mode only: direct commits land on the loaded branch, so a stale
  // typed name is IGNORED there — never validated, never sent (round-1 review: a
  // mode-blind validation silently disabled direct commits).
  const branchName = input.mode === 'pr' ? input.branchName.trim() : '';
  if (input.git && input.mode === 'pr' && branchName === '') {
    return { ok: false, reason: GIT_BRANCH_NAME_REQUIRED };
  }
  if (branchName !== '') {
    const v = validateBranchName(branchName);
    if (!v.ok) return { ok: false, reason: v.reason };
  }
  return {
    ok: true,
    options: {
      commitMessage: input.message.trim() || 'Update',
      mode: input.mode,
      // Empty sends NO branchName: the host generates the default — the placeholder
      // text is never a value.
      ...(branchName !== '' ? { branchName } : {}),
      // The hint is a key only when set, never `false`: an unasked run's params are
      // the same object they were before the checkbox existed. It rides in either
      // mode — the host decides whether a transcript applies (R-CT-19: it never
      // offers outside a PR mode), so the mapping stays mode-blind; the app's one
      // mode rule is the checkbox's visibility (R-CT-5's clause), never the wire.
      // A git save has no transcript (GIT_SERVE_SPEC §8a): the hint never rides it.
      ...(input.transcriptRequested === true && !input.git ? { transcriptRequested: true } : {}),
    },
  };
}
