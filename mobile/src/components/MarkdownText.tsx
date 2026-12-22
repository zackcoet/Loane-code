/**
 * Renders our legal documents (Terms, Privacy Policy) as a readable
 * screen rather than a wall of markdown.
 *
 * Handles exactly what those documents use and nothing more: # and ##
 * headings, paragraphs, - bullets, numbered lines, **bold**, [links],
 * and pipe tables. A table becomes one small card per row, because a
 * three-column table does not fit across a phone and a monospaced grid
 * of pipes is unreadable.
 *
 * The TEXT is never changed here, only how it looks. The documents are
 * legal records stored by version; what she agreed to has to be what
 * she reads.
 */
import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { color, spacing } from '@loane/shared';
import { Text } from './Text';

interface Props {
  markdown: string;
}

type Block =
  | { kind: 'title'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullet'; text: string }
  | { kind: 'table'; header: string[]; rows: string[][] };

function cells(line: string): string[] {
  return line
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function parse(markdown: string): Block[] {
  const lines = markdown.split('\n').map((l) => l.trimEnd());
  const blocks: Block[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (!line.trim()) continue;
    if (line.startsWith('# ')) {
      blocks.push({ kind: 'title', text: line.slice(2).trim() });
    } else if (line.startsWith('## ')) {
      blocks.push({ kind: 'heading', text: line.slice(3).trim() });
    } else if (line.startsWith('|')) {
      const table: string[] = [];
      while (i < lines.length && lines[i]!.startsWith('|')) {
        table.push(lines[i]!);
        i += 1;
      }
      i -= 1;
      const [head, ...rest] = table;
      const rows = rest.filter((r) => !/^\|?\s*:?-{2,}/.test(r)).map(cells);
      blocks.push({ kind: 'table', header: cells(head ?? ''), rows });
    } else if (line.startsWith('- ')) {
      blocks.push({ kind: 'bullet', text: line.slice(2) });
    } else {
      blocks.push({ kind: 'paragraph', text: line });
    }
  }
  return blocks;
}

/** **bold** as real bold; [label](url) as its label. */
function inline(text: string): ReactNode {
  const plain = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  return plain.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <Text key={index} variant="bodySmall" style={styles.bold}>
        {part.slice(2, -2)}
      </Text>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

export function MarkdownText({ markdown }: Props) {
  const blocks = parse(markdown);
  return (
    <View>
      {blocks.map((block, index) => {
        switch (block.kind) {
          case 'title':
            return (
              <Text key={index} variant="display" style={styles.title}>
                {block.text}
              </Text>
            );
          case 'heading':
            return (
              <View key={index} style={styles.headingWrap}>
                <Text variant="h3">{block.text}</Text>
              </View>
            );
          case 'bullet':
            return (
              <View key={index} style={styles.bullet}>
                <View style={styles.dot} />
                <Text variant="bodySmall" style={styles.bulletText}>
                  {inline(block.text)}
                </Text>
              </View>
            );
          case 'table':
            return (
              <View key={index} style={styles.table}>
                {block.rows.map((row, r) => (
                  <View key={r} style={[styles.row, r > 0 && styles.rowDivider]}>
                    <Text variant="bodySmall" style={styles.bold}>
                      {inline(row[0] ?? '')}
                    </Text>
                    {row.slice(1).map((cell, c) =>
                      block.header.length > 2 ? (
                        <View key={c} style={styles.cell}>
                          <Text variant="caption" tone="muted">
                            {block.header[c + 1]}
                          </Text>
                          <Text variant="bodySmall" tone="secondary">
                            {inline(cell)}
                          </Text>
                        </View>
                      ) : (
                        <Text key={c} variant="bodySmall" tone="secondary" style={styles.cellOnly}>
                          {inline(cell)}
                        </Text>
                      ),
                    )}
                  </View>
                ))}
              </View>
            );
          default:
            return (
              <Text key={index} variant="bodySmall" style={styles.paragraph}>
                {inline(block.text)}
              </Text>
            );
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.md },
  headingWrap: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border.default,
  },
  paragraph: { color: color.text.primary, marginBottom: spacing.sm },
  bold: { color: color.text.primary, fontWeight: '600' },
  bullet: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingRight: spacing.sm,
  },
  dot: {
    width: 5,
    height: 5,
    marginTop: 8,
    backgroundColor: color.text.primary,
  },
  bulletText: { flex: 1, color: color.text.primary },
  table: {
    marginVertical: spacing.sm,
    backgroundColor: color.surface.section,
    paddingHorizontal: spacing.md,
  },
  row: { paddingVertical: spacing.md },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border.default },
  cell: { marginTop: spacing.xs },
  cellOnly: { marginTop: 2 },
});
