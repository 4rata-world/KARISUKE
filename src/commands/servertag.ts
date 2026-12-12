import {
  SlashCommandBuilder, PermissionFlagsBits, MessageFlags,
  type AutocompleteInteraction, type ChatInputCommandInteraction,
} from 'discord.js';
import { getSetting, setSetting, type ServerTagConfig } from '../config.js';
import { checkMember, isExempt, matchTag } from '../servertag.js';

const MAX_KICKS_PER_SCAN = 50;

export const data = new SlashCommandBuilder()
  .setName('servertag')
  .setDescription('特定のサーバーのタグを表示している人への対応')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((s) => s
    .setName('add')
    .setDescription('対象のサーバーを追加（サーバーIDか招待リンク）')
    .addStringOption((o) => o
      .setName('server').setDescription('サーバーID、または招待リンク').setRequired(true))
    .addStringOption((o) => o
      .setName('name').setDescription('メモ用の名前（省略すると、招待リンクから取れた名前）')))
  .addSubcommand((s) => s
    .setName('remove')
    .setDescription('対象のサーバーから外す')
    .addStringOption((o) => o
      .setName('server').setDescription('外すサーバー').setRequired(true).setAutocomplete(true)))
  .addSubcommand((s) => s.setName('list').setDescription('いまの設定を表示'))
  .addSubcommand((s) => s
    .setName('mode')
    .setDescription('見つけたときの動きを決める')
    .addStringOption((o) => o
      .setName('action').setDescription('動き').setRequired(true)
      .addChoices(
        { name: '通知だけ（初期設定）', value: 'notify' },
        { name: 'キックする', value: 'kick' }
      )))
  .addSubcommand((s) => s
    .setName('scan')
    .setDescription('いるメンバーを、いまチェックする')
    .addBooleanOption((o) => o
      .setName('kick').setDescription('見つけた人をキックする（初期値: 一覧を出すだけ）')));

export async function autocomplete(interaction: AutocompleteInteraction) {
  if (!interaction.guildId) return interaction.respond([]);
  const q = interaction.options.getFocused().trim().toLowerCase();
  const cfg = getSetting(interaction.guildId, 'servertag');
  const matched = (cfg?.servers ?? [])
    .filter((s) => s.name.toLowerCase().includes(q) || s.id.includes(q))
    .slice(0, 25);
  return interaction.respond(
    matched.map((s) => ({ name: `${s.name}（${s.id}）`.slice(0, 100), value: s.id }))
  );
}

const emptyConfig = (): ServerTagConfig => ({ mode: 'notify', servers: [] });

