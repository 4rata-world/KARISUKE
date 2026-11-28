import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  Client,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';

export interface Command {
  data: {
    name: string;
    toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody;
  };
  // メソッド形式で書いているので、各コマンドは ChatInputCommandInteraction<'cached'> で受けてもOK
  execute(interaction: ChatInputCommandInteraction, client: Client<true>): Promise<unknown>;
  // 入力補完（オプションに setAutocomplete(true) を付けたとき）
  autocomplete?(interaction: AutocompleteInteraction): Promise<unknown>;
  // true にすると、DM（サーバー外）でも実行できる
  allowDM?: boolean;
}
