import { readdirSync, existsSync } from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import type { Client } from 'discord.js';
import type { Command } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// tsx で動かすときは .ts、ビルド後は .js を読む（.d.ts は除く）
const isModuleFile = (f: string) => /\.(js|ts)$/.test(f) && !f.endsWith('.d.ts');

export async function loadCommands(): Promise<Command[]> {
  const dir = path.join(__dirname, 'commands');
  const commands: Command[] = [];
  for (const file of readdirSync(dir).filter(isModuleFile)) {
    const mod = await import(pathToFileURL(path.join(dir, file)).href);
    if ('data' in mod && 'execute' in mod) commands.push(mod as Command);
  }
  return commands;
}

// src/features/ の機能を読み込む
export async function loadFeatures(client: Client): Promise<void> {
  const dir = path.join(__dirname, 'features');
  if (!existsSync(dir)) return;
  for (const file of readdirSync(dir).filter(isModuleFile)) {
    const feature = await import(pathToFileURL(path.join(dir, file)).href);
    feature.register?.(client);
  }
}
