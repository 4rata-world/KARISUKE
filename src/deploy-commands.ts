/**
 * deploy-commands.ts
 * スラッシュコマンドをDiscordに登録するスクリプト
 * 初回セットアップ時と、コマンドを追加・変更したときに実行する
 *
 * 実行: npm run deploy
 */

import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { loadCommands } from './loader.js';
import { requireEnv } from './utils.js';

const body = [];
for (const command of await loadCommands()) {
  body.push(command.data.toJSON());
  console.log(`  ✔ ${command.data.name}`);
}

const rest = new REST().setToken(requireEnv('DISCORD_TOKEN'));

console.log(`\n📡 ${body.length}個のコマンドを登録中...`);

const data = (await rest.put(Routes.applicationCommands(requireEnv('CLIENT_ID')), {
  body,
})) as unknown[];

console.log(`✅ ${data.length}個のスラッシュコマンドを登録しました！`);
