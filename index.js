// ホスティング用の起動ファイル。TypeScript（src/index.ts）をそのまま実行する
// 起動ファイルの初期値が index.js のホストでも、そのまま動く
import { register } from 'tsx/esm/api';

register();
await import('./src/index.ts');
