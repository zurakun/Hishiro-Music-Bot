const path = require('node:path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, EmbedBuilder, MessageFlags } = require('discord.js');

const COLOR = 0xd9dbde;
const LOOP = { song: 'Repeat: Lagu', queue: 'Repeat: Antrean' };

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
  const text = (content) => (t) => t.setContent(content);
  const blue = (id, label) => new ButtonBuilder()
    .setCustomId(`music:${id}`).setLabel(label).setStyle(ButtonStyle.Secondary);
  const row = (...items) => new ActionRowBuilder().addComponents(items);

  const detail = [
    '### Detail Lagu',
    `▫️ **Judul:** ${link(s)}`,
    `▫️ **Artis:** ${s.author}`,
    `▫️ **Durasi:** ${s.duration}`,
    `▫️ **Request:** ${s.requester}`,
  ].join('\n');

  const disc = paused ? 'disc.png' : 'disc.gif';
  const box = new ContainerBuilder()
    .setAccentColor(COLOR)
    .addTextDisplayComponents(text('## NOW PLAYING'))
    .addSeparatorComponents((x) => x);

  box.addSectionComponents((section) => section
    .addTextDisplayComponents(text(detail))
    .setThumbnailAccessory((t) => t.setURL(`attachment://${disc}`)));

  box
    .addSeparatorComponents((x) => x)
    .addTextDisplayComponents(text(
      `-# Queue: ${String(q.songs.length).padStart(2, '0')} • Volume: ${q.volume}% • AutoPlay: ${q.autoplay ? 'ON' : 'OFF'}\n-# © 2026 Hishiro`,
    ))
    .addActionRowComponents(
      row(blue('back', 'Previous'), blue('pause', paused ? 'Resume' : 'Pause'), blue('skip', 'Skip'),
        blue('stop', 'Stop')),
      row(blue('shuffle', 'Shuffle'), blue('loop', q.loop === 'off' ? 'Repeat' : LOOP[q.loop]),
        blue('playlist', 'Queue'), blue('autoplay', 'AutoPlay')),
    );

  return {
    components: [box],
    flags: MessageFlags.IsComponentsV2,
    files: [path.join(__dirname, '..', 'assets', disc)],
  };
}

const list = (q) => {
  const songs = q.songs.slice(0, 10).map((s, i) => `${i + 1}. ${s.title}`).join('\n');
  return `Sekarang: **${q.current?.title ?? '-'}**\n${songs || 'Antrean kosong.'}`.slice(0, 2000);
};

module.exports = { panel, list, added, skipped };
