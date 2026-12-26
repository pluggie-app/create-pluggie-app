import { z } from "zod";

/**
 * What the site serves under `/kit`: only the part this package reads.
 */

export const kitIdSchema = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);

/** `app` is the kit served at the root of `/kit`. */
export const APP_KIT_ID = "app";

export const kitEntrySchema = z.object({
  id: kitIdSchema,
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  description: z.string(),
});
export type KitEntry = z.infer<typeof kitEntrySchema>;

/** `GET /kit/index.json`. */
export const kitIndexSchema = z.object({ kits: z.array(kitEntrySchema).min(1) });

/** `GET /kit/[<id>/]latest.json`: only the link this package follows. */
export const kitLatestSchema = z.object({ filesUrl: z.url() });

const relativePath = z
  .string()
  .min(1)
  .refine(
    (p) =>
      !p.startsWith("/") &&
      !p.includes("\\") &&
      p.split("/").every((s) => s !== ".." && s !== "" && s !== "."),
    "a relative path inside the project",
  );

export const kitFileSchema = z.object({ path: relativePath, content: z.string() });
export type KitFile = z.infer<typeof kitFileSchema>;

/** `GET <filesUrl>?name=<project>`. */
export const kitBundleSchema = z.object({ files: z.array(kitFileSchema).min(1) });

/** The error body the site answers with. */
export const refusalSchema = z.object({ error: z.string() });

/** A project name, as the site accepts it (also the npm package name). */
export const projectNameSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/);
