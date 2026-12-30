const path = require('node:path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const COLOR = 0x00f0ff;
const LOOP = { off: 'Loop', song: 'Loop: Lagu', queue: 'Loop: Antrean' };

const button = (id, emoji, label, active) => new ButtonBuilder()
  .setCustomId(`music:${id}`)
  .setEmoji(emoji)
  .setLabel(label)
  .setStyle(active ? ButtonStyle.Primary : ButtonStyle.Secondary);

const link = (s) => `[${s.title.replace(/[[\]]/g, '')}](https://youtu.be/${s.videoId})`;

const added = (song, position, user) => new EmbedBuilder()
  .setColor(COLOR)
  .setAuthor({ name: `Song Added to Queue #${position}`, iconURL: user.displayAvatarURL() })
  .setDescription(`${link(song)} \`[ ${song.duration} ]\``);

const skipped = (song, user) => new EmbedBuilder()
  .setColor(COLOR)
  .setDescription(`⏭️ <@${user.id}> *Skipped* ${link(song)}`);

function panel(q) {
  const s = q.current;
  const paused = q.player.state.status === 'paused';
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle('✨ MUSIC PANEL ✨')
    .setDescription(`### ${link(s)}`)
    .addFields(
      { name: '👤 Requested By', value: s.requester, inline: true },
      { name: '⏱️ Duration', value: `\`${s.duration}\``, inline: true },
      { name: '🎤 Author', value: `\`${s.author}\``, inline: true },
    )
    .setFooter({ text: `Volume ${q.volume}% • Antrean ${q.songs.length} • AutoPlay ${q.autoplay ? 'ON' : 'OFF'}` });
  const disc = paused ? 'disc.png' : 'disc.gif';
  embed.setThumbnail(`attachment://${disc}`);

  const rows = [
    [button('down', '🔉', 'Down'), button('back', '⏮️', 'Back'),
      button('pause', paused ? '▶️' : '⏸️', paused ? 'Resume' : 'Pause'),
      button('skip', '⏭️', 'Skip'), button('up', '🔊', 'Up')],
    [button('shuffle', '🔀', 'Shuffle'), button('loop', '🔁', LOOP[q.loop], q.loop !== 'off'),
      button('stop', '⏹️', 'Stop'), button('autoplay', '♾️', 'AutoPlay', q.autoplay),
      button('playlist', '🎶', 'Playlist')],
  ].map((items) => new ActionRowBuilder().addComponents(items));

  return { embeds: [embed], components: rows, files: [path.join(__dirname, '..', 'assets', disc)] };
}

const list = (q) => {
  const songs = q.songs.slice(0, 10).map((s, i) => `${i + 1}. ${s.title}`).join('\n');
  return `Sekarang: **${q.current?.title ?? '-'}**\n${songs || 'Antrean kosong.'}`.slice(0, 2000);
};

module.exports = { panel, list, added, skipped };
