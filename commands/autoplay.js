const { SlashCommandBuilder } = require('discord.js');
const { queues } = require('../lib/player');
const { panel } = require('../lib/panel');

module.exports = {
  data: new SlashCommandBuilder().setName('autoplay').setDescription('Nyalakan/matikan AutoPlay'),
  async run(client, interaction) {
    const q = queues.get(interaction.guildId);
    if (!q?.current) return interaction.reply('Gak ada lagu yang diputar.');
    if (interaction.member.voice.channelId !== q.channelId) return interaction.reply('Masuk voice channel yang sama dulu.');
    q.autoplay = !q.autoplay;
    await interaction.reply(`♾️ AutoPlay **${q.autoplay ? 'ON' : 'OFF'}**`);
    await q.message?.edit({ ...panel(q), attachments: [] }).catch(() => {});
  },
};
