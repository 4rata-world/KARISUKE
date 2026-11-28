// ホスティング用の起動ファイル。TypeScript（src/index.ts）をそのまま実行する
import { register } from 'tsx/esm/api';

register();
await import('./src/index.ts');
