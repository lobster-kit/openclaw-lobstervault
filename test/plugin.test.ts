import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function readJSON(file: string) {
  return JSON.parse(readFileSync(resolve(root, file), "utf8"));
}

describe("openclaw plugin structure", () => {
  const pkg = readJSON("package.json");
  const manifest = readJSON("openclaw.plugin.json");

  describe("package.json", () => {
    it("has openclaw.extensions pointing to index.ts", () => {
      expect(pkg.openclaw).toBeDefined();
      expect(pkg.openclaw.extensions).toEqual(["./index.ts"]);
    });

    it("is type: module", () => {
      expect(pkg.type).toBe("module");
    });

    it("includes index.ts in files", () => {
      expect(pkg.files).toContain("index.ts");
    });

    it("includes openclaw.plugin.json in files", () => {
      expect(pkg.files).toContain("openclaw.plugin.json");
    });

    it("includes skills directory in files", () => {
      expect(pkg.files).toContain("skills");
    });

    it("depends on @lobsterkit/vault", () => {
      expect(pkg.dependencies["@lobsterkit/vault"]).toBeDefined();
    });

    it("depends on @sinclair/typebox", () => {
      expect(pkg.dependencies["@sinclair/typebox"]).toBeDefined();
    });

    it("has openclaw as peerDependency", () => {
      expect(pkg.peerDependencies.openclaw).toBeDefined();
    });
  });

  describe("openclaw.plugin.json", () => {
    it("has a valid id", () => {
      expect(manifest.id).toBe("lobstervault");
    });

    it("has name and description", () => {
      expect(manifest.name).toBe("LobsterVault");
      expect(manifest.description).toBeTruthy();
    });

    it("has a configSchema with type object", () => {
      expect(manifest.configSchema).toBeDefined();
      expect(manifest.configSchema.type).toBe("object");
      expect(manifest.configSchema.additionalProperties).toBe(false);
    });

    it("declares skills directory", () => {
      expect(manifest.skills).toContain("./skills");
    });

    it("version matches package.json", () => {
      expect(manifest.version).toBe(pkg.version);
    });
  });

  describe("skills/SKILL.md", () => {
    const skill = readFileSync(resolve(root, "skills/SKILL.md"), "utf8");

    it("exists and has content", () => {
      expect(skill.length).toBeGreaterThan(50);
    });

    it("has YAML frontmatter with name: lobstervault", () => {
      expect(skill).toMatch(/^---\n/);
      expect(skill).toMatch(/name:\s*lobstervault/);
    });
  });

  describe("index.ts", () => {
    const entry = readFileSync(resolve(root, "index.ts"), "utf8");

    it("uses definePluginEntry from focused subpath", () => {
      expect(entry).toContain('from "openclaw/plugin-sdk/plugin-entry"');
    });

    it("registers expected tools", () => {
      const tools = [
        "lobstervault_set_secret",
        "lobstervault_get_secret",
        "lobstervault_delete_secret",
        "lobstervault_list_secrets",
        "lobstervault_inject_secrets",
        "lobstervault_rotate_secret",
        "lobstervault_share_secret",
        "lobstervault_get_account",
      ];
      for (const tool of tools) {
        expect(entry).toContain(`"${tool}"`);
      }
    });

    it("exports default plugin entry", () => {
      expect(entry).toMatch(/export default definePluginEntry/);
    });
  });
});
