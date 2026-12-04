const NOTE_FORMATS = {
  bold: { before: "**", after: "**", placeholder: "texto em negrito" },
  italic: { before: "*", after: "*", placeholder: "texto em itálico" },
  code: { before: "`", after: "`", placeholder: "código" },
  heading: { linePrefix: "## " },
  bullet: { linePrefix: "- " },
  ordered: { linePrefix: "1. " },
  task: { linePrefix: "- [ ] " },
  quote: { linePrefix: "> " },
};

export function formatCampaignNote(value, selectionStart, selectionEnd, formatId) {
  const text = String(value ?? "");
  const start = Math.max(0, Math.min(Number(selectionStart) || 0, text.length));
  const end = Math.max(start, Math.min(Number(selectionEnd) || 0, text.length));
  const format = NOTE_FORMATS[formatId];
  if (!format) return { value: text, selectionStart: start, selectionEnd: end };

  if (format.linePrefix) {
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const nextLineBreak = text.indexOf("\n", end);
    const lineEnd = nextLineBreak === -1 ? text.length : nextLineBreak;
    const selectedLines = text.slice(lineStart, lineEnd);
    const formattedLines = selectedLines
      .split("\n")
      .map((line) => `${format.linePrefix}${line}`)
      .join("\n");
    const formatted = `${text.slice(0, lineStart)}${formattedLines}${text.slice(lineEnd)}`;

    return {
      value: formatted,
      selectionStart: lineStart + format.linePrefix.length,
      selectionEnd: lineStart + formattedLines.length,
    };
  }

  const selectedText = text.slice(start, end);
  const content = selectedText || format.placeholder;
  const formatted = `${text.slice(0, start)}${format.before}${content}${format.after}${text.slice(end)}`;
  const contentStart = start + format.before.length;

  return {
    value: formatted,
    selectionStart: contentStart,
    selectionEnd: contentStart + content.length,
  };
}

function isBlockStart(line) {
  return /^```|^#{1,3}\s+|^>\s?|^\s*[-*]\s+|^\s*\d+[.)]\s+|^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line);
}

export function parseCampaignNote(content) {
  const lines = String(content ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (/^\s*```/.test(line)) {
      const codeLines = [];
      index += 1;
      while (index < lines.length && !/^\s*```/.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ type: "code", content: codeLines.join("\n") });
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, content: heading[2] });
      index += 1;
      continue;
    }

    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
      blocks.push({ type: "divider" });
      index += 1;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quoteLines = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ""));
        index += 1;
      }
      blocks.push({ type: "quote", lines: quoteLines });
      continue;
    }

    const orderedItem = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const unorderedItem = line.match(/^\s*[-*]\s+(.*)$/);
    if (orderedItem || unorderedItem) {
      const ordered = Boolean(orderedItem);
      const items = [];
      while (index < lines.length) {
        const currentOrdered = lines[index].match(/^\s*\d+[.)]\s+(.*)$/);
        const currentUnordered = lines[index].match(/^\s*[-*]\s+(.*)$/);
        if (ordered && currentOrdered) {
          items.push({ content: currentOrdered[1], checked: null });
        } else if (!ordered && currentUnordered) {
          const taskItem = lines[index].match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
          items.push({
            content: taskItem ? taskItem[2] : currentUnordered[1],
            checked: taskItem ? taskItem[1].toLowerCase() === "x" : null,
          });
        } else {
          break;
        }
        index += 1;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const paragraphLines = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraphLines.push(lines[index]);
      index += 1;
    }
    if (paragraphLines.length === 0) {
      paragraphLines.push(lines[index]);
      index += 1;
    }
    blocks.push({ type: "paragraph", lines: paragraphLines });
  }

  return blocks;
}