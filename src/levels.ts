import type { Kind, Level } from './game';
/** Thứ tự 10 màn trong mỗi map: mở đầu dễ, giữa đổi món, cuối là trùm. */
const ORDER: Kind[][] = [
  ['time', 'race', 'escape', 'speed', 'deliver', 'survive', 'block', 'smash', 'hot', 'boss'], ['race', 'escape', 'time', 'block', 'smash', 'deliver', 'speed', 'hot', 'survive', 'boss'],
  ['speed', 'race', 'deliver', 'escape', 'block', 'time', 'smash', 'survive', 'hot', 'boss'], ['deliver', 'race', 'survive', 'time', 'escape', 'smash', 'speed', 'block', 'hot', 'boss'], ['race', 'smash', 'time', 'escape', 'speed', 'block', 'deliver', 'survive', 'hot', 'boss'] ];
/** Bản nháp 100 màn theo công thức; giờ giới hạn và mốc sao lấy từ máy chạy thử (tools/make-levels.mjs). */
export function draft(n: number): Level {
  const map = Math.floor((n - 1) / 10), k = (n - 1) % 10, d = (n - 1) / 99, kind = ORDER[map % 5][k], heat = Math.min(5, 1 + Math.floor(d * 3.4 + k / 9 * 1.6)), run = kind === 'race' || kind === 'hot' || kind === 'boss';
  const cops = { time: 2 + Math.round(d * 5), race: 2 + Math.round(d * 6), escape: 2 + Math.round(d * 4), survive: 3 + Math.round(d * 5), smash: 3 + Math.round(d * 3), speed: 2 + Math.round(d * 4), deliver: 2 + Math.round(d * 4), block: 1 + Math.round(d * 4), hot: 2 + Math.round(d * 4), boss: 1 + Math.round(d * 4), free: 0 }[kind];
  return { n, map, kind, seed: 1000 + n * 37, cops, heat, rivals: kind === 'boss' ? 1 : run ? 1 + Math.min(4, Math.round(1 + d * 3)) : 0, skill: kind === 'speed' ? Math.round((115 + d * 55) / 5) * 5 : +(run ? Math.min(.95, .52 + d * .36 + (kind === 'boss' ? .08 : 0)) : 0).toFixed(2), nodes: Math.round({ time: 18, race: 24, hot: 22, boss: 32, deliver: 17, block: 16, escape: 3, survive: 3, smash: 3, speed: 4, free: 3 }[kind] + d * 8), need: { survive: Math.round(40 + d * 50), smash: 2 + Math.round(d * 5), speed: 3 + Math.round(d * 4), block: 3 + Math.round(d * 4), time: 0, race: 0, escape: 0, deliver: 0, hot: 0, boss: 0, free: 0 }[kind], limit: 0, stars: [0, 0], copTop: +(.84 + d * .14).toFixed(2), cool: Math.round(6 + d * 5), bustTime: +((3.4 - d * 1.2) * (kind === 'smash' ? 1.8 : 1)).toFixed(1) };
}
