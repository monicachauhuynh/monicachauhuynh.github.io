/* checking mercury retrograde */
const TZ = "Asia/Ho_Chi_Minh";
const RETROGRADES = [
  ["2026-02-26T06:48Z", "2026-03-20T19:33Z"],
  ["2026-06-29T17:35Z", "2026-07-23T22:59Z"],
  ["2026-10-24T07:13Z", "2026-11-13T15:55Z"],
  ["2027-02-09T17:37Z", "2027-03-03T12:33Z"],
  ["2027-06-10T18:15Z", "2027-07-04T19:41Z"],
  ["2027-10-07T14:37Z", "2027-10-28T14:11Z"],
].map(([start, end]) => [Date.parse(start), Date.parse(end)]);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const prettyDate = (ms) =>
  new Date(ms)
    .toLocaleDateString("en-US", { timeZone: TZ, month: "long", day: "numeric", year: "numeric" })
    .toLowerCase()

function countdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${days}d · ${hours}h · ${minutes}m  · ${seconds}s`;
}

function mercury(now = Date.now()) {
  const current = RETROGRADES.find(([start, end]) => now >= start && now < end);
  const next = RETROGRADES.find(([start]) => start > now);
  return {
    retro: Boolean(current),
    current,
    next,
    msLeft: current ? current[1] - now : null,
    msUntilNext: next ? next[0] - now : null,
  };
}

function showMercury() {
  const m = mercury();
  const out = document.getElementById("mercury-status");
  if (m.retro) {
    out.textContent = `until ${prettyDate(m.current[1])} (${countdown(m.msLeft)} left)`;
  } else if (m.next) {
    out.textContent = `in ${countdown(m.msUntilNext)}`;
  } else {
    out.textContent = "no data of the next retrograde";
  }
}

/* timezone */
function showSaigon() {
  const now = new Date();

  const date = now.toLocaleDateString("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
  }).toLowerCase();

  const time = now.toLocaleTimeString("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).toLowerCase();

  document.getElementById("saigon").textContent =
    `sài gòn · ${date} · ${time}`;
}

/* journal listing */
const container = document.getElementById("journal");
const entries = [...journal].sort((a, b) => b.date.localeCompare(a.date));
const journalStatus = document.getElementById("journal-status");
journalStatus.textContent = entries.length
  ? `${entries[0].title} · ${getAge(entries[0].date)}`
  : "nothing written yet";

entries.forEach((entry) => {
  const details = document.createElement("details");
  const summary = document.createElement("summary");

  const time = document.createElement("time");
  time.dateTime = entry.date;
  time.className = "muted";
  time.textContent = entry.date.replaceAll("-", " · ");

  const title = document.createElement("p");
  title.textContent = entry.title;

  summary.append(time, title);
  details.append(summary);

  entry.body.split("\n\n").forEach((text) => {
    const p = document.createElement("p");
    p.textContent = text;
    details.append(p);
  });

  container.append(details);
});

/* reference text */
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
const nodes = [];
while (walker.nextNode()) nodes.push(walker.currentNode);

/* spotify activity */
const SPOTIFY_WORKER =
  "https://spotify.monicachauhuynh.workers.dev";

const SPOTIFY_REFRESH_INTERVAL = 60 * 1000;
const SPOTIFY_MAX_AGE = 48 * 60 * 60 * 1000;
const SPOTIFY_CACHE_KEY = "spotify_last_activity";

/* calculate time since last played */
function timeAgo(timestamp) {
  const elapsed = Math.max(
    0,
    Date.now() - new Date(timestamp).getTime()
  );
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return "1m ago";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

/* save last known song */
function saveSpotifyCache(data) {
  try {
    localStorage.setItem(
      SPOTIFY_CACHE_KEY,
      JSON.stringify(data)
    );
  } catch (error) {
    console.error("Spotify cache error:", error);
  }
}

/* retrieve cached song */
function getSpotifyCache() {
  try {
    const cached = localStorage.getItem(SPOTIFY_CACHE_KEY);
    if (!cached) return null;
    const data = JSON.parse(cached);
    const elapsed = Date.now() - new Date(data.playedAt).getTime();
    if (
      !Number.isFinite(elapsed) ||
      elapsed < 0 ||
      elapsed > SPOTIFY_MAX_AGE
    ) {
      localStorage.removeItem(SPOTIFY_CACHE_KEY);
      return null;
    }
    return data;
  } catch (error) {
    return null;
  }
}

/* display cached song */
function showSpotifyCache() {
  const label = document.getElementById("spotify-label");
  const out = document.getElementById("spotify-status");
  if (!label || !out) return;
  const cached = getSpotifyCache();
  if (!cached) {
    label.textContent = "spotify";
    out.textContent = "unavailable right now";
    return;
  }

  const songTitle = cached.title;
  const link = document.createElement("a");
  link.href = cached.url || "#";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = `♫ ${songTitle} · ${cached.artist}`;

  const age = document.createElement("span");
  age.className = "spotify-age";
  age.textContent = ` · ${timeAgo(cached.playedAt)}`;

  label.textContent = "listening";

  out.replaceChildren(link, age);
  out.dataset.playedAt = cached.playedAt;
}

/* update elapsed time without fetching Spotify again */
function updateSpotifyAge() {
  const out = document.getElementById("spotify-status");
  if (!out) return;
  const cached = getSpotifyCache();

  if (!cached) {
    delete out.dataset.playedAt;
    return;
  }

  const age = out.querySelector(".spotify-age");

  if (age) {
    age.textContent = ` · ${timeAgo(cached.playedAt)}`;
  }
}

/* get spotify activity */
async function showSpotify() {
  const label = document.getElementById("spotify-label");
  const out = document.getElementById("spotify-status");

  if (!label || !out) return;
  try {
    const response = await fetch(`${SPOTIFY_WORKER}/now`);

    if (!response.ok) {
      throw new Error("Spotify request failed");
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error);
    }

    /* no song found */
    if (!data.title || !data.artist) {
      showSpotifyCache();
      return;
    }

    /* determine playback timestamp */
    const playedAt =
      data.played_at ||
      data.last_played_at ||
      (data.is_playing ? new Date().toISOString() : null);

    /* create song data */
    const songTitle = data.title.split(/[(-]/)[0].trim();
    const cached = {
      title: songTitle,
      artist: data.artist,
      url: data.url || "#",
      playedAt: playedAt
    };

    /* case 1: currently playing */
    if (data.is_playing) {
      label.textContent = "now playing";

      const link = document.createElement("a");
      link.href = cached.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = `♫ ${cached.title} · ${cached.artist}`;

      out.replaceChildren(link);
      delete out.dataset.playedAt;

      /* remember the last known song */
      saveSpotifyCache(cached);
      return;
    }

    /* case 2: not playing */
    if (!playedAt) {
      showSpotifyCache();
      return;
    }
    const elapsed = Date.now() - new Date(playedAt).getTime();
    if (
      !Number.isFinite(elapsed) ||
      elapsed < 0 ||
      elapsed > SPOTIFY_MAX_AGE
    ) {
      showSpotifyCache();
      return;
    }
    saveSpotifyCache(cached);
    showSpotifyCache();

  } catch (error) {
    console.error("Spotify error:", error);
    showSpotifyCache();
  }
}

/* fetch and auto-update my are.na bookmarks */
const channelSlug = "genuine-curiosity-will-always-beat-performative-intellectualism";
const bookmarksContainer = document.getElementById("arena-bookmarks");
const bookmarkingStatus = document.getElementById("bookmarking-status");

/* calculate bookmark age */
function getAge(date) {
  const seconds = Math.floor(
    (Date.now() - new Date(date).getTime()) / 1000
  );

  if (!Number.isFinite(seconds) || seconds < 0) return "just now";

  const units = [
    ["y", 31536000],
    ["mo", 2592000],
    ["w", 604800],
    ["d", 86400],
    ["h", 3600],
    ["m", 60]
  ];

  for (const [label, value] of units) {
    const amount = Math.floor(seconds / value);

    if (amount >= 1) {
      return `${amount}${label} ago`;
    }
  }

  return "just now";
}


async function showBookmarks() {
  try {
    const response = await fetch(
      `https://api.are.na/v3/channels/${channelSlug}/contents?per=100&sort=created_at_desc`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error(`Are.na API error: ${response.status}`);
    }

    const result = await response.json();

    const bookmarks = result.data.filter(
      block => block.base_type === "Block"
    );

    const newSignature = bookmarks
      .map(block => `${block.id}:${block.title}`)
      .join("|");

    if (newSignature !== bookmarksContainer.dataset.signature) {
      bookmarksContainer.dataset.signature = newSignature;
      bookmarksContainer.replaceChildren();
      bookmarks.forEach(block => {
        const item = document.createElement("div");
        item.className = "bookmark-item";
        const parts = (block.title || "untitled").split(" · ");
        const titleText = parts.shift();
        const authorName = parts.join(" · ");
        const link = document.createElement("a");
        link.className = "bookmark-link";
        const url = block.source && block.source.url;
        if (url) {
          link.href = url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        }
        const author = document.createElement("span");
        author.className = "bookmark-author";
        author.textContent = `⤷ ${authorName}`;
        const title = document.createElement("span");
        title.className = "bookmark-title";
        title.textContent = titleText;
        link.append(author, title);
        item.appendChild(link);
        bookmarksContainer.appendChild(item);

      });
    }

    if (bookmarks.length > 0) {
      const latest = bookmarks[0];

      const title = latest.title || "untitled";
      const date =
        latest.connection?.connected_at ||
        latest.created_at;

      bookmarkingStatus.textContent =
        `${title} · ${getAge(date)}`;
    }

  } catch (error) {
    console.error("Are.na error:", error);
    bookmarkingStatus.textContent = "unable to update bookmarks";
  }
}

