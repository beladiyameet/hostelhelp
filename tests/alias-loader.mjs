import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SRC_ROOT = path.resolve(process.cwd(), "src");

function resolveTsCandidate(basePath) {
  if (fs.existsSync(basePath) && fs.statSync(basePath).isFile()) {
    return pathToFileURL(basePath).href;
  }
  if (fs.existsSync(`${basePath}.ts`)) {
    return pathToFileURL(`${basePath}.ts`).href;
  }
  if (fs.existsSync(path.join(basePath, "index.ts"))) {
    return pathToFileURL(path.join(basePath, "index.ts")).href;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const candidate = resolveTsCandidate(
      path.join(SRC_ROOT, specifier.slice(2))
    );
    if (candidate) {
      return { url: candidate, shortCircuit: true };
    }
  }

  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL &&
    !path.extname(specifier)
  ) {
    const parentDir = path.dirname(new URL(context.parentURL).pathname);
    const fixedParentDir =
      process.platform === "win32" && parentDir.startsWith("/")
        ? parentDir.slice(1)
        : parentDir;
    const candidate = resolveTsCandidate(path.resolve(fixedParentDir, specifier));
    if (candidate) {
      return { url: candidate, shortCircuit: true };
    }
  }

  return nextResolve(specifier, context);
}