export async function execute(interaction: ChatInputCommandInteraction<'cached'>) {
  const flags = MessageFlags.Ephemeral;
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;
  const cfg = getSetting(guildId, 'servertag') ?? emptyConfig();

  if (sub === 'add') {
    await interaction.deferReply({ flags });
    const input = interaction.options.getString('server', true).trim();
    let id = input.match(/^\d{17,20}$/)?.[0] ?? null;
    let name = interaction.options.getString('name')?.trim() || null;

    if (!id) {
      // 招待リンク（またはコード）から、サーバーを調べる
      const code =
        input.match(/(?:discord\.gg\/|discord(?:app)?\.com\/invite\/)([\w-]+)/i)?.[1] ??
        (/^[\w-]{2,}$/.test(input) ? input : null);
      const invite = code ? await interaction.client.fetchInvite(code).catch(() => null) : null;
      id = invite?.guild?.id ?? null;
      name ??= invite?.guild?.name ?? null;
    }
    if (!id) {
      return interaction.editReply('❌ サーバーを調べられませんでした。サーバーID（数字）か、有効な招待リンクを入力してください。');
    }
    if (id === guildId) {
      return interaction.editReply('⚠️ このサーバー自身は追加できません。');
    }
    if (cfg.servers.some((s) => s.id === id)) {
      return interaction.editReply('⚠️ そのサーバーは、すでに追加されています。');
    }

    cfg.servers.push({ id, name: name ?? '名前不明' });
    setSetting(guildId, 'servertag', cfg);
    const lines = [`✅ **${name ?? id}** を対象に追加しました（いまの動き: ${cfg.mode === 'kick' ? 'キックする' : '通知だけ'}）。`];
    if (cfg.mode === 'notify' && !getSetting(guildId, 'logChannel')) {
      lines.push('⚠️ 通知の送り先がありません。`/modlog` でログのチャンネルを設定してください。');
    }
    return interaction.editReply(lines.join('\n'));
  }

  if (sub === 'remove') {
    const id = interaction.options.getString('server', true).trim();
    const target = cfg.servers.find((s) => s.id === id || s.name === id);
    if (!target) return interaction.reply({ content: '⚠️ そのサーバーは追加されていません。', flags });
    cfg.servers = cfg.servers.filter((s) => s.id !== target.id);
    setSetting(guildId, 'servertag', cfg);
    return interaction.reply({ content: `✅ **${target.name}** を外しました。`, flags });
  }

  if (sub === 'mode') {
    const action = interaction.options.getString('action', true) as ServerTagConfig['mode'];
    if (action === 'kick') {
      if (!interaction.memberPermissions.has(PermissionFlagsBits.KickMembers)) {
        return interaction.reply({ content: '⚠️ キックにする設定には、あなたに「メンバーをキック」の権限が必要です。', flags });
      }
      if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.KickMembers)) {
        return interaction.reply({ content: '❌ Botに「メンバーをキック」の権限がありません。', flags });
      }
    }
    cfg.mode = action;
    setSetting(guildId, 'servertag', cfg);
    return interaction.reply({
      content: action === 'kick'
        ? '✅ 対象のタグを見つけたら、**キックします**。誤って管理者がキックされないよう、管理系の権限をもつ人は対象外です。'
        : '✅ 対象のタグを見つけたら、通知だけします（`/modlog` のチャンネルに送ります）。',
      flags,
    });
  }

  if (sub === 'list') {
    const lines = [
      `🏷️ **サーバータグの設定**`,
      `・動き: ${cfg.mode === 'kick' ? 'キックする' : '通知だけ'}`,
      `・通知の送り先: ${getSetting(guildId, 'logChannel') ? `<#${getSetting(guildId, 'logChannel')}>` : '未設定（`/modlog` で設定）'}`,
      cfg.servers.length > 0
        ? `・対象のサーバー（${cfg.servers.length}）:\n${cfg.servers.map((s) => `　- ${s.name}（${s.id}）`).join('\n')}`
        : '・対象のサーバー: なし（`/servertag add` で追加）',
      '',
      '※ 分かるのは、メンバーが**表示しているタグ**だけです。タグを表示していない人は、そのサーバーにいても検知できません。',
    ];
    return interaction.reply({ content: lines.join('\n').slice(0, 2000), flags });
  }

  // scan
  if (cfg.servers.length === 0) {
    return interaction.reply({ content: '⚠️ 対象のサーバーがありません。先に `/servertag add` で追加してください。', flags });
  }
  const doKick = interaction.options.getBoolean('kick') ?? false;
  if (doKick) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.KickMembers)) {
      return interaction.reply({ content: '⚠️ キックするには、あなたに「メンバーをキック」の権限が必要です。', flags });
    }
    if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.KickMembers)) {
      return interaction.reply({ content: '❌ Botに「メンバーをキック」の権限がありません。', flags });
    }
  }

  await interaction.deferReply({ flags });
  const members = await interaction.guild.members.fetch();
  const hits = [];
  let exempt = 0;
  for (const member of members.values()) {
    if (member.user.bot) continue;
    const hit = matchTag(member.user, cfg);
    if (!hit) continue;
    if (isExempt(member)) {
      exempt += 1;
      continue;
    }
    hits.push({ member, hit });
  }

  if (hits.length === 0) {
    return interaction.editReply(`対象のタグを表示している人は、見つかりませんでした（${members.size}人を確認${exempt > 0 ? `、管理系の人 ${exempt}人は除外` : ''}）。`);
  }

  if (!doKick) {
    const list = hits.slice(0, 20).map(({ member, hit }) => `・${member}（${member.user.tag}）[${hit.tag}] ${hit.serverName}`);
    return interaction.editReply([
      `🏷️ 対象のタグを表示している人: ${hits.length}人（${members.size}人を確認）`,
      ...list,
      hits.length > 20 ? `…ほか${hits.length - 20}人` : '',
      '',
      'キックするには `/servertag scan kick:True` を実行します。',
    ].filter(Boolean).join('\n').slice(0, 2000));
  }

  let kicked = 0;
  let failed = 0;
  for (const { member } of hits.slice(0, MAX_KICKS_PER_SCAN)) {
    const result = await checkMember(member, '一括チェック', true);
    if (result === 'kicked') kicked += 1;
    else failed += 1;
  }
  const rest = hits.length - Math.min(hits.length, MAX_KICKS_PER_SCAN);
  return interaction.editReply([
    `✅ ${kicked}人をキックしました。${failed > 0 ? `（${failed}人はキックできませんでした）` : ''}`,
    rest > 0 ? `⚠️ 一度にキックできるのは${MAX_KICKS_PER_SCAN}人までです。残りの${rest}人は、もう一度実行してください。` : '',
    '結果は `/modlog` のチャンネルにも出ています。',
  ].filter(Boolean).join('\n'));
}
