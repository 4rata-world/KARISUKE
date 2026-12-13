// トークンやパスワードのような文字列を見つける
// ※ 見つけた文字列そのものは、どこにも記録しません。種類の名前だけを返します

interface Pattern {
  kind: string;
  re: RegExp;
}

const PATTERNS: Pattern[] = [
  // Discordのボットトークン・ユーザートークン
  { kind: 'Discordのトークン', re: /\b[MNO][A-Za-z\d_-]{23,27}\.[A-Za-z\d_-]{6,7}\.[A-Za-z\d_-]{27,40}\b/ },
  { kind: 'Discordのトークン', re: /\bmfa\.[A-Za-z\d_-]{80,}\b/ },
  // DiscordのWebhookのURL（これだけで、誰でもそのチャンネルに書き込める）
  {
    kind: 'DiscordのWebhookのURL',
    re: /https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api(?:\/v\d+)?\/webhooks\/\d{17,20}\/[A-Za-z\d_-]{60,}/i,
  },
  // 各サービスのキー
  { kind: 'GitHubのトークン', re: /\bgh[pousr]_[A-Za-z\d]{36,}\b/ },
  { kind: 'GitHubのトークン', re: /\bgithub_pat_[A-Za-z\d_]{60,}\b/ },
  { kind: 'AWSのアクセスキー', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { kind: 'Googleのキー', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { kind: 'APIキー（sk-）', re: /\bsk-(?:ant-|proj-)?[A-Za-z\d_-]{32,}\b/ },
  { kind: 'Stripeのキー', re: /\b[rs]k_live_[A-Za-z\d]{20,}\b/ },
  { kind: 'Slackのトークン', re: /\bxox[abprs]-[A-Za-z\d-]{20,}\b/ },
  { kind: 'DeepLのキー', re: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:fx\b/ },
  { kind: '秘密鍵', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY(?: BLOCK)?-----/ },
  // .env をそのまま貼ったとき（DISCORD_TOKEN=... のような行）
  {
    kind: '.env の設定（トークン・パスワードなど）',
    re: /\b[A-Z][A-Z0-9_]*(?:TOKEN|SECRET|API_KEY|PASSWORD)[A-Z0-9_]*\s*=\s*["']?[^\s"']{16,}/,
  },
];

// 見つかった種類の一覧を返す（同じ種類は1つにまとめる）
export function detectSecrets(content: string): string[] {
  const kinds = new Set<string>();
  for (const { kind, re } of PATTERNS) {
    if (re.test(content)) kinds.add(kind);
  }
  return [...kinds];
}

export const SECRET_KINDS = [...new Set(PATTERNS.map((p) => p.kind))];
