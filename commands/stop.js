const { SlashCommandBuilder } = require('discord.js');
const { queues, destroy } = require('../lib/player');

module.exports = {
  data: new SlashCommandBuilder().setName('stop').setDescription('Stop dan keluar voice'),
  async run(client, interaction) {
    const q = queues.get(interaction.guildId);
    if (!q) return interaction.reply('Gak ada lagu yang diputar.');
    if (interaction.member.voice.channelId !== q.channelId) return interaction.reply('Masuk voice channel yang sama dulu.');
    destroy(interaction.guildId);
    await interaction.reply('Stop.');
  },
};
