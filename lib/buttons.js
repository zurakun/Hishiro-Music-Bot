const { MessageFlags } = require('discord.js');
const { queues, skip, back, setVolume, destroy } = require('./player');
const { panel, list, skipped } = require('./panel');

module.exports = async (interaction) => {
  const q = queues.get(interaction.guildId);
  const say = (content) => interaction.reply({ content, flags: MessageFlags.Ephemeral });
  if (!q?.current) return say('Gak ada lagu yang diputar.');

  const action = interaction.customId.split(':')[1];
  if (action === 'playlist') return say(list(q));
  if (interaction.member.voice.channelId !== q.channelId) return say('Masuk voice channel yang sama dulu.');

  await interaction.deferUpdate();
  if (action === 'skip') {
    const song = q.current;
    skip(q);
    return interaction.channel.send({ embeds: [skipped(song, interaction.user)] });
  }
  if (action === 'stop') return destroy(q.guildId);
  if (action === 'back') {
    if (!back(q)) await interaction.followUp({ content: 'Belum ada lagu sebelumnya.', flags: MessageFlags.Ephemeral });
    return;
  }
  if (action === 'down') await setVolume(q, -10);
  if (action === 'up') await setVolume(q, 10);
  if (action === 'pause') q.player.state.status === 'paused' ? q.player.unpause() : q.player.pause();
  if (action === 'shuffle') {
    for (let i = q.songs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q.songs[i], q.songs[j]] = [q.songs[j], q.songs[i]];
    }
  }
  if (action === 'loop') q.loop = { off: 'song', song: 'queue', queue: 'off' }[q.loop];
  if (action === 'autoplay') q.autoplay = !q.autoplay;
  if (queues.get(q.guildId) === q) await interaction.editReply({ ...panel(q), attachments: [] }).catch(() => {});
};
