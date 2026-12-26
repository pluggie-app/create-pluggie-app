/** A failure the person running the command can fix; the message says how. */
export class KitError extends Error {
  override name = "KitError";
}
