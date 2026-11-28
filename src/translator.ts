import * as deepl from 'deepl-node';
import { requireEnv } from './utils.js';

let instance: deepl.Translator | null = null;

// 最初に使うときに1回だけ作る（deploy-commands では DeepL のキーが無くても動くように）
export function getTranslator(): deepl.Translator {
  instance ??= new deepl.Translator(requireEnv('DEEPL_API_KEY'));
  return instance;
}

// 言語コードは文字列で持ち回っているので、DeepLの型に合わせるための変換
export const toSource = (code: string) => code as deepl.SourceLanguageCode;
export const toTarget = (code: string) => code as deepl.TargetLanguageCode;