/* wikipedia log */
const wikiContainer = document.getElementById("wikipedia-log");
const wikiStatus = document.getElementById("wikipedia-status");

function wikiTitle(entry) {
  if (entry.title) return entry.title;
  try {
    const slug = new URL(entry.url).pathname.split("/").pop();
    return decodeURIComponent(slug).replaceAll("_", " ");
  } catch (error) {
    return entry.url;
  }
}

function showWikipedia() {
  const items = [...wikipedia].sort((a, b) => b.date.localeCompare(a.date));

  if (items.length === 0) {
    wikiStatus.textContent = "nothing logged yet";
    return;
  }

  items.forEach((entry) => {
    const item = document.createElement("div");
    item.className = "bookmark-item";

    const link = document.createElement("a");
    link.className = "bookmark-link";
    link.href = entry.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const date = document.createElement("span");
    date.className = "bookmark-author";
    date.textContent = `⤷ wikipedia`;

    const title = document.createElement("span");
    title.className = "bookmark-title";
    title.textContent = wikiTitle(entry);

    link.append(date, title);
    item.append(link);
    wikiContainer.append(item);
  });

  wikiStatus.textContent = `${wikiTitle(items[0])} · ${getAge(items[0].date)}`;
}

/* drinking log */
const drinkContainer = document.getElementById("drinking-log");
const drinkStatus = document.getElementById("drinking-status");

