import { useRef, useState, type SyntheticEvent } from "react";
import { getBuggyTypes, updateBuggyTypeChecklist } from "@/api";
import type { BuggyTypeEntry } from "@/api/types";
import { useApi } from "@/hooks/useApi";
import { useOnChange } from "@/hooks/useOnChange";
import { useConfirm } from "@/hooks/useConfirm";
import { useReportUnsaved } from "@/hooks/useUnsavedChanges";
import { typeLabel } from "@/lib/labels";
import { sortByName } from "@/lib/list";
import { errorFields, errorMessage } from "@/lib/errors";
import s from "./ChecklistEditor.module.css";
import ErrorText from "@/components/ErrorText";

/** Backend limit (400 VALIDATION_ERROR above it). */
const MAX_PARTS = 40;

/** A checklist row; `key` stays with the row when it moves, so focus follows it. */
interface Row {
  key: string;
  text: string;
}

interface Draft {
  typeId: number;
  subtitle: string;
  rows: Row[];
}

interface Errors {
  subtitle?: string;
  parts?: string;
  general?: string;
}

const draftOf = (type: BuggyTypeEntry): Draft => ({
  typeId: type.id,
  subtitle: type.subtitle,
  rows: type.parts.map((text, i) => ({ key: `${type.id}:${i}`, text })),
});

const isDirty = (draft: Draft | null, type: BuggyTypeEntry | undefined): boolean =>
  !!draft &&
  !!type &&
  (draft.subtitle !== type.subtitle ||
    draft.rows.length !== type.parts.length ||
    draft.rows.some((row, i) => row.text !== type.parts[i]));


/**
 * "Checklist paspoort": the subtitle and the rows of the printed buggy passport,
 * per type. Rows can be renamed, moved, deleted and added; nothing is stored
 * until "Opslaan".
 */
