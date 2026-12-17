import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { bodyToHtml, editorToBody } from "@/lib/mailFormat";
import s from "./RichTextEditor.module.css";

export type RichTextEditorHandle = { insertText: (text: string) => void };

type Props = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  invalid?: boolean;
  describedBy?: string;
  labelledBy: string;
};

const BLOCKS = [
  { value: "div", label: "Gewone tekst" },
  { value: "h1", label: "Titel groot" },
  { value: "h2", label: "Titel middel" },
  { value: "h3", label: "Titel klein" },
];

// execCommand is deprecated but still the only built-in way to edit rich text
const exec = (command: string, value?: string): void => {
  document.execCommand(command, false, value);
};

/** WYSIWYG for mail bodies: bold, italic, heading sizes. Saves the mailFormat text. */
const RichTextEditor = forwardRef<RichTextEditorHandle, Props>(function RichTextEditor(
  { id, value, onChange, onFocus, invalid, describedBy, labelledBy },
  ref,
) {
  const editor = useRef<HTMLDivElement>(null);
  const emitted = useRef<string | null>(null);
  const range = useRef<Range | null>(null);
  const [state, setState] = useState({ bold: false, italic: false, block: "div" });

  // Only rewrite the DOM for outside changes (load, reset), not while typing
  useEffect(() => {
    if (editor.current && value !== emitted.current) {
      editor.current.innerHTML = bodyToHtml(value);
      emitted.current = value;
    }
  }, [value]);

  // Remember the caret and the toolbar state
  useEffect(() => {
    const onSelection = (): void => {
      const sel = document.getSelection();
      if (!sel?.rangeCount || !editor.current?.contains(sel.anchorNode)) return;
      range.current = sel.getRangeAt(0).cloneRange();
      const block = String(document.queryCommandValue("formatBlock")).toLowerCase();
      setState({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        block: ["h1", "h2", "h3"].includes(block) ? block : "div",
      });
    };
    document.addEventListener("selectionchange", onSelection);
    return () => document.removeEventListener("selectionchange", onSelection);
  }, []);

  const emit = (): void => {
    if (!editor.current) return;
    const next = editorToBody(editor.current);
    emitted.current = next;
    onChange(next);
  };

  /** Focus with the caret back where it was. */
  const restore = (): void => {
    editor.current?.focus();
    const sel = document.getSelection();
    if (range.current && sel) {
      sel.removeAllRanges();
      sel.addRange(range.current);
    }
  };

  const run = (command: string, arg?: string): void => {
    restore();
    exec("styleWithCSS", "false");
    exec(command, arg);
    emit();
  };

  useImperativeHandle(ref, () => ({
    insertText: (text) => {
      restore();
      exec("insertText", text);
      emit();
    },
  }));

  return (
    <div className={`${s.wrap} ${invalid ? s.invalid : ""}`}>
      <div className={s.toolbar} role="toolbar" aria-label="Opmaak" aria-controls={id}>
        <select
          aria-label="Tekstgrootte"
          value={state.block}
          onChange={(e) => run("formatBlock", e.target.value)}
        >
          {BLOCKS.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>
        {/* mousedown kept from stealing the selection */}
        <button
          type="button"
          aria-pressed={state.bold}
          aria-label="Vet"
          title="Vet (Ctrl+B)"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => run("bold")}
        >
          <b>B</b>
        </button>
        <button
          type="button"
          aria-pressed={state.italic}
          aria-label="Schuin"
          title="Schuin (Ctrl+I)"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => run("italic")}
        >
          <i>I</i>
        </button>
      </div>
      <div
        id={id}
        ref={editor}
        className={s.editor}
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-labelledby={labelledBy}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        suppressContentEditableWarning
        onFocus={() => {
          exec("defaultParagraphSeparator", "div");
          onFocus?.();
        }}
        onInput={emit}
        // Paste as plain text: no foreign styling
        onPaste={(e) => {
          e.preventDefault();
          exec("insertText", e.clipboardData.getData("text/plain"));
          emit();
        }}
        onDrop={(e) => e.preventDefault()}
      />
    </div>
  );
});

export default RichTextEditor;
