// しりとりの判定（言葉の読み取りと、つながりの確認）

const SMALL: Record<string, string> = {
  ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お',
  ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', ゎ: 'わ', っ: 'つ',
};

// のばす音「ー」のときに使う、ひらがなの母音
const VOWEL: Record<string, string> = {};
for (const [vowel, row] of Object.entries({
  あ: 'あかがさざただなはばぱまやらわ',
  い: 'いきぎしじちぢにひびぴみり',
  う: 'うくぐすずつづぬふぶぷむゆるゔ',
  え: 'えけげせぜてでねへべぺめれ',
  お: 'おこごそぞとどのほぼぽもよろを',
})) {
  for (const c of row) VOWEL[c] = vowel;
}

const normalizeSmall = (c: string): string => SMALL[c] ?? c;

// 濁点・半濁点をとった形（「が」と「か」を同じ扱いにするため）
const base = (c: string): string => c.normalize('NFD').replace(/[\u3099\u309A]/g, '');

// ひらがな・カタカナだけの発言なら、ひらがなに直した読みを返す。それ以外（漢字・記号・英数字など）は雑談なので null
export function toReading(text: string): string | null {
  const s = text.normalize('NFKC').trim();
  if (!s) return null;
  const hira = s.replace(/[\u30A1-\u30F6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  if (!/^[ぁ-ゖー]+$/.test(hira) || hira.startsWith('ー')) return null;
  return hira;
}

// 言葉のいちばん最初の文字（小さい文字は大きい文字として数える）
export const firstKana = (reading: string): string => normalizeSmall(reading[0]);

// 言葉の最後の文字。「ー」は直前の母音、小さい文字は大きい文字として数える
export function lastKana(reading: string): string {
  let i = reading.length - 1;
  if (reading[i] === 'ー') {
    while (i > 0 && reading[i] === 'ー') i--;
    const prev = normalizeSmall(reading[i]);
    return VOWEL[prev] ?? prev;
  }
  return normalizeSmall(reading[i]);
}

// 前の言葉の最後の文字から始まっているか（濁点・半濁点の違いは同じ扱い）
export const connects = (required: string, first: string): boolean => base(required) === base(first);
