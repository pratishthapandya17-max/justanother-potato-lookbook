import React from 'react';

function renderInline(text) {
  const tokens = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s|)]+)/g;
  let last = 0;
  let match;
  let k = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) tokens.push(text.slice(last, match.index));
    const tok = match[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      tokens.push(<strong key={k++}>{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      tokens.push(<em key={k++}>{tok.slice(1, -1)}</em>);
    } else if (tok.startsWith('`') && tok.endsWith('`')) {
      tokens.push(<code key={k++} className="md-code">{tok.slice(1, -1)}</code>);
    } else if (tok.startsWith('[')) {
      const m = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (m) {
        tokens.push(
          <a key={k++} href={m[2]} target="_blank" rel="noopener noreferrer" className="md-link">
            {m[1]}
          </a>
        );
      } else {
        tokens.push(tok);
      }
    } else {
      tokens.push(
        <a key={k++} href={tok} target="_blank" rel="noopener noreferrer" className="md-link">
          {tok.replace(/^https?:\/\//, '').slice(0, 42)}{tok.length > 50 ? '…' : ''}
        </a>
      );
    }
    last = match.index + tok.length;
  }
  if (last < text.length) tokens.push(text.slice(last));
  return tokens;
}

export default function MarkdownView({ content }) {
  if (!content) return <p className="muted">No report content.</p>;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    // Markdown Table
    if (line.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|') && lines[i + 1].includes('---')) {
      const headers = line.slice(1, -1).split('|').map((c) => c.trim());
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const raw = lines[i].trim();
        const cols = (raw.endsWith('|') ? raw.slice(1, -1) : raw.slice(1)).split('|').map((c) => c.trim());
        rows.push(cols);
        i++;
      }
      blocks.push(
        <div key={key++} className="audit-table-wrap md-table-wrap">
          <table className="audit-table md-table">
            <thead>
              <tr>{headers.map((h, idx) => <th key={idx}>{renderInline(h)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>{r.map((c, ci) => <td key={ci}>{renderInline(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push(<h4 key={key++} className="md-h3">{renderInline(line.slice(4))}</h4>);
      i++;
      continue;
    }
    if (line.startsWith('## ')) {
      blocks.push(<h3 key={key++} className="md-h2">{renderInline(line.slice(3))}</h3>);
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      blocks.push(<h2 key={key++} className="md-h1">{renderInline(line.slice(2))}</h2>);
      i++;
      continue;
    }
    if (line.startsWith('> ')) {
      blocks.push(<blockquote key={key++} className="md-quote">{renderInline(line.slice(2))}</blockquote>);
      i++;
      continue;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items = [];
      while (i < lines.length && (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <ul key={key++} className="md-list">
          {items.map((it, idx) => <li key={idx}>{renderInline(it)}</li>)}
        </ul>
      );
      continue;
    }

    blocks.push(<p key={key++} className="md-p">{renderInline(line)}</p>);
    i++;
  }

  return <div className="md-body">{blocks}</div>;
}
