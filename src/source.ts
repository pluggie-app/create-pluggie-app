import type { KitEntry, KitFile } from "./schema";

/** Where kits come from: the site (`remote.ts`) or a local `kits/` folder (`local.ts`). */
export interface KitSource {
  list(): Promise<KitEntry[]>;
  /** The kit's files with the project name and the API origin filled in. */
  files(id: string, name: string): Promise<KitFile[]>;
}
