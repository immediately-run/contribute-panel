// The save-error recovery mapper (CONTRIBUTE_SPEC §12, R3-994 / R3-984): an error
// event's `recovery` field plus "did the user type the branch name" decide what the
// error region offers next to the message. PURE, extracted from the component so
// every mapping — including the unknown and absent shapes — is unit-testable
// without a host (the saveOptions rule, R3-985).
import type { OpenPRResumeContext, RecoveryAction } from "@immediately-run/sdk";

/** What the error region renders beside the message. `null` ⇒ the bare message
 *  (the unknown/absent shape — no invented action). */
export type RecoveryPlan =
  | { action: "open-pr"; context: OpenPRResumeContext }
  | { action: "switch-to-pr" }
  /** A git target's "switch to a PR": turn the form to a new branch, which the
   *  user names before saving (GIT_SERVE_SPEC §8a). Nothing is re-run. */
  | { action: "commit-to-new-branch" }
  /** `canForce`: §8.8's force-update is offered. `hint` names what to do. */
  | { action: "use-different-name"; canForce: boolean; hint: string }
  | { action: "retry" }
  /** A git target's branch moved on the server: refresh to its head and commit
   *  again, or commit to a new branch (GIT_SERVE_SPEC §8a). */
  | { action: "refresh-and-retry" }
  | null;

/** The name hint of a GitHub save: its `use-different-name` is a taken name. */
export const NAME_TAKEN_HINT = "The branch name is already taken — edit it above and save again.";
/** A git save's `use-different-name` is a taken name OR one git refuses; the
 *  error message above says which. */
export const GIT_NAME_HINT = "Edit the branch name above and save again.";

/** Map the error event to the recovery plan. `typedBranchName` is whether the
 *  user typed the branch name this session (an empty field means the host
 *  generated it, so §8.8's force-update is not the user's to offer). `git`: the
 *  target is a git-serve repository, which has no pull request and no force-update
 *  (the host refuses `forceUpdateBranch` on it). */
export function recoveryPlan(
  ev: { recovery?: RecoveryAction; openPR?: OpenPRResumeContext },
  typedBranchName: boolean,
  git = false,
): RecoveryPlan {
  switch (ev.recovery) {
    case "retry":
      return { action: "retry" };
    case "refresh-and-retry":
      return { action: "refresh-and-retry" };
    case "switch-to-pr":
      return git ? { action: "commit-to-new-branch" } : { action: "switch-to-pr" };
    case "use-different-name":
      return git
        ? { action: "use-different-name", canForce: false, hint: GIT_NAME_HINT }
        : { action: "use-different-name", canForce: typedBranchName, hint: NAME_TAKEN_HINT };
    case "open-pr":
      // The context is minted by the host and passed back unchanged; a missing
      // context is an unknown shape, not an offerable resume — the bare message.
      return ev.openPR ? { action: "open-pr", context: ev.openPR } : null;
    default:
      return null;
  }
}
