import { useState, type KeyboardEvent, type SyntheticEvent } from "react";
import { useApi } from "@/hooks/useApi";
import { useOnChange } from "@/hooks/useOnChange";
import { useRun } from "@/hooks/useRun";
import { useConfirm } from "@/hooks/useConfirm";
import { useReportUnsaved } from "@/hooks/useUnsavedChanges";
import { removeById, replaceById, sortByName } from "@/lib/list";
import { errorFields, errorMessage } from "@/lib/errors";
import s from "./style.module.css";
import ErrorText from "@/components/ErrorText";

interface Item {
  id: number;
  name: string;
  buggyCount: number;
}

/** Body of POST/PUT: a name, plus the brand's code part when the list has one. */
export interface NamedInput {
  name: string;
  short?: string;
}

interface CodePart<T> {
  label: string;               // "Afkorting"
  read: (item: T) => string;   // brand.short / type.prefix
  /** Typed in (optional, the backend derives one from the name). */
  editable: boolean;
  maxLength: number;
}

interface Props<T extends Item> {
  id: string;
  title: string;
  hint: string;
  noun: string;                // "merk", for "Nieuw merk" and the delete confirm
  emptyText: string;
  load: () => Promise<T[]>;
  create: (input: NamedInput) => Promise<T>;
  update: (id: number, input: NamedInput) => Promise<T>;
  remove: (id: number) => Promise<void>;
  code?: CodePart<T>;
  /** Display form of a stored name (types are stored lowercase). */
  format?: (name: string) => string;
}

interface Editing {
  id: number;
  name: string;
  short: string;
}

/**
 * An admin-managed name list (brands, buggy types): add, rename, delete.
 * Renaming carries over to every buggy; an entry still in use cannot be deleted (409).
 */
