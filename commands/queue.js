const { SlashCommandBuilder } = require('discord.js');
const { queues, destroy } = require('../lib/player');

module.exports = {
  data: new SlashCommandBuilder().setName('queue').setDescription('Lihat antrean'),
  async run(client, interaction) {
    const q = queues.get(interaction.guildId);
    if (!q) return interaction.reply('Gak ada lagu yang diputar.');

    const list = q.songs.slice(0, 10).map((s, i) => `${i + 1}. ${s.title}`).join('\n');
    await interaction.reply(`Sekarang: **${q.current?.title ?? '-'}**\n${list}`.slice(0, 2000));
  },
};
