import packageJson from "../package.json" with { type: "json" };

interface CliPackageJson {
  version?: unknown;
}

export function resolveCliVersion(): string {
  const pkg = packageJson as CliPackageJson;
  if (typeof pkg.version === "string" && pkg.version.trim().length > 0) {
    return pkg.version.trim();
  }
  throw new Error("Unable to resolve @getpaseo/cli version from package.json.");
}