function showDrinking() {
  const items = [...drinks].sort((a, b) => b.date.localeCompare(a.date));

  if (items.length === 0) {
    drinkStatus.textContent = "nothing sipped yet";
    return;
  }

  items.forEach((entry) => {
    const item = document.createElement("div");
    item.className = "bookmark-item";

    const link = document.createElement("a");
    link.className = "bookmark-link";
    link.href = entry.maps;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const name = document.createElement("span");
    name.className = "bookmark-author";
    name.textContent = `⤷ ${entry.name}`;

    const cafe = document.createElement("span");
    cafe.className = "bookmark-title";
    cafe.textContent = entry.cafe;

    link.append(name, cafe);
    item.append(link);
    drinkContainer.append(item);
  });

  const latest = items[0];
  drinkStatus.textContent = `${latest.name} · ${latest.cafe} · ${getAge(latest.date)}`;
}

/* on page load */
showMercury();
setInterval(showMercury, 1000);
showSaigon();
setInterval(showSaigon, 1000);
showSpotify();
setInterval(showSpotify, SPOTIFY_REFRESH_INTERVAL);
setInterval(updateSpotifyAge, SPOTIFY_REFRESH_INTERVAL);
showBookmarks();
setInterval(showBookmarks, 60 * 1000);
showWikipedia();
showDrinking();
nodes.forEach((node) => {
  node.textContent = node.textContent.replace(
    /\{\{\s*(\w+)\s*\}\}/g,
    (match, key) => content[key] ?? match
  );
});