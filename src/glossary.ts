import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import * as deepl from 'deepl-node';

const DIR = './data';
const SLANG_FILE = `${DIR}/slang.json`;     // { "guildId|ja>en": { "ワード": "訳" } }
const IDS_FILE = `${DIR}/glossaries.json`;  // { "guildId|ja>en": "glossaryId" }

type SlangStore = Record<string, Record<string, string>>;
type IdStore = Record<string, string>;

export const base = (code: string): string => code.split('-')[0].toLowerCase();
const keyOf = (guildId: string, from: string, to: string): string =>
  `${guildId}|${base(from)}>${base(to)}`;

function load<T>(file: string): T {
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
  if (!existsSync(file)) return {} as T;
  return JSON.parse(readFileSync(file, 'utf-8')) as T;
}

function save(file: string, data: object): void {
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2));
}

export function getGlossaryId(guildId: string, from: string, to: string): string | null {
  return load<IdStore>(IDS_FILE)[keyOf(guildId, from, to)] ?? null;
}

export function listEntries(guildId: string): { pair: string; entries: Record<string, string> }[] {
  const prefix = `${guildId}|`;
  return Object.entries(load<SlangStore>(SLANG_FILE))
    .filter(([k]) => k.startsWith(prefix))
    .map(([k, entries]) => ({ pair: k.slice(prefix.length).toUpperCase(), entries }));
}

export function setEntry(guildId: string, from: string, to: string, word: string, translation: string): void {
  const slang = load<SlangStore>(SLANG_FILE);
  const key = keyOf(guildId, from, to);
  slang[key] = { ...(slang[key] ?? {}), [word]: translation };
  save(SLANG_FILE, slang);
}

export function removeEntry(guildId: string, from: string, to: string, word: string): boolean {
  const slang = load<SlangStore>(SLANG_FILE);
  const key = keyOf(guildId, from, to);
  if (!slang[key] || !(word in slang[key])) return false;
  delete slang[key][word];
  if (Object.keys(slang[key]).length === 0) delete slang[key];
  save(SLANG_FILE, slang);
  return true;
}

// DeepLの用語集は編集できないので、作り直して古いものを消す
export async function rebuild(
  translator: deepl.Translator,
  guildId: string,
  from: string,
  to: string
): Promise<void> {
  const key = keyOf(guildId, from, to);
  const entries = load<SlangStore>(SLANG_FILE)[key] ?? {};
  const ids = load<IdStore>(IDS_FILE);
  const oldId = ids[key];

  if (Object.keys(entries).length === 0) {
    if (oldId) await translator.deleteGlossary(oldId).catch(() => {});
    delete ids[key];
    save(IDS_FILE, ids);
    return;
  }

  const glossary = await translator.createGlossary(
    `${guildId}-${base(from)}-${base(to)}`,
    base(from) as deepl.LanguageCode,
    base(to) as deepl.LanguageCode,
    new deepl.GlossaryEntries({ entries })
  );
  ids[key] = glossary.glossaryId;
  save(IDS_FILE, ids);
  if (oldId) await translator.deleteGlossary(oldId).catch(() => {});
}
