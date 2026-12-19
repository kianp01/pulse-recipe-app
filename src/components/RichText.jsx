// Renders the small amount of formatting the model sometimes uses (**bold**, "- " lists)
// without ever touching innerHTML.

function inline(text, keyPrefix) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>
    ) : (
      part.replace(/\*\*/g, '')
    ),
  );
}

export default function RichText({ text }) {
  const blocks = [];
  let list = null;
  String(text)
    .split('\n')
    .forEach((line, i) => {
      const trimmed = line.trim();
      const bullet = trimmed.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/);
      if (bullet) {
        list ??= [];
        list.push(<li key={i}>{inline(bullet[1], i)}</li>);
        return;
      }
      if (list) {
        blocks.push(<ul key={`ul-${i}`}>{list}</ul>);
        list = null;
      }
      if (trimmed) blocks.push(<p key={i}>{inline(trimmed.replace(/^#+\s*/, ''), i)}</p>);
    });
  if (list) blocks.push(<ul key="ul-end">{list}</ul>);
  return <>{blocks}</>;
}
