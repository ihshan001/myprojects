/**
 * Runs an async screen action with the two guarantees every write needs:
 * the busy flag always clears, and a failure surfaces instead of freezing the
 * screen with a stuck spinner.
 *
 * Before this existed, 19 screens set `setBusy(true)` and only cleared it on
 * the success path; any SQLite or validation error left the button spinning
 * forever with no message.
 */
export interface ActionContext {
  /** True when the action finished without throwing. */
  ok: boolean;
  /** The error message, when it threw. */
  error: string | null;
}

export async function runAction(
  fn: () => Promise<void>,
  opts: {
    setBusy?: (v: boolean) => void;
    onError?: (message: string) => void;
    /** Fallback message when the thrown value is not an Error. */
    fallback?: string;
  } = {},
): Promise<ActionContext> {
  opts.setBusy?.(true);
  try {
    await fn();
    return { ok: true, error: null };
  } catch (e) {
    const message = e instanceof Error
      ? e.message
      : typeof e === 'string'
        ? e
        : (opts.fallback ?? 'Something went wrong');
    opts.onError?.(message);
    return { ok: false, error: message };
  } finally {
    opts.setBusy?.(false);
  }
}

/**
 * A permission gate for actions that change money or history.
 *
 * Deliberately permissive when nobody is signed in: the owner working alone
 * should not be locked out of their own shop. Once staff sign in, a permission
 * that has never been granted is treated as denied.
 */
export function permissionDenied(
  grants: Record<string, boolean> | null,
  permission: string,
  signedIn: boolean,
): boolean {
  if (!signedIn) return false;
  if (!grants) return true;
  return grants[permission] !== true;
}
