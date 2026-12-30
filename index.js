const fs = require('node:fs');
const path = require('node:path');
const { Client, Collection, GatewayIntentBits } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.commands = new Collection();

const load = (dir) =>
  fs.readdirSync(path.join(__dirname, dir))
    .filter((f) => f.endsWith('.js'))
    .map((f) => require(path.join(__dirname, dir, f)));

for (const cmd of load('commands')) client.commands.set(cmd.data.name, cmd);

for (const event of load('events')) {
  client[event.once ? 'once' : 'on'](event.name, (...args) => event.run(client, ...args));
}

process.on('unhandledRejection', (err) => console.error(err));

client.login(process.env.DISCORD_TOKEN);
