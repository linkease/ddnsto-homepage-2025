import { parse, type ArrayExpression, type AnyNode as Node } from 'acorn';
import { simple } from 'acorn-walk';
import { validChapter } from './urls.mjs';

export interface Entry {
  path: string;
  label: string;
}
export interface Group {
  name: string;
  entries: Entry[];
}

function property(node: Node, name: string) {
  if (node.type !== 'ObjectExpression') return;
  for (const field of node.properties) {
    if (field.type !== 'Property' || field.computed) continue;
    const key = field.key;
    if (
      (key.type === 'Identifier' && key.name === name) ||
      (key.type === 'Literal' && key.value === name)
    )
      return field.value;
  }
}
function literal(node: Node | null | undefined) {
  return node?.type === 'Literal' && typeof node.value === 'string'
    ? node.value
    : undefined;
}

// Read the sidebar's array literal as data. Never run the publisher's config.
export function readCatalog(config: string): Group[] {
  const roots: ArrayExpression[] = [];
  simple(parse(config, { ecmaVersion: 'latest' }), {
    Property(node) {
      if (
        literal(node.key) === '/zh/guide/ddnsto/' &&
        node.value.type === 'ArrayExpression'
      )
        roots.push(node.value);
    },
  });
  const root = roots[0];
  if (!root) throw new Error('文档目录缺失');
  const groups: Group[] = [];
  function visit(node: Node | null, group: Group) {
    if (!node) return;
    const children = property(node, 'children');
    if (children?.type === 'ArrayExpression') {
      const childGroup = {
        name: literal(property(node, 'title')) || group.name,
        entries: [],
      };
      groups.push(childGroup);
      children.elements.forEach((child) => visit(child, childGroup));
      return;
    }
    const slug = literal(
      node.type === 'ArrayExpression' ? node.elements[0] : node,
    );
    if (slug === undefined) return;
    const path =
      slug && !slug.endsWith('/')
        ? slug.replace(/(?:\.md|\.html)?$/, '.html')
        : slug;
    if (validChapter(path))
      group.entries.push({
        path,
        label:
          literal(node.type === 'ArrayExpression' ? node.elements[1] : null) ||
          slug ||
          'DDNSTO',
      });
  }
  for (const rootGroup of root.elements) {
    if (!rootGroup) continue;
    const overview: Group = { name: '文档总览', entries: [] };
    groups.push(overview);
    const children = property(rootGroup, 'children');
    if (children?.type === 'ArrayExpression')
      children.elements.forEach((node) => visit(node, overview));
  }
  if (!groups.some((g) => g.entries.some((e) => e.path === '')))
    throw new Error('文档总览缺失');
  return groups.filter((g) => g.entries.length > 0);
}
