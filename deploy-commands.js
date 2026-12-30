const fs = require('node:fs');
const path = require('node:path');
const { REST, Routes } = require('discord.js');

const dir = path.join(__dirname, 'commands');
const body = fs.readdirSync(dir)
  .filter((f) => f.endsWith('.js'))
  .map((f) => require(path.join(dir, f)).data.toJSON());

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
const rest = new REST().setToken(DISCORD_TOKEN);

rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body })
  .then(() => console.log(`${body.length} command terdaftar`))
  .catch(console.error);
