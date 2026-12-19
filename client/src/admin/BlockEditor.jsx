export default function BlockEditor({ blocks, media, onChange, disabled }) {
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
        ? { type: "heading", level: 2, text: "New heading" }
        : type === "image"
          ? { type: "image", mediaId: media[0]?.id || null, caption: "" }
          : type === "callout"
            ? { type: "callout", text: "A short note that stands apart from the paragraph." }
            : { type: "paragraph", text: "" };
    onChange([...blocks, blank]);
  }

  return (
    <div className="block-editor">
      {blocks.map((block, index) => (
        <div className="block" key={index}>
          <div className="block-tools">
            <span className="badge badge-content">{block.type}</span>
            <button type="button" className="btn" disabled={disabled} onClick={() => move(index, -1)}>
              Up
            </button>
            <button type="button" className="btn" disabled={disabled} onClick={() => move(index, 1)}>
              Down
            </button>
            <button type="button" className="btn danger" disabled={disabled} onClick={() => remove(index)}>
              Remove
            </button>
          </div>
          {block.type === "heading" && (
            <div className="stack">
              <label>
                Heading level
                <select
                  disabled={disabled}
                  value={block.level || 2}
                  onChange={(event) => update(index, { level: Number(event.target.value) })}
                >
                  <option value={1}>Big title</option>
                  <option value={2}>Section heading</option>
                </select>
              </label>
              <input
                disabled={disabled}
                value={block.text || ""}
                onChange={(event) => update(index, { text: event.target.value })}
              />
            </div>
          )}
          {block.type === "paragraph" && (
            <textarea
              disabled={disabled}
              rows={4}
              value={block.text || ""}
              onChange={(event) => update(index, { text: event.target.value })}
            />
          )}
          {block.type === "callout" && (
            <textarea
              disabled={disabled}
              rows={3}
              value={block.text || ""}
              onChange={(event) => update(index, { text: event.target.value })}
            />
          )}
          {block.type === "image" && (
            <div className="stack">
              <label>
                Image from the Media Library
                <select
                  disabled={disabled}
                  value={block.mediaId || ""}
                  onChange={(event) => update(index, { mediaId: Number(event.target.value) })}
                >
                  <option value="">Choose an image</option>
                  {media.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.originalName} {item.alt ? "" : "(needs alt text)"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Caption
                <input
                  disabled={disabled}
                  value={block.caption || ""}
                  onChange={(event) => update(index, { caption: event.target.value })}
                />
              </label>
            </div>
          )}
        </div>
      ))}
      <div className="toolbar">
        <button type="button" className="btn" disabled={disabled} onClick={() => add("heading")}>
          Add heading
        </button>
        <button type="button" className="btn" disabled={disabled} onClick={() => add("paragraph")}>
          Add paragraph
        </button>
        <button type="button" className="btn" disabled={disabled} onClick={() => add("image")}>
          Add image
        </button>
        <button type="button" className="btn" disabled={disabled} onClick={() => add("callout")}>
          Add callout
        </button>
      </div>
    </div>
  );
}
