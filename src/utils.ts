export function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`環境変数 ${name} が設定されていません（.env かホスティング先の環境変数を確認してください）`);
  }
  return value;
}
