const { spawn } = require('node:child_process');
const { PassThrough } = require('node:stream');
const {
  joinVoiceChannel, createAudioPlayer, createAudioResource, entersState,
  AudioPlayerStatus, VoiceConnectionStatus, StreamType,
} = require('@discordjs/voice');
const ffmpegPath = require('ffmpeg-static');
const { panel } = require('./panel');

const queues = new Map();
const yt = () => import('./ytmusic.mjs');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';

const toSong = (s, requester) => ({
  videoId: s.videoId,
  title: s.title,
  author: s.artists?.map((a) => a.name).join(', ') || s.subtitle?.split(' • ')[0] || '-',
  duration: s.duration || '-',
  thumbnail: s.thumbnail,
  requester,
});

async function findSong(query, requester) {
  const { search, extractVideoId } = await yt();
  const id = extractVideoId(query);
  if (id) {
    const url = `https://www.youtube.com/oembed?format=json&url=https://youtu.be/${id}`;
    const info = await fetch(url).then((r) => r.json()).catch(() => ({}));
    return toSong({ videoId: id, title: info.title || id, subtitle: info.author_name, thumbnail: info.thumbnail_url }, requester);
  }
  const [song] = await search(query, { filter: 'songs' });
  return song?.videoId ? toSong(song, requester) : null;
}

async function searchSongs(query, requester) {
  const { search } = await yt();
  const results = await search(query, { filter: 'songs' });
  return results.filter((s) => s.videoId).slice(0, 10).map((s) => toSong(s, requester));
}

async function findRelated(q, last) {
  const { getQueue, search } = await yt();
  const played = new Set([...q.history, last].map((s) => s.videoId));
  let list = [];
  try {
    list = (await getQueue(last.videoId)).queue;
  } catch (err) {
    console.error('Autoplay:', err.message);
  }
  if (!list.some((s) => !played.has(s.videoId))) list = await search(last.author, { filter: 'songs' });
  const song = list.find((s) => s.videoId && !played.has(s.videoId));
  return song ? toSong(song, 'AutoPlay') : null;
}

async function connect(channel, textChannel) {
  let q = queues.get(channel.guild.id);
  if (q) return q;

  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
  });
  const player = createAudioPlayer();
  q = {
    guildId: channel.guild.id, channelId: channel.id, textChannel, connection, player,
    songs: [], history: [], current: null, ffmpeg: null, message: null, resource: null,
    offset: 0, volume: 100, loop: 'off', autoplay: false, loading: false, force: false,
  };
  queues.set(q.guildId, q);
  connection.subscribe(player);

  player.on(AudioPlayerStatus.Idle, () => advance(q));
  player.on('error', (err) => console.error('Player:', err.message));
  connection.on(VoiceConnectionStatus.Disconnected, () => destroy(q.guildId));

  try {
    await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
  } catch (err) {
    destroy(q.guildId);
    throw err;
  }
  return q;
}

async function stream(q, seconds = 0) {
  const song = q.current;
  const { getAudioStream } = await yt();
  let audio = null;
  // link YouTube kadang langsung 403, jadi dites dulu dan diambil ulang
  for (let attempt = 1; attempt <= 4 && !audio; attempt++) {
    const found = await getAudioStream(song.videoId);
    if (!found) break;
    const res = await fetch(found.url.replace(/&range=[\d-]+$/, ''), {
      headers: { 'User-Agent': UA, Range: 'bytes=0-1' },
    }).catch(() => null);
    await res?.body?.cancel();
    if (res?.ok) audio = found;
    else console.log(`Link ditolak (${res?.status ?? 'gagal konek'}), percobaan ${attempt}`);
  }
  if (!audio) throw new Error('stream tidak ditemukan');
  if (queues.get(q.guildId) !== q || q.current !== song) return;

  const ffmpeg = spawn(ffmpegPath, [
    '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_on_network_error', '1',
    '-reconnect_delay_max', '5', '-user_agent', UA,
    '-ss', String(seconds), '-i', audio.url,
    '-vn', '-af', `volume=${q.volume / 100}`, '-c:a', 'libopus', '-ar', '48000', '-ac', '2',
    '-b:a', '96k', '-f', 'ogg', '-loglevel', 'error', 'pipe:1',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  ffmpeg.stderr.on('data', (d) => console.error('ffmpeg:', d.toString()));

  // buffer besar supaya jaringan yang naik turun tidak langsung bikin patah
  const buffer = new PassThrough({ highWaterMark: 4 * 1024 * 1024 });
  ffmpeg.stdout.pipe(buffer);

  const old = q.ffmpeg;
  q.ffmpeg = ffmpeg;
  q.offset = seconds;
  q.resource = createAudioResource(buffer, { inputType: StreamType.OggOpus });
  q.player.play(q.resource);
  old?.kill();
}

async function advance(q) {
  if (q.loading || queues.get(q.guildId) !== q) return;
  q.loading = true;

  const last = q.current;
  let next = null;
  if (last && q.loop === 'song' && !q.force) {
    next = last;
  } else {
    if (last) {
      q.history = [...q.history, last].slice(-30);
      if (q.loop === 'queue') q.songs.push(last);
    }
    next = q.songs.shift() || null;
  }
  q.force = false;

  try {
    if (!next && q.autoplay) {
      const seed = last || q.history.at(-1);
      if (seed) next = await findRelated(q, seed);
    }
    next ||= q.songs.shift() || null;
    if (!next) return destroy(q.guildId);

    q.current = next;
    await stream(q);
    sendPanel(q);
  } catch (err) {
    console.error(err);
    q.textChannel?.send(`Gagal muter **${q.current?.title ?? 'lagu'}**, skip.`).catch(() => {});
    q.current = null;
    setImmediate(() => advance(q));
  } finally {
    q.loading = false;
  }
}

async function sendPanel(q) {
  if (queues.get(q.guildId) !== q) return;
  q.message?.delete().catch(() => {});
  if (q.current.requester === 'AutoPlay') {
    await q.textChannel.send(`🔁 Autoplay: **${q.current.title}** — ${q.current.author}`).catch(() => {});
  }
  q.message = await q.textChannel.send(panel(q)).catch((err) => {
    console.error('Panel:', err.message);
    return null;
  });
}

function skip(q) {
  q.force = true;
  q.player.stop(true);
}

function back(q) {
  const prev = q.history.pop();
  if (!prev) return false;
  q.songs.unshift(...[prev, q.current].filter(Boolean));
  q.current = null;
  q.player.stop(true);
  return true;
}

async function setVolume(q, step) {
  q.volume = Math.min(150, Math.max(10, q.volume + step));
  const position = q.offset + Math.floor((q.resource?.playbackDuration || 0) / 1000);
  if (q.current && !q.loading) await stream(q, position);
}

function destroy(guildId) {
  const q = queues.get(guildId);
  if (!q) return;
  queues.delete(guildId);
  q.message?.delete().catch(() => {});
  q.ffmpeg?.kill();
  q.player.stop(true);
  if (q.connection.state.status !== VoiceConnectionStatus.Destroyed) q.connection.destroy();
}

module.exports = { queues, findSong, searchSongs, connect, advance, skip, back, setVolume, destroy };
