import {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
  type ChatInputCommandInteraction, type Client,
} from 'discord.js';
import { buildAuthUrl, exchangeCode, getAccountName, isLinked } from '../spotify-api.js';
import { isBotOwner } from '../owner.js';
import { errMessage } from '../utils.js';

export const data = new SlashCommandBuilder()
  .setName('spotify')
  .setDescription('Spotifyの連携（Botの持ち主のみ）')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand((s) => s.setName('link').setDescription('連携の手順とURLを表示'))
  .addSubcommand((s) => s
    .setName('code')
    .setDescription('許可したあとに出てくるコードを貼って連携を完了する')
    .addStringOption((o) => o
      .setName('code').setDescription('コード、またはリダイレクト先のURLごと').setRequired(true)))
  .addSubcommand((s) => s.setName('status').setDescription('連携しているアカウントを表示'));

// DM（サーバー外）でも使える
export const allowDM = true;

export async function execute(interaction: ChatInputCommandInteraction, client: Client<true>) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!(await isBotOwner(client, interaction.user.id))) {
    return interaction.editReply('⚠️ このコマンドはBotの持ち主だけが使えます。');
  }

  const sub = interaction.options.getSubcommand();

  if (sub === 'link') {
    let url: string;
    try {
      url = buildAuthUrl();
    } catch (err) {
      return interaction.editReply(`❌ ${errMessage(err)}`);
    }
    return interaction.editReply([
      '**Spotifyの連携手順**',
      '1. 下のURLを開いて、Spotifyで「同意する」を押します。',
      `2. 開けないページ（example.com）に移動します。これで正常です。アドレスバーの \`code=\` のうしろの文字列（\`&\` の手前まで）をコピーします。`,
      '3. `/spotify code` に貼り付けて実行します。',
      '',
      url,
    ].join('\n'));
  }

  if (sub === 'code') {
    const raw = interaction.options.getString('code', true).trim();
    // URLごと貼られた場合は code= の部分だけ取り出す
    const code = raw.match(/[?&]code=([^&\s]+)/)?.[1] ?? raw;
    try {
      await exchangeCode(code);
      return interaction.editReply(`✅ Spotifyを連携しました（アカウント: ${await getAccountName()}）。`);
    } catch (err) {
      console.error(err);
      return interaction.editReply(`❌ 連携に失敗しました。コードは1回しか使えないので、もう一度 \`/spotify link\` からやり直してください。\n${errMessage(err)}`);
    }
  }

  // status
  if (!isLinked()) return interaction.editReply('Spotifyは連携されていません。');
  try {
    return interaction.editReply(`✅ 連携中のアカウント: ${await getAccountName()}`);
  } catch (err) {
    return interaction.editReply(`⚠️ 連携はありますが、確認に失敗しました。\n${errMessage(err)}`);
  }
}
