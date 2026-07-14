/**
 * Find & Replace engine (pure logic).
 *
 * Supports literal or regex search, case sensitivity, whole-word matching,
 * multiline mode, and capitalization preservation. Also provides a library of
 * one-click text transformation presets.
 */

export interface ReplaceOptions {
  caseSensitive: boolean;
  wholeWord: boolean;
  regex: boolean;
  multiline: boolean;
  preserveCase: boolean;
}

export const DEFAULT_OPTIONS: ReplaceOptions = {
  caseSensitive: false,
  wholeWord: false,
  regex: false,
  multiline: false,
  preserveCase: false,
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export class InvalidPatternError extends Error {}

/** Build a global RegExp from find text + options. Throws InvalidPatternError. */
export function buildRegex(find: string, opts: ReplaceOptions): RegExp {
  let pattern = opts.regex ? find : escapeRegExp(find);
  if (opts.wholeWord) pattern = `\\b(?:${pattern})\\b`;
  let flags = "g";
  if (!opts.caseSensitive) flags += "i";
  if (opts.multiline) flags += "m";
  try {
    return new RegExp(pattern, flags);
  } catch (e) {
    throw new InvalidPatternError((e as Error).message);
  }
}

/** Count matches without mutating text. */
export function countMatches(text: string, find: string, opts: ReplaceOptions): number {
  if (!find) return 0;
  const re = buildRegex(find, opts);
  let n = 0;
  // Reset lastIndex handling by iterating with matchAll on a fresh regex.
  for (const _ of text.matchAll(re)) {
    void _;
    n++;
  }
  return n;
}

/** Apply capitalization of the source match onto the replacement string. */
function applyCase(source: string, replacement: string): string {
  if (source.length === 0) return replacement;
  // ALL CAPS
  if (source === source.toUpperCase() && source !== source.toLowerCase()) {
    return replacement.toUpperCase();
  }
  // all lower
  if (source === source.toLowerCase()) {
    return replacement.toLowerCase();
  }
  // Capitalized first letter
  if (source[0] === source[0].toUpperCase() && source.slice(1) === source.slice(1).toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1).toLowerCase();
  }
  return replacement;
}

/** Replace the first match only. Returns text + how many were replaced (0 or 1). */
export function replaceFirst(
  text: string,
  find: string,
  replace: string,
  opts: ReplaceOptions,
): { result: string; count: number } {
  if (!find) return { result: text, count: 0 };
  const re = buildRegex(find, opts);
  let count = 0;
  const result = text.replace(re, (match, ...args) => {
    if (count > 0) return match;
    count++;
    return substitute(match, replace, opts, args);
  });
  return { result, count };
}

/** Replace all matches. */
export function replaceAll(
  text: string,
  find: string,
  replace: string,
  opts: ReplaceOptions,
): { result: string; count: number } {
  if (!find) return { result: text, count: 0 };
  const re = buildRegex(find, opts);
  let count = 0;
  const result = text.replace(re, (match, ...args) => {
    count++;
    return substitute(match, replace, opts, args);
  });
  return { result, count };
}

function substitute(match: string, replace: string, opts: ReplaceOptions, groupArgs: unknown[]): string {
  let out = replace;
  if (opts.regex) {
    // String.replace callback args: (p1, p2, ..., offset, string, groups?)
    // Strip the trailing offset(number), string(string) and optional groups(object)
    // to isolate the positional capture groups.
    const args = groupArgs.slice();
    if (args.length && typeof args[args.length - 1] === "object") args.pop(); // named groups object
    args.pop(); // full string
    args.pop(); // offset
    const captures = args as (string | undefined)[];
    // Support $&, $1..$9 backreferences.
    out = replace
      .replace(/\$&/g, match)
      .replace(/\$(\d)/g, (_, d) => {
        const g = captures[Number(d) - 1];
        return g == null ? "" : String(g);
      });
  }
  if (opts.preserveCase) out = applyCase(match, out);
  return out;
}

export interface Rule {
  id: string;
  find: string;
  replace: string;
  enabled: boolean;
}

/** Run a list of rules in order, each as a global replace, sharing options. */
export function runRules(
  text: string,
  rules: Rule[],
  opts: ReplaceOptions,
): { result: string; total: number; perRule: number[] } {
  let current = text;
  const perRule: number[] = [];
  let total = 0;
  for (const rule of rules) {
    if (!rule.enabled || !rule.find) {
      perRule.push(0);
      continue;
    }
    try {
      const { result, count } = replaceAll(current, rule.find, rule.replace, opts);
      current = result;
      perRule.push(count);
      total += count;
    } catch {
      perRule.push(0);
    }
  }
  return { result: current, total, perRule };
}

// ---- Presets -------------------------------------------------------------

export interface Preset {
  id: string;
  label: string;
  run: (text: string) => string;
}

export const PRESETS: Preset[] = [
  { id: "commas-to-lines", label: "Commas → line breaks", run: (t) => t.replace(/\s*,\s*/g, "\n") },
  { id: "lines-to-commas", label: "Line breaks → commas", run: (t) => t.split(/\r?\n/).filter((l) => l.trim() !== "").join(", ") },
  { id: "tabs-to-spaces", label: "Tabs → spaces", run: (t) => t.replace(/\t/g, "  ") },
  { id: "collapse-spaces", label: "Collapse repeated spaces", run: (t) => t.replace(/[ \t]{2,}/g, " ") },
  { id: "collapse-blank", label: "Collapse blank lines", run: (t) => t.replace(/\n{3,}/g, "\n\n") },
  {
    id: "dedupe-lines",
    label: "Remove duplicate lines",
    run: (t) => {
      const seen = new Set<string>();
      return t
        .split(/\r?\n/)
        .filter((l) => {
          if (seen.has(l)) return false;
          seen.add(l);
          return true;
        })
        .join("\n");
    },
  },
  { id: "trim-lines", label: "Trim every line", run: (t) => t.split(/\r?\n/).map((l) => l.trim()).join("\n") },
  { id: "sort-lines", label: "Sort lines", run: (t) => t.split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join("\n") },
  {
    id: "smart-quotes",
    label: "Convert smart quotes",
    run: (t) => t.replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"').replace(/–|—/g, "-").replace(/…/g, "..."),
  },
  { id: "strip-html", label: "Remove HTML tags", run: (t) => t.replace(/<[^>]*>/g, "") },
  { id: "strip-numbering", label: "Remove line numbering", run: (t) => t.split(/\r?\n/).map((l) => l.replace(/^\s*(?:\d+[.)]|[-*•])\s+/, "")).join("\n") },
];
