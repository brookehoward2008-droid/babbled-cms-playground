import { useRef } from "react";
import { Icons } from "./icons.jsx";

function wrapSelection(textarea, before, after = before) {
  if (!textarea) return null;
  const start = textarea.selectionStart ?? 0;
  const end = textarea.selectionEnd ?? 0;
  const value = textarea.value;
  const selected = value.slice(start, end) || "text";
  const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
  return { next, cursor: start + before.length + selected.length + after.length };
}

export default function BlockEditor({ blocks, media, onChange, disabled }) {
  const areaRefs = useRef({});

  function update(index, patch) {
    onChange(blocks.map((block, i) => (i === index ? { ...block, ...patch } : block)));
  }

  function move(index, direction) {
    const next = [...blocks];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  function remove(index) {
    onChange(blocks.filter((_, i) => i !== index));
  }

  function add(type) {
    const blank =
      type === "heading"
        ? { type: "heading", level: 2, text: "Section heading" }
        : type === "h3"
          ? { type: "heading", level: 3, text: "Subheading" }
          : type === "image"
            ? { type: "image", mediaId: media[0]?.id || null, caption: "" }
            : type === "quote"
              ? { type: "quote", text: "Quote a line from this article." }
              : type === "list"
                ? { type: "list", items: ["First point", "Second point"] }
                : { type: "paragraph", text: "" };
    onChange([...blocks, blank]);
  }

  function format(index, before, after) {
    const block = blocks[index];
    if (!block || (block.type !== "paragraph" && block.type !== "quote")) return;
    const result = wrapSelection(areaRefs.current[index], before, after);
    if (!result) return;
    update(index, { text: result.next });
  }

  function addLink(index) {
    const href = window.prompt("Link address", "https://");
    if (!href) return;
    format(index, "[", `](${href})`);
  }

  const activeIndex = blocks.findIndex((block) => block.type === "paragraph" || block.type === "quote");

  return (
    <div className="block-editor">
      <div className="format-bar" role="toolbar" aria-label="Formatting">
        <button type="button" disabled={disabled} onClick={() => add("heading")}>H2</button>
        <button type="button" disabled={disabled} onClick={() => add("h3")}>H3</button>
        <button type="button" disabled={disabled || activeIndex < 0} onClick={() => format(activeIndex, "**")}>Bold</button>
        <button type="button" disabled={disabled || activeIndex < 0} onClick={() => format(activeIndex, "*")}>Italic</button>
        <button type="button" disabled={disabled} onClick={() => add("quote")}><Icons.quote /> Pull quote</button>
        <button type="button" disabled={disabled} onClick={() => add("list")}><Icons.list /> List</button>
        <button type="button" disabled={disabled} onClick={() => add("image")}><Icons.image /> Image</button>
        <button type="button" disabled={disabled || activeIndex < 0} onClick={() => addLink(activeIndex)}><Icons.link /> Link</button>
        <button type="button" disabled={disabled} onClick={() => add("paragraph")}>Paragraph</button>
      </div>

      {blocks.map((block, index) => (
        <article className="block" key={index}>
          <header className="block-tools">
            <span className="badge badge-content">{block.type === "heading" ? `H${block.level || 2}` : block.type}</span>
            <div className="toolbar">
              <button type="button" className="icon-btn" disabled={disabled} aria-label="Move up" onClick={() => move(index, -1)}><Icons.up /></button>
              <button type="button" className="icon-btn" disabled={disabled} aria-label="Move down" onClick={() => move(index, 1)}><Icons.down /></button>
              <button type="button" className="btn danger" disabled={disabled} onClick={() => remove(index)}>Remove</button>
            </div>
          </header>

          {block.type === "heading" && (
            <div className="stack">
              <label>
                Heading level
                <select disabled={disabled} value={block.level || 2} onChange={(event) => update(index, { level: Number(event.target.value) })}>
                  <option value={1}>Title</option>
                  <option value={2}>H2</option>
                  <option value={3}>H3</option>
                </select>
              </label>
              <input disabled={disabled} value={block.text || ""} onChange={(event) => update(index, { text: event.target.value })} />
            </div>
          )}

          {(block.type === "paragraph" || block.type === "quote") && (
            <textarea
              ref={(node) => {
                areaRefs.current[index] = node;
              }}
              disabled={disabled}
              rows={block.type === "quote" ? 3 : 5}
              value={block.text || ""}
              onChange={(event) => update(index, { text: event.target.value })}
            />
          )}

          {block.type === "list" && (
            <textarea
              disabled={disabled}
              rows={4}
              value={(block.items || []).join("\n")}
              onChange={(event) => update(index, { items: event.target.value.split("\n") })}
            />
          )}

          {block.type === "image" && (
            <div className="stack">
              <label>
                Image
                <select
                  disabled={disabled}
                  value={block.mediaId || ""}
                  onChange={(event) => update(index, { mediaId: Number(event.target.value) })}
                >
                  <option value="">Choose an image</option>
                  {media.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.originalName}
                    </option>
                  ))}
                </select>
              </label>
              {media.find((item) => item.id === block.mediaId) && (
                <img className="block-thumb" src={media.find((item) => item.id === block.mediaId).url} alt="" />
              )}
              <label>
                Caption
                <input disabled={disabled} value={block.caption || ""} onChange={(event) => update(index, { caption: event.target.value })} />
              </label>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
