import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPTIONS,
  PRESETS,
  countMatches,
  replaceAll,
  replaceFirst,
  runRules,
  type ReplaceOptions,
  type Rule,
} from "../lib/findReplace";

const opts = (o: Partial<ReplaceOptions> = {}): ReplaceOptions => ({ ...DEFAULT_OPTIONS, ...o });

describe("Find & Replace engine", () => {
  it("replaces all (case-insensitive by default)", () => {
    const { result, count } = replaceAll("Cat cat CAT", "cat", "dog", opts());
    expect(count).toBe(3);
    expect(result).toBe("dog dog dog");
  });

  it("replaces only the first match", () => {
    const { result, count } = replaceFirst("a a a", "a", "b", opts());
    expect(count).toBe(1);
    expect(result).toBe("b a a");
  });

  it("respects case sensitivity", () => {
    expect(replaceAll("Cat cat", "cat", "dog", opts({ caseSensitive: true })).count).toBe(1);
  });

  it("matches whole words only", () => {
    const { result } = replaceAll("cat category cat", "cat", "X", opts({ wholeWord: true }));
    expect(result).toBe("X category X");
  });

  it("supports regex with backreferences", () => {
    const { result } = replaceAll("2024-01-02", "(\\d+)-(\\d+)-(\\d+)", "$3/$2/$1", opts({ regex: true }));
    expect(result).toBe("02/01/2024");
  });

  it("preserves capitalization when asked", () => {
    const { result } = replaceAll("Hello HELLO hello", "hello", "world", opts({ preserveCase: true }));
    expect(result).toBe("World WORLD world");
  });

  it("counts matches without mutating", () => {
    expect(countMatches("aaa", "a", opts())).toBe(3);
    expect(countMatches("", "a", opts())).toBe(0);
    expect(countMatches("abc", "", opts())).toBe(0);
  });

  it("throws on invalid regex via countMatches", () => {
    expect(() => countMatches("abc", "(", opts({ regex: true }))).toThrow();
  });

  it("runs batch rules in order", () => {
    const rules: Rule[] = [
      { id: "1", find: "a", replace: "b", enabled: true },
      { id: "2", find: "b", replace: "c", enabled: true },
    ];
    // a -> b (all), then b -> c (all) => everything becomes c.
    const { result, total } = runRules("a a a", rules, opts());
    expect(result).toBe("c c c");
    expect(total).toBe(6); // 3 in first rule, 3 in second
  });

  it("skips disabled batch rules", () => {
    const rules: Rule[] = [
      { id: "1", find: "a", replace: "b", enabled: false },
      { id: "2", find: "a", replace: "z", enabled: true },
    ];
    expect(runRules("aaa", rules, opts()).result).toBe("zzz");
  });

  it("order matters in batch rules", () => {
    const forward: Rule[] = [
      { id: "1", find: "1", replace: "2", enabled: true },
      { id: "2", find: "2", replace: "3", enabled: true },
    ];
    const reversed: Rule[] = [forward[1], forward[0]];
    expect(runRules("1", forward, opts()).result).toBe("3");
    expect(runRules("1", reversed, opts()).result).toBe("2");
  });
});

describe("Find & Replace presets", () => {
  const preset = (id: string) => PRESETS.find((p) => p.id === id)!;

  it("commas to line breaks", () => {
    expect(preset("commas-to-lines").run("a, b, c")).toBe("a\nb\nc");
  });
  it("remove duplicate lines", () => {
    expect(preset("dedupe-lines").run("a\nb\na\nc\nb")).toBe("a\nb\nc");
  });
  it("trim every line", () => {
    expect(preset("trim-lines").run("  a  \n b ")).toBe("a\nb");
  });
  it("sort lines", () => {
    expect(preset("sort-lines").run("c\na\nb")).toBe("a\nb\nc");
  });
  it("collapse repeated spaces", () => {
    expect(preset("collapse-spaces").run("a    b")).toBe("a b");
  });
  it("remove HTML tags", () => {
    expect(preset("strip-html").run("<b>hi</b>")).toBe("hi");
  });
  it("remove line numbering", () => {
    expect(preset("strip-numbering").run("1. one\n2) two\n- three")).toBe("one\ntwo\nthree");
  });
  it("convert smart quotes", () => {
    expect(preset("smart-quotes").run("“hi” ‘yo’")).toBe('"hi" \'yo\'');
  });
});
