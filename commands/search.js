const { SlashCommandBuilder } = require('discord.js');
const { start } = require('../lib/search');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('search')
    .setDescription('Cari lagu lalu pilih dari daftar')
    .addStringOption((o) => o.setName('judul').setDescription('Judul atau nama penyanyi').setRequired(true)),
  run: (client, interaction) => start(interaction),
};
