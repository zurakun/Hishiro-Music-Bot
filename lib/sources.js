const yt = () => import('./ytmusic.mjs');
const joox = () => import('./joox.mjs');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const NAMES = { yt: 'YouTube', joox: 'JOOX' };

const time = (sec) => (sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '-');

const fromYt = (s, requester) => ({
  source: 'yt',
  videoId: s.videoId,
  url: `https://youtu.be/${s.videoId}`,
  title: s.title,
  author: s.artists?.map((a) => a.name).join(', ') || s.subtitle?.split(' • ')[0] || '-',
  duration: s.duration || '-',
  thumbnail: s.thumbnail,
  requester,
});

const fromJoox = (s, requester) => ({
  source: 'joox',
  jooxId: s.id,
  url: s.url,
  title: s.name,
  author: s.artists.map((a) => a.name).join(', ') || '-',
  duration: time(Number(s.duration)),
  requester,
});

async function searchOne(source, query, requester) {
  if (source === 'joox') {
    const { search } = await joox();
    return (await search(query)).map((s) => fromJoox(s, requester));
  }
  const { search } = await yt();
  const results = await search(query, { filter: 'songs' });
  return results.filter((s) => s.videoId).map((s) => fromYt(s, requester));
}

// source kosong = semua sumber, hasilnya diselang-seling
async function searchSongs(query, requester, source) {
  if (source) return (await searchOne(source, query, requester)).slice(0, 10);
  const lists = await Promise.all(['yt', 'joox'].map((name) => searchOne(name, query, requester)
    .catch((err) => {
      console.log(`Cari di ${NAMES[name]} gagal: ${err.message}`);
      return [];
    })));
  return Array.from({ length: 5 }, (_, i) => lists.map((l) => l[i])).flat().filter(Boolean);
}

async function findSong(query, requester, source) {
  const { extractVideoId } = await yt();
  const id = source !== 'joox' && extractVideoId(query);
  if (id) {
    const oembed = `https://www.youtube.com/oembed?format=json&url=https://youtu.be/${id}`;
    const info = await fetch(oembed).then((r) => r.json()).catch(() => ({}));
    return fromYt({ videoId: id, title: info.title || id, subtitle: info.author_name, thumbnail: info.thumbnail_url }, requester);
  }
  return (await searchSongs(query, requester, source))[0] || null;
}

async function works(url) {
  const res = await fetch(url.replace(/&range=[\d-]+$/, ''), {
    headers: { 'User-Agent': UA, Range: 'bytes=0-1' },
  }).catch(() => null);
  await res?.body?.cancel();
  return Boolean(res?.ok);
}

async function urlFrom(source, song) {
  if (source === 'joox') {
    const { getStreamUrl } = await joox();
    const url = await getStreamUrl(song.jooxId);
    return (await works(url)) ? url : null;
  }
  const { getAudioStream } = await yt();
  for (let attempt = 0; attempt < 3; attempt++) {
    const audio = await getAudioStream(song.videoId);
    if (!audio) return null;
    if (await works(audio.url)) return audio.url;
  }
  return null;
}

// coba sumber asli dulu, kalau gagal cari lagu yang sama di sumber lain
async function resolveStream(song) {
  const order = song.source === 'joox' ? ['joox', 'yt'] : ['yt', 'joox'];
  for (const source of order) {
    try {
      const target = source === song.source
        ? song
        : (await searchOne(source, `${song.title} ${song.author}`, song.requester))[0];
      const url = target && await urlFrom(source, target);
      if (url) {
        song.playedFrom = NAMES[source];
        return url;
      }
      console.log(`${NAMES[source]}: stream tidak tersedia`);
    } catch (err) {
      console.log(`${NAMES[source]}: ${err.message}`);
    }
  }
  return null;
}

module.exports = { UA, NAMES, searchSongs, findSong, resolveStream, fromYt };
