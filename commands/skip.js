const { SlashCommandBuilder } = require('discord.js');
const { queues, skip } = require('../lib/player');
const { skipped } = require('../lib/panel');

module.exports = {
  data: new SlashCommandBuilder().setName('skip').setDescription('Lewati lagu'),
  async run(client, interaction) {
    const q = queues.get(interaction.guildId);
    if (!q) return interaction.reply('Gak ada lagu yang diputar.');
    if (interaction.member.voice.channelId !== q.channelId) return interaction.reply('Masuk voice channel yang sama dulu.');
    if (!q.current) return interaction.reply('Gak ada lagu yang diputar.');
    const song = q.current;
    skip(q);
    await interaction.reply({ embeds: [skipped(song, interaction.user)] });
  },
};