export default function NamedListManager<T extends Item>({
  id,
  title,
  hint,
  noun,
  emptyText,
  load,
  create,
  update,
  remove,
  code,
  format = (name) => name,
}: Props<T>) {
  const { data: loaded, error: loadError, loading } = useApi(load, []);
  const [items, setItems] = useState<T[] | null>(null);
  const [newName, setNewName] = useState("");
  const [newShort, setNewShort] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const { confirm, dialog } = useConfirm();

  useOnChange(loaded, setItems);

  const shortOf = (value: string): Pick<NamedInput, "short"> =>
    code?.editable && value.trim() ? { short: value.trim() } : {};

  /** Checked while typing: every brand needs its own afkorting of exactly maxLength characters. */
  const codeProblem = (value: string, exceptId?: number): string | null => {
    const short = value.trim().toUpperCase();
    if (!code?.editable || !short) return null;
    if (short.length !== code.maxLength) return `${code.label} moet precies ${code.maxLength} tekens zijn.`;
    const owner = items?.find((item) => item.id !== exceptId && code.read(item).toUpperCase() === short);
    return owner ? `${code.label} ${short} is al in gebruik bij ${format(owner.name)}. Kies een andere.` : null;
  };
  const addProblem = codeProblem(newShort);
  const editProblem = editing ? codeProblem(editing.short, editing.id) : null;

  // A rename in progress that differs from what is stored
  const editedItem = editing && items?.find((item) => item.id === editing.id);
  useReportUnsaved(
    !!editing && !!editedItem &&
      (editing.name !== editedItem.name || (!!code?.editable && editing.short !== code.read(editedItem))),
    `${title}: ${editedItem ? format(editedItem.name) : ""}`,
  );

  const { run, error } = useRun((err) => {
    const fields = errorFields(err);
    return fields?.name ?? fields?.short ?? fields?.prefix ?? errorMessage(err);
  });

  const add = (e: SyntheticEvent): void => {
    e.preventDefault();
    void run(async () => {
      const created = await create({ name: newName, ...shortOf(newShort) });
      setItems((prev) => sortByName([...(prev ?? []), created]));
      setNewName("");
      setNewShort("");
    });
  };

  const saveEdit = (): void => {
    if (!editing || editProblem) return;
    void run(async () => {
      const updated = await update(editing.id, { name: editing.name, ...shortOf(editing.short) });
      setItems((prev) => sortByName(replaceById(prev ?? [], updated)));
      setEditing(null);
    });
  };

  const removeItem = async (item: T): Promise<void> => {
    // In use: say why it can't go, instead of a greyed-out button nobody understands
    if (item.buggyCount > 0) {
      const count = `${item.buggyCount} ${item.buggyCount === 1 ? "buggy" : "buggy’s"}`;
      await confirm({
        title: "Kan niet verwijderd worden",
        text: `"${format(item.name)}" wordt nog gebruikt door ${count}. Geef die eerst een ander ${noun}.`,
        confirmLabel: "Begrepen",
      });
      return;
    }
    const text = `${noun.charAt(0).toUpperCase() + noun.slice(1)} "${format(item.name)}" verwijderen?`;
    if (!(await confirm({ text, confirmLabel: "Verwijderen" }))) return;
    void run(async () => {
      await remove(item.id);
      setItems((prev) => removeById(prev ?? [], item.id));
    });
  };

  const keys = (e: KeyboardEvent): void => {
    if (e.key === "Enter") saveEdit();
    if (e.key === "Escape") setEditing(null);
  };

  return (
    <section className={s.brands} aria-labelledby={`${id}-title`}>
      {dialog}
      <h2 id={`${id}-title`}>{title}</h2>
      <p className={s.hint}>{hint}</p>
      <ErrorText className={s.message}>{loadError ?? error}</ErrorText>

      <form className={s.brandAdd} onSubmit={add}>
        <label htmlFor={`${id}-new`} className="visuallyHidden">
          Nieuw {noun}
        </label>
        <input
          id={`${id}-new`}
          placeholder={`Nieuw ${noun}`}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        {code?.editable && (
          <>
            <label htmlFor={`${id}-new-short`} className="visuallyHidden">
              {code.label} (optioneel)
            </label>
            <input
              id={`${id}-new-short`}
              className={s.shortInput}
              placeholder={`${code.label} (optioneel)`}
              minLength={code.maxLength}
              maxLength={code.maxLength}
              aria-invalid={addProblem ? true : undefined}
              aria-describedby={addProblem ? `${id}-new-short-error` : undefined}
              value={newShort}
              onChange={(e) => setNewShort(e.target.value.toUpperCase())}
            />
          </>
        )}
        <button className="btn" type="submit" disabled={!newName.trim() || Boolean(addProblem)}>
          Toevoegen
        </button>
      </form>
      <ErrorText className={s.codeError} id={`${id}-new-short-error`}>{addProblem}</ErrorText>

      {loading && !items && <p className={s.hint} role="status">Laden…</p>}
      {items?.length === 0 && <p className={s.hint}>{emptyText}</p>}

      {items && items.length > 0 && (
        <ul className={s.brandList}>
          {items.map((item) => (
            <li key={item.id}>
              {editing?.id === item.id ? (
                <>
                  <input
                    aria-label={`Nieuwe naam voor ${format(item.name)}`}
                    value={editing.name}
                    autoFocus
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    onKeyDown={keys}
                  />
                  {code?.editable && (
                    <input
                      aria-label={`${code.label} voor ${format(item.name)}`}
                      className={s.shortInput}
                      minLength={code.maxLength}
                      maxLength={code.maxLength}
                      aria-invalid={editProblem ? true : undefined}
                      aria-describedby={editProblem ? `${id}-edit-short-error` : undefined}
                      value={editing.short}
                      onChange={(e) => setEditing({ ...editing, short: e.target.value.toUpperCase() })}
                      onKeyDown={keys}
                    />
                  )}
                  <button type="button" disabled={!editing.name.trim() || Boolean(editProblem)} onClick={saveEdit}>
                    Opslaan
                  </button>
                  <button type="button" onClick={() => setEditing(null)}>
                    Annuleren
                  </button>
                  <ErrorText className={s.codeError} id={`${id}-edit-short-error`}>{editProblem}</ErrorText>
                </>
              ) : (
                <>
                  <span className={s.brandName}>
                    {format(item.name)}
                    {code && <span className={s.code}>{code.read(item)}</span>}
                    <small>
                      {item.buggyCount} {item.buggyCount === 1 ? "buggy" : "buggy’s"}
                    </small>
                  </span>
                  <button
                    type="button"
                    aria-label={`${format(item.name)} wijzigen`}
                    onClick={() => setEditing({ id: item.id, name: item.name, short: code?.read(item) ?? "" })}
                  >
                    Wijzigen
                  </button>
                  <button
                    type="button"
                    aria-label={`${format(item.name)} verwijderen`}
                    onClick={() => void removeItem(item)}
                  >
                    Verwijderen
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
