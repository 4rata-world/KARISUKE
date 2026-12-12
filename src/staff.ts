import { PermissionFlagsBits, type GuildMember } from 'discord.js';

// サーバーのオーナーと、管理系の権限をもつ人（自動の対応から外す人）
export function isStaff(member: GuildMember): boolean {
  return (
    member.id === member.guild.ownerId ||
    member.permissions.any([
      PermissionFlagsBits.Administrator,
      PermissionFlagsBits.ManageGuild,
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.BanMembers,
    ])
  );
}
