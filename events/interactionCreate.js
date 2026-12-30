const { Events, MessageFlags } = require('discord.js');

module.exports = {
  name: Events.InteractionCreate,
  async run(client, interaction) {
    if (interaction.isButton() && interaction.customId.startsWith('music:')) {
      return require('../lib/buttons')(interaction).catch(console.error);
    }
    if (interaction.isMessageComponent() && interaction.customId.startsWith('search:')) {
      return require('../lib/search').choose(interaction).catch(console.error);
    }
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    try {
      await command.run(client, interaction);
    } catch (err) {
      console.error(err);
      const reply = { content: 'Command-nya error, cek console.', flags: MessageFlags.Ephemeral };
      const send = interaction.replied || interaction.deferred
        ? interaction.followUp(reply)
        : interaction.reply(reply);
      await send.catch(() => {});
    }
  },
};
