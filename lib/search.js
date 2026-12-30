const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags, StringSelectMenuBuilder,
} = require('discord.js');
const { connect, advance, searchSongs } = require('./player');
const { added } = require('./panel');

const sessions = new Map();
const cut = (text, max = 100) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

async function start(interaction) {
  if (!interaction.member.voice.channel) return interaction.reply('Masuk voice channel dulu.');
  await interaction.deferReply();

  const query = interaction.options.getString('judul');
  const songs = await searchSongs(query, `<@${interaction.user.id}>`);
  if (!songs.length) return interaction.editReply('Lagunya gak ketemu, coba kata kunci lain.');

  const id = interaction.id;
  sessions.set(id, { songs, userId: interaction.user.id });
  setTimeout(() => {
    if (sessions.delete(id)) {
      interaction.editReply({ content: 'Waktu memilih habis, `/search` lagi ya.', embeds: [], components: [] }).catch(() => {});
    }
  }, 60_000);

  const embed = new EmbedBuilder()
    .setColor(0xd9dbde)
    .setTitle(cut(`🔎 Hasil pencarian: ${query}`, 256))
    .setDescription(songs.map((s, i) => `**${i + 1}.** ${cut(s.title, 70)}\n-# ${cut(s.author, 60)} • ${s.duration}`).join('\n'))
    .setFooter({ text: 'Pilih lagu di menu bawah (60 detik)' });

  const menu = new StringSelectMenuBuilder()
    .setCustomId(`search:pick:${id}`)
    .setPlaceholder('🎵 Pilih lagu yang mau diputar')
    .addOptions(songs.map((s, i) => ({
      label: cut(`${i + 1}. ${s.title}`),
      description: cut(`${s.author} • ${s.duration}`),
      value: String(i),
    })));
  const cancel = new ButtonBuilder()
    .setCustomId(`search:cancel:${id}`).setLabel('Batal').setStyle(ButtonStyle.Secondary);

  await interaction.editReply({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(menu), new ActionRowBuilder().addComponents(cancel)],
  });
}

async function choose(interaction) {
  const [, action, id] = interaction.customId.split(':');
  const session = sessions.get(id);
  const say = (content) => interaction.reply({ content, flags: MessageFlags.Ephemeral });
  if (!session) return say('Pencarian ini sudah kedaluwarsa, `/search` lagi ya.');
  if (session.userId !== interaction.user.id) return say('Ini pencarian orang lain. Pakai `/search` sendiri ya.');

  if (action === 'cancel') {
    sessions.delete(id);
    return interaction.update({ content: 'Pencarian dibatalkan.', embeds: [], components: [] });
  }

  const channel = interaction.member.voice.channel;
  if (!channel) return say('Masuk voice channel dulu.');

  const song = session.songs[Number(interaction.values[0])];
  sessions.delete(id);
  await interaction.deferUpdate();

  const q = await connect(channel, interaction.channel);
  if (q.channelId !== channel.id) {
    return interaction.editReply({ content: 'Bot lagi dipakai di voice channel lain.', embeds: [], components: [] });
  }
  q.songs.push(song);
  await interaction.editReply({ embeds: [added(song, q.songs.length, interaction.user)], components: [] });
  if (!q.current) await advance(q);
}

module.exports = { start, choose };
