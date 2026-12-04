// Next `output: "standalone"` doesn't copy static assets or /public into the
// standalone folder. This does, so `.next/standalone/server.js` runs self-contained.
import { cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");

if (!existsSync(standalone)) {
  console.error("No .next/standalone — run `next build` with output:'standalone' first.");
  process.exit(1);
}

await cp(path.join(root, ".next", "static"), path.join(standalone, ".next", "static"), {
  recursive: true,
});
if (existsSync(path.join(root, "public"))) {
  await cp(path.join(root, "public"), path.join(standalone, "public"), { recursive: true });
}

// Next's file tracing copies sharp's JS but not libvips' shared library
// (`@img/sharp-libvips-*/lib/libvips-cpp.so.*`), so sharp fails to load at
// runtime in the standalone server. Copy the native packages over whole.
const img = path.join(root, "node_modules", "@img");
if (existsSync(img)) {
  await cp(img, path.join(standalone, "node_modules", "@img"), { recursive: true, force: true });
}

// Fail the build now rather than on the first image upload in production.
try {
  execFileSync(process.execPath, ["-e", "require('sharp')"], { cwd: standalone, stdio: "pipe" });
} catch (err) {
  console.error("sharp does not load inside .next/standalone:\n" + (err.stderr?.toString() ?? err));
  process.exit(1);
}

console.log("Copied .next/static, public and @img (sharp) into .next/standalone; sharp loads.");
