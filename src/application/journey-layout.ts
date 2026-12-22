import type { JourneyDetails, JourneyTask, Point } from '../domain/graph.ts';
import { centerOf } from './geometry.ts';
import type { Box, GraphLayout, GraphSizes, Size } from './layout-engine.ts';

type Band = { readonly box: Box; readonly title: string; readonly color: string };
export type JourneyCard = Band & {
  readonly id: string;
  readonly nameAt: Point;
  readonly people: readonly { name: string; at: Point; color: string; dot: number }[];
  readonly face: Point;
  readonly score: string;
  readonly mouth: string;
};
export type JourneyLayout = {
  readonly size: Size;
  readonly title: string;
  readonly titleAt: Point;
  readonly sections: readonly Band[];
  readonly cards: readonly JourneyCard[];
  readonly axis: string;
};

const colors = ['#6959ad', '#127c79', '#ad5b30', '#336eaa', '#a04875', '#577632'];
const color = (i: number) => colors[i % colors.length] ?? '#6959ad';
const gap = 16;
const step = 26;

/** 満足度の顔。3 点を境に口の曲がる向きを変える。 */
function mouth({ x, y }: Point, score: number) {
  const bend = score > 3 ? 7 : score < 3 ? -7 : 0;
  return `M${x - 6} ${y + 5} q6 ${bend} 12 0`;
}

// @trace SPEC-JOURNEY-001 SPEC-JOURNEY-002
/** 場面は同じ名前でも別々の帯にする。最初の場面より前にも作業を書ける。 */
export function layoutJourney(details: JourneyDetails, sizes: GraphSizes): GraphLayout {
  const measure = (s: string) => sizes.journeyText?.get(s) ?? { width: s.length * 14, height: 20 };
  const groups: { title: string | null; tasks: JourneyTask[] }[] = [];
  for (const row of details.rows) {
    if (row.id === null) groups.push({ title: row.title, tasks: [] });
    else {
      if (!groups.length) groups.push({ title: null, tasks: [] });
      groups.at(-1)?.tasks.push(row);
    }
  }
  const { title, tasks } = details;
  const titleHeight = title ? measure(title).height + 20 : 0;
  const bandHeight = groups.reduce(
    (h, g) => (g.title === null ? h : Math.max(h, measure(g.title).height + 16)),
    0,
  );
  const nameHeight = tasks.reduce((h, t) => Math.max(h, measure(t.title).height + 20), 40);
  const peopleHeight = tasks.reduce(
    (h, t) =>
      Math.max(
        h,
        t.actors.reduce((n, a) => n + measure(a).height, 0),
      ),
    0,
  );
  const height = nameHeight + (peopleHeight ? peopleHeight + 10 : 0);
  const top = titleHeight + (bandHeight ? bandHeight + 10 : 0);
  const baseline = top + height + 52 + 5 * step;
  const nodes = new Map<string, Box>();
  const sections: Band[] = [];
  const cards: JourneyCard[] = [];
  const people = new Map<string, string>();
  let x = 0;
  for (const [i, group] of groups.entries()) {
    const widths = group.tasks.map((t) =>
      t.actors.reduce(
        (w, a) => Math.max(w, measure(a).width + 48),
        Math.max(132, measure(t.title).width + 28),
      ),
    );
    const natural = widths.reduce((n, w) => n + w + gap, 0) - gap;
    const width = Math.max(132, natural, measure(group.title ?? '').width + 32);
    const extra = (width - natural) / Math.max(1, widths.length);
    const end = x + width;
    if (group.title !== null)
      sections.push({
        box: { x, y: titleHeight, width, height: bandHeight },
        title: group.title,
        color: color(i),
      });
    for (const [j, task] of group.tasks.entries()) {
      const box = { x, y: top, width: (widths[j] ?? 0) + extra, height };
      nodes.set(task.id, box);
      const cx = centerOf(box).x;
      const valid = task.score >= 0 && task.score <= 5;
      const score = valid ? task.score : 3;
      const face = { x: cx - 12, y: baseline - score * step };
      let y = top + nameHeight;
      const actors = task.actors.map((name) => {
        const size = measure(name);
        if (!people.has(name)) people.set(name, color(people.size));
        const at = { x: cx + 8, y: y + size.height / 2 };
        y += size.height;
        return { name, at, color: people.get(name) ?? color(0), dot: at.x - size.width / 2 - 10 };
      });
      cards.push({
        id: task.id,
        title: task.title,
        box,
        color: color(i),
        nameAt: { x: cx, y: top + nameHeight / 2 },
        people: actors,
        face,
        score: valid ? String(score) : '?',
        mouth: mouth(face, score),
      });
      x += box.width + gap;
    }
    x = end + gap;
  }
  const width = Math.max(x - gap, measure(title).width + 24, 1);
  const axisY = baseline + 36;
  const axis = tasks.length ? `M0 ${axisY} H${width} m-8 -5 l8 5 -8 5` : '';
  const size = { width, height: tasks.length ? axisY + 6 : Math.max(1, top) };
  return {
    nodes,
    edges: new Map(),
    frames: new Map(),
    journey: { size, title, titleAt: { x: width / 2, y: titleHeight / 2 }, sections, cards, axis },
  };
}

/** 表示と画像で同じ絵を描くための図形と文字。 */
export type JourneyDrawing<T> = {
  rect: (box: Box, fill: string, stroke: string) => T;
  circle: (x: number, y: number, r: number, fill: string) => T;
  path: (d: string, stroke: string, dash: boolean) => T;
  text: (s: string, at: Point, size: number, fill: string) => T;
};
const ink = '#24243c';
export function drawJourney<T>(chart: JourneyLayout, draw: JourneyDrawing<T>) {
  const pieces = [draw.text(chart.title, chart.titleAt, 18, ink)];
  for (const section of chart.sections) {
    pieces.push(
      draw.rect(section.box, section.color, section.color),
      draw.text(section.title, centerOf(section.box), 14, '#fff'),
    );
  }
  if (chart.axis) pieces.push(draw.path(chart.axis, ink, false));
  for (const { box, face, score, mouth, color } of chart.cards) {
    const x = centerOf(box).x;
    pieces.push(
      draw.path(`M${x} ${box.y + box.height} V${face.y - 14}`, '#99a0b5', true),
      draw.circle(face.x, face.y, 16, '#ffda70'),
      draw.circle(face.x - 5, face.y - 4, 1.8, ink),
      draw.circle(face.x + 5, face.y - 4, 1.8, ink),
      draw.path(mouth, ink, false),
      draw.text(score, { x: face.x + 32, y: face.y }, 15, color),
    );
  }
  return pieces;
}
export function drawCard<T>(card: JourneyCard, draw: JourneyDrawing<T>) {
  const pieces = [
    draw.rect(card.box, '#fafaff', card.color),
    draw.text(card.title, card.nameAt, 14, ink),
  ];
  for (const actor of card.people) {
    pieces.push(
      draw.circle(actor.dot, actor.at.y, 4, actor.color),
      draw.text(actor.name, actor.at, 13, ink),
    );
  }
  return pieces;
}
