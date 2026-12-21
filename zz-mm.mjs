import { parseMindmap } from '@mermaid-js/diagram-mindmap/language';
const src = process.argv[2];
const r = parseMindmap(src);
console.log(JSON.stringify(r.diagnostics.map((d) => [d.severity, d.message])));
for (const n of r.ast.children) console.log(n.id, JSON.stringify(src.slice(n.range.start, n.range.end)), n.indent, n.shape, JSON.stringify(n.label), n.nodeId, Object.keys(n).join(','));
for (const n of r.model.nodes) console.log('M', n.ast, n.id, JSON.stringify(n.label), n.shape, n.depth, n.parent, n.markdown, n.icon?.text, n.classes.join(' '));
