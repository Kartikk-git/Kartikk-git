function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex({ r, g, b }) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixHex(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

/**
 * Builds 7 portrait shades from the mode's square ramp.
 * Level 0 is the empty background square (squares[0]).
 * Levels 1..7 represent photo darkness from 1 (brightest highlight) to 7 (darkest hair/eye).
 *
 * Light mode: 1 = lightest tint -> 7 = darkest accent (normal ramp direction).
 * Dark mode:  1 = brightest accent -> 7 = darkest deep shade (flipped relative to the dark ramp).
 */
export function buildPortraitShades(themePalette, mode) {
  const sq = themePalette.squares; // [0]=empty, [1..4]=ramp stops
  if (mode === 'light') {
    // Interpolate 7 shades from subtle light pink/coral (near sq[1]) to deep crimson (slightly deeper than sq[4])
    const stops = [
      mixHex(sq[0], sq[1], 0.65),
      sq[1],
      mixHex(sq[1], sq[2], 0.55),
      sq[2],
      mixHex(sq[2], sq[3], 0.55),
      sq[3],
      sq[4],
    ];
    return [sq[0], ...stops];
  } else {
    // Flipped: brightest skin highlight = brightest accent (sq[4] lifted slightly),
    // darkest hair = deep shadow crimson (slightly above sq[0] so silhouette separates from empty squares)
    const brightHighlight = mixHex(sq[4], themePalette.text, 0.25);
    const deepShadow = mixHex(sq[0], sq[1], 0.55);
    const stops = [
      brightHighlight,
      sq[4],
      mixHex(sq[4], sq[3], 0.5),
      sq[3],
      sq[2],
      sq[1],
      deepShadow,
    ];
    return [sq[0], ...stops];
  }
}

export function buildSampleData(config) {
  // Deterministic sample contribution calendar (53 weeks x 7 days)
  const weeks = [];
  const endDate = new Date(Date.UTC(2026, 11, 15));
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 52 * 7 - endDate.getUTCDay());

  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let totalContributions = 0;
  let cursor = new Date(startDate);
  let longestDates = [];

  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      if (cursor > endDate) break;
      const iso = cursor.toISOString().slice(0, 10);
      // Create a realistic sample longest streak in weeks 30..33
      const inLongest = w >= 30 && w <= 32 && !(w === 30 && d < 2) && !(w === 32 && d > 4);
      const inCurrent = w === 52 && d >= 0 && d <= endDate.getUTCDay();
      let count = 0;
      if (inLongest || inCurrent) {
        count = 2 + Math.floor(rand() * 7);
      } else {
        const r = rand();
        if (r > 0.62) count = 1 + Math.floor(rand() * 2);
        if (r > 0.84) count = 4 + Math.floor(rand() * 5);
        if (r > 0.95) count = 9 + Math.floor(rand() * 5);
      }
      if (inLongest) longestDates.push(iso);

      const level =
        count === 0
          ? 'NONE'
          : count <= 2
            ? 'FIRST_QUARTILE'
            : count <= 5
              ? 'SECOND_QUARTILE'
              : count <= 8
                ? 'THIRD_QUARTILE'
                : 'FOURTH_QUARTILE';

      totalContributions += count;
      contributionDays.push({
        date: iso,
        contributionCount: count,
        contributionLevel: level,
        weekday: d,
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push({ contributionDays });
  }

  // Recompute streaks accurately from generated days
  const allDays = weeks.flatMap((w) => w.contributionDays);
  let longest = { count: 0, start: null, end: null, dates: [] };
  let run = { count: 0, start: null, end: null, dates: [] };
  for (const day of allDays) {
    if (day.contributionCount > 0) {
      if (run.count === 0) run.start = day.date;
      run.end = day.date;
      run.count += 1;
      run.dates.push(day.date);
      if (run.count > longest.count) {
        longest = { count: run.count, start: run.start, end: run.end, dates: [...run.dates] };
      }
    } else {
      run = { count: 0, start: null, end: null, dates: [] };
    }
  }

  let current = { count: 0, start: null, end: null };
  let idx = allDays.length - 1;
  while (idx >= 0 && allDays[idx].contributionCount > 0) {
    if (!current.end) current.end = allDays[idx].date;
    current.start = allDays[idx].date;
    current.count += 1;
    idx -= 1;
  }

  return {
    fetchedAt: null,
    isSample: true,
    user: {
      login: config.github.username,
      name: config.github.displayName,
      followers: 18,
    },
    stats: {
      commits: 412,
      pullRequests: 24,
      issues: 11,
      stars: 19,
      repos: 14,
      followers: 18,
    },
    languages: [
      { name: 'Kotlin', size: 44000, percentage: 44 },
      { name: 'TypeScript', size: 24000, percentage: 24 },
      { name: 'HTML', size: 14000, percentage: 14 },
      { name: 'CSS', size: 10000, percentage: 10 },
      { name: 'Python', size: 8000, percentage: 8 },
    ],
    calendar: {
      totalContributions,
      weeks,
    },
    streaks: {
      current,
      longest,
    },
  };
}
