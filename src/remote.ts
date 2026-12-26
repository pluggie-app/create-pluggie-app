import type { z } from "zod";
import { KitError } from "./errors";
import {
  APP_KIT_ID,
  type KitEntry,
  type KitFile,
  kitBundleSchema,
  kitIndexSchema,
  kitLatestSchema,
  refusalSchema,
} from "./schema";
import type { KitSource } from "./source";

/** The kits a Pluggie site serves under `/kit`, the same ones `pluggie init --kit` writes. */
export function remoteSource(origin: string, fetchFn: typeof fetch): KitSource {
  async function getJson<T>(url: string, schema: z.ZodType<T>): Promise<T> {
    let response: Response;
    try {
      response = await fetchFn(url);
    } catch (error) {
      throw new KitError(`cannot reach ${url}: ${String(error)}`);
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const refusal = refusalSchema.safeParse(body);
      throw new KitError(
        `${url} answered ${response.status}${refusal.success ? `: ${refusal.data.error}` : ""}`,
      );
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new KitError(`${url} answered something that is not a kit document`);
    return parsed.data;
  }

  return {
    async list(): Promise<KitEntry[]> {
      return (await getJson(`${origin}/kit/index.json`, kitIndexSchema)).kits;
    },
    async files(id: string, name: string): Promise<KitFile[]> {
      const base = id === APP_KIT_ID ? `${origin}/kit` : `${origin}/kit/${id}`;
      const latest = await getJson(`${base}/latest.json`, kitLatestSchema);
      const filesUrl = new URL(latest.filesUrl);
      // The answer is untrusted: never follow it to another host.
      if (filesUrl.origin !== new URL(origin).origin) {
        throw new KitError(`${base}/latest.json points at ${filesUrl.origin}, not ${origin}`);
      }
      filesUrl.searchParams.set("name", name);
      return (await getJson(filesUrl.toString(), kitBundleSchema)).files;
    },
  };
}
