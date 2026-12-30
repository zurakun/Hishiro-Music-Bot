const { SlashCommandBuilder } = require('discord.js');
const { findSong, connect, advance } = require('../lib/player');
const { added } = require('../lib/panel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Putar lagu')
    .addStringOption((o) => o.setName('lagu').setDescription('Judul atau link').setRequired(true)),
  async run(client, interaction) {
    const channel = interaction.member.voice.channel;
    if (!channel) return interaction.reply('Masuk voice channel dulu.');

    await interaction.deferReply();
    const song = await findSong(interaction.options.getString('lagu'), `<@${interaction.user.id}>`);
    if (!song) return interaction.editReply('Lagunya gak ketemu.');

    const q = await connect(channel, interaction.channel);
    if (q.channelId !== channel.id) return interaction.editReply('Bot lagi dipakai di voice channel lain.');

    q.songs.push(song);
    await interaction.editReply({ embeds: [added(song, q.songs.length, interaction.user)] });
    if (!q.current) await advance(q);
  },
};
