import React from "react";

interface MarkdownTextProps {
  content: string;
  className?: string;
}

/**
 * Renders a safe subset of Markdown (headings, bold, italic, inline code, code blocks, lists)
 * using pure React elements — never uses dangerouslySetInnerHTML.
 */
function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={key++} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={key++}
          className="font-mono text-[0.9em] text-blue-200 bg-blue-500/15 border border-blue-400/25 px-1.5 py-0.5 rounded"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push(
        <em key={key++} className="italic text-zinc-200">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export const MarkdownText: React.FC<MarkdownTextProps> = ({ content, className = "" }) => {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code / formula block
    if (line.trim().startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      elements.push(
        <pre
          key={key++}
          className="my-2.5 overflow-x-auto rounded-2xl bg-[#07080B] border border-white/[0.1] p-3.5 font-mono text-xs leading-relaxed text-blue-100"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    // Empty line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Heading
    const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      elements.push(
        <h4 key={key++} className="font-display font-semibold text-white text-sm mt-3 mb-1">
          {renderInline(hMatch[2])}
        </h4>
      );
      i++;
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ""));
        i++;
      }
      elements.push(
        <ul key={key++} className="my-1.5 space-y-1 pl-4 list-disc marker:text-blue-400">
          {items.map((item, idx) => (
            <li key={idx} className="text-sm leading-relaxed text-zinc-200">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
        i++;
      }
      elements.push(
        <ol key={key++} className="my-1.5 space-y-1.5 pl-5 list-decimal marker:text-blue-400 marker:font-mono marker:text-xs">
          {items.map((item, idx) => (
            <li key={idx} className="text-sm leading-relaxed text-zinc-200">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Normal paragraph
    elements.push(
      <p key={key++} className="text-sm leading-relaxed text-slate-200 my-1.5">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className={`space-y-0.5 ${className}`}>{elements}</div>;
};
