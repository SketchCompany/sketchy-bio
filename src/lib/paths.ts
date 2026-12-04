import "server-only";
import path from "node:path";

/**
 * The project root. The standalone server (`.next/standalone/server.js`)
 * chdirs into its own folder, which `next build` wipes, so data paths must not
 * be resolved against the working directory there.
 */
export function appRoot(): string {
  const cwd = process.cwd();
  return cwd.endsWith(path.join(".next", "standalone")) ? path.resolve(cwd, "..", "..") : cwd;
}

/** An absolute path as-is; a relative one under the project root. */
export function dataDir(dir: string): string {
  return path.isAbsolute(dir) ? dir : path.join(appRoot(), dir);
}

/** Uploaded images/videos, served by `src/app/uploads/[file]/route.ts`. */
export function uploadDir(): string {
  return dataDir(process.env.UPLOAD_DIR || "storage/uploads");
}