export default function ChecklistEditor() {
  const { data: loaded, error: loadError, loading, retry } = useApi(getBuggyTypes, []);
  const [types, setTypes] = useState<BuggyTypeEntry[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [newPart, setNewPart] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const nextKey = useRef(0);
  const { confirm, dialog } = useConfirm();

  const current = types?.find((t) => t.id === draft?.typeId);
  const dirty = isDirty(draft, current);
  useReportUnsaved(dirty, `Checklist paspoort: ${current ? typeLabel(current.name) : ""}`);

  // (Re)loaded list: keep the chosen type and any unsaved edits, else start at the first type.
  useOnChange(loaded, (next) => {
    if (!next) return;
    const list = sortByName(next);
    setTypes(list);
    const still = list.find((t) => t.id === draft?.typeId);
    if (!dirty || !still) setDraft(still ? draftOf(still) : list[0] ? draftOf(list[0]) : null);
  });

  const resetMessages = () => {
    setErrors({});
    setSaved(false);
  };

  const edit = (next: Partial<Omit<Draft, "typeId">>) => {
    if (!draft) return;
    setDraft({ ...draft, ...next });
    setSaved(false);
  };

  const setRows = (rows: Row[]) => edit({ rows });

  const pickType = async (id: number) => {
    const type = types?.find((t) => t.id === id);
    if (!type || type.id === draft?.typeId) return;
    if (dirty && !(await confirm({ text: "Je wijzigingen aan deze checklist zijn nog niet opgeslagen.", confirmLabel: "Toch wisselen" }))) return;
    setDraft(draftOf(type));
    setNewPart("");
    resetMessages();
  };

  const move = (index: number, by: -1 | 1) => {
    if (!draft) return;
    const rows = [...draft.rows];
    const [row] = rows.splice(index, 1);
    rows.splice(index + by, 0, row);
    setRows(rows);
  };

  const removePart = async (key: string, name: string) => {
    if (!(await confirm({ text: `Onderdeel "${name}" verwijderen?`, confirmLabel: "Verwijderen" }))) return;
    setRows((draft?.rows ?? []).filter((r) => r.key !== key));
  };

  const addPart = (e: SyntheticEvent) => {
    e.preventDefault();
    const text = newPart.trim();
    if (!draft || !text) return;
    setRows([...draft.rows, { key: `new:${nextKey.current++}`, text }]);
    setNewPart("");
  };

  const cancel = () => {
    if (current) setDraft(draftOf(current));
    setNewPart("");
    resetMessages();
  };

  const save = async () => {
    if (!draft) return;
    resetMessages();
    setSaving(true);
    try {
      const updated = await updateBuggyTypeChecklist(draft.typeId, {
        subtitle: draft.subtitle.trim(),
        parts: draft.rows.map((row) => row.text.trim()),
      });
      setTypes((prev) => (prev ?? []).map((t) => (t.id === updated.id ? updated : t)));
      setDraft(draftOf(updated));
      setSaved(true);
    } catch (err) {
      const fields = errorFields(err);
      const parts = fields
        ? (fields.parts ?? Object.entries(fields).find(([key]) => key.startsWith("parts"))?.[1])
        : undefined;
      setErrors(
        fields?.subtitle || parts
          ? { subtitle: fields?.subtitle, parts }
          : { general: fields ? Object.values(fields)[0] : errorMessage(err) },
      );
    } finally {
      setSaving(false);
    }
  };

  const full = (draft?.rows.length ?? 0) >= MAX_PARTS;

  return (
    <section className={s.editor} aria-labelledby="checklist-title">
      {dialog}
      <h2 id="checklist-title">Checklist paspoort</h2>
      <p className={s.hint}>
        De onderdelen op het afdrukbare paspoort van een buggy, per type, in de volgorde van het blad. De
        ondertitel staat onder de buggycode. Wijzigingen gelden voor elk paspoort dat je daarna afdrukt.
      </p>

      <ErrorText className={s.error}>{loadError ?? errors.general}</ErrorText>
      {loading && !types && <p className={s.hint} role="status">Laden…</p>}
      {types?.length === 0 && <p className={s.hint}>Nog geen types.</p>}

      {types && draft && (
        <>
          <div className={s.pick}>
            <label htmlFor="checklist-type">Type</label>
            <select
              id="checklist-type"
              value={draft.typeId}
              onChange={(e) => void pickType(Number(e.target.value))}
            >
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {typeLabel(t.name)}
                </option>
              ))}
            </select>
            <button type="button" className={s.textButton} onClick={retry}>
              Lijst vernieuwen
            </button>
          </div>

          <div className={s.field}>
            <label htmlFor="checklist-subtitle">Ondertitel</label>
            <input
              id="checklist-subtitle"
              value={draft.subtitle}
              aria-invalid={!!errors.subtitle}
              aria-describedby={errors.subtitle ? "checklist-subtitle-error" : undefined}
              onChange={(e) => edit({ subtitle: e.target.value })}
            />
            {errors.subtitle && (
              <p id="checklist-subtitle-error" className={s.error} role="alert">
                {errors.subtitle}
              </p>
            )}
          </div>

          <h3 id="checklist-parts-title" className={s.partsTitle}>
            Onderdelen <small>({draft.rows.length}/{MAX_PARTS})</small>
          </h3>
          {draft.rows.length === 0 && <p className={s.hint}>Nog geen onderdelen. Voeg er hieronder een toe.</p>}
          {draft.rows.length > 0 && (
            <ol className={s.parts} aria-labelledby="checklist-parts-title">
              {draft.rows.map((row, i) => {
                const name = row.text.trim() || `Onderdeel ${i + 1}`;
                return (
                  <li key={row.key}>
                    <span className={s.index} aria-hidden="true">
                      {i + 1}.
                    </span>
                    <input
                      aria-label={`Naam van onderdeel ${i + 1}`}
                      value={row.text}
                      onChange={(e) =>
                        setRows(draft.rows.map((r) => (r.key === row.key ? { ...r, text: e.target.value } : r)))
                      }
                    />
                    <button
                      type="button"
                      aria-label={`${name} omhoog verplaatsen`}
                      title="Omhoog"
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label={`${name} omlaag verplaatsen`}
                      title="Omlaag"
                      disabled={i === draft.rows.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      aria-label={`${name} verwijderen`}
                      onClick={() => void removePart(row.key, name)}
                    >
                      Verwijderen
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          <ErrorText className={s.error}>{errors.parts}</ErrorText>

          <form className={s.add} onSubmit={addPart}>
            <label htmlFor="checklist-new-part" className="visuallyHidden">
              Nieuw onderdeel
            </label>
            <input
              id="checklist-new-part"
              placeholder="Nieuw onderdeel"
              value={newPart}
              disabled={full}
              onChange={(e) => setNewPart(e.target.value)}
            />
            <button className="btn" type="submit" disabled={full || !newPart.trim()}>
              Toevoegen
            </button>
            {full && <span className={s.hint}>Maximaal {MAX_PARTS} onderdelen.</span>}
          </form>

          <div className={s.actions}>
            <button className="btn" type="button" disabled={!dirty || saving} onClick={() => void save()}>
              {saving ? "Opslaan…" : "Opslaan"}
            </button>
            <button className="btn btnOutline" type="button" disabled={!dirty || saving} onClick={cancel}>
              Annuleren
            </button>
            {saved && !dirty && (
              <p className={s.saved} role="status">
                Checklist opgeslagen.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
