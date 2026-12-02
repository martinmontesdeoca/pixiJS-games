import { PAYLINES } from '../../../shared/paylines';
import type { Localizer } from '../../localization/Localizer';
import { textNode } from './dom';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const COLUMNS = 5;
const ROWS = 3;
const CELL_WIDTH = 26;
const CELL_HEIGHT = 24;
const COLUMN_STEP = 31;
const ROW_STEP = 28;
const LEFT = 5;
const TOP = 6;

function svgNode<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Readonly<Record<string, string>>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NAMESPACE, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

/** A static view of the shared payline contract; it never evaluates a round. */
export function createPaylineGuide(i18n: Localizer): HTMLDetailsElement {
  const guide = textNode('details', '');
  guide.className = 'payline-guide';
  guide.append(textNode('summary', i18n.t('info.lines', { count: PAYLINES.length })));
  guide.append(textNode('p', i18n.t('info.linesHint')));
  const list = textNode('ol', '');
  list.className = 'payline-grid';
  for (const [index, line] of PAYLINES.entries()) {
    const item = textNode('li', '');
    const figure = textNode('figure', '');
    figure.append(textNode('figcaption', i18n.t('info.lineNumber', { number: index + 1 })));
    const diagram = svgNode('svg', { viewBox: '0 0 160 96', role: 'img',
      'aria-label': i18n.t('info.linePath', { rows: line.map((row) => row + 1).join(' → ') }) });
    for (let column = 0; column < COLUMNS; column++) {
      for (let row = 0; row < ROWS; row++) {
        diagram.append(svgNode('rect', { x: String(LEFT + column * COLUMN_STEP), y: String(TOP + row * ROW_STEP),
          width: String(CELL_WIDTH), height: String(CELL_HEIGHT), rx: '4',
          class: line[column] === row ? 'payline-cell payline-cell--active' : 'payline-cell' }));
      }
    }
    // The path joins cell centers, preserving the stable server line order.
    const centers = line.map((row, column) => ({
      x: LEFT + column * COLUMN_STEP + CELL_WIDTH / 2,
      y: TOP + row * ROW_STEP + CELL_HEIGHT / 2,
    }));
    diagram.append(svgNode('polyline', { points: centers.map(({ x, y }) => `${x},${y}`).join(' '), class: 'payline-path' }));
    for (const { x, y } of centers) diagram.append(svgNode('circle', { cx: String(x), cy: String(y), r: '3', class: 'payline-point' }));
    figure.append(diagram);
    item.append(figure);
    list.append(item);
  }
  guide.append(list);
  return guide;
}
