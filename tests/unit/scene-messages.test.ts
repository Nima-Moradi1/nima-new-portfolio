import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { HERO_STILLS, HERO_STILL_SIZE } from "@/components/three/stills";
import de from "@/messages/de/scene.json";
import en from "@/messages/en/scene.json";
import fa from "@/messages/fa/scene.json";

const locales = { en, fa, de } as const;

describe("scene messages", () => {
  it("defines the same keys in every language", () => {
    const keys = Object.keys(en).sort();
    expect(keys).toEqual(
      ["controls", "hint", "lamp", "lampOffHint", "lampOnHint", "openResume"].sort(),
    );
    for (const messages of Object.values(locales)) {
      expect(Object.keys(messages).sort()).toEqual(keys);
    }
  });

  it("has no empty strings, em dashes or untranslated copies", () => {
    for (const [locale, messages] of Object.entries(locales)) {
      for (const [key, value] of Object.entries(messages)) {
        expect(typeof value, `${locale}.${key}`).toBe("string");
        expect(value.trim().length, `${locale}.${key}`).toBeGreaterThan(0);
        expect(value, `${locale}.${key}`).not.toMatch(/[\u2014\u2013]/);
        if (locale !== "en") {
          expect(value, `${locale}.${key}`).not.toBe(en[key as keyof typeof en]);
        }
      }
    }
  });

  it("writes Persian in Persian script", () => {
    for (const value of Object.values(fa)) {
      expect(value).toMatch(/[\u0600-\u06ff]/);
    }
  });
});

describe("hero stills", () => {
  it("ships one compact WebP still per theme", () => {
    expect(HERO_STILLS.dark.src).toBe("/assets/hero/desk-still.webp");
    expect(HERO_STILLS.light.src).toBe("/assets/hero/desk-still-light.webp");
    expect(HERO_STILL_SIZE).toBeGreaterThanOrEqual(720);
    for (const still of Object.values(HERO_STILLS)) {
      const path = resolve(process.cwd(), "public", still.src.slice(1));
      expect(statSync(path).size).toBeLessThanOrEqual(60_000);
      const header = readFileSync(path).subarray(0, 12);
      expect(header.toString("latin1", 0, 4)).toBe("RIFF");
      expect(header.toString("latin1", 8, 12)).toBe("WEBP");
      expect(still.blurDataURL).toMatch(/^data:image\/webp;base64,/);
      expect(still.blurDataURL.length).toBeLessThan(1500);
    }
  });

  it("captures a different picture for each theme", () => {
    const read = (src: string) =>
      readFileSync(resolve(process.cwd(), "public", src.slice(1)));
    expect(read(HERO_STILLS.dark.src).equals(read(HERO_STILLS.light.src))).toBe(false);
  });

  it("no longer ships the painting of the old scene", () => {
    // The rebuilt room hangs his portrait and a brand print instead.
    expect(
      existsSync(
        resolve(process.cwd(), "public/assets/hero/senior-engineer-systems-painting.webp"),
      ),
    ).toBe(false);
  });
});
