const { SlashCommandBuilder } = require('discord.js');
const { connect, advance } = require('./player');
const { findSong } = require('./sources');
const { added } = require('./panel');

module.exports = (name, description, source) => ({
  data: new SlashCommandBuilder()
    .setName(name)
    .setDescription(description)
    .addStringOption((o) => o.setName('lagu').setDescription('Judul atau link').setRequired(true)),
  async run(client, interaction) {
    const channel = interaction.member.voice.channel;
    if (!channel) return interaction.reply('Masuk voice channel dulu.');

    await interaction.deferReply();
    const song = await findSong(interaction.options.getString('lagu'), `<@${interaction.user.id}>`, source);
    if (!song) return interaction.editReply('Lagunya gak ketemu.');

    const q = await connect(channel, interaction.channel);
    if (q.channelId !== channel.id) return interaction.editReply('Bot lagi dipakai di voice channel lain.');

    q.songs.push(song);
    await interaction.editReply({ embeds: [added(song, q.songs.length, interaction.user)] });
    if (!q.current) await advance(q);
  },
});
