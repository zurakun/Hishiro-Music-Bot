const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('Cek latency bot'),
  async run(client, interaction) {
    const start = Date.now();
    await interaction.reply('Pinging...');
    await interaction.editReply(`Pong! Bot: ${Date.now() - start}ms | API: ${client.ws.ping}ms`);
  },
};
