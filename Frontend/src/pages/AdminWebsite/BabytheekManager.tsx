import { useState, type SyntheticEvent } from "react";
import { createBabytheek, deleteBabytheek, getBabytheken, updateBabytheek } from "@/api";
import type { Babytheek, BabytheekInput } from "@/api/types";
import { useApi } from "@/hooks/useApi";
import { useOnChange } from "@/hooks/useOnChange";
import { useRun } from "@/hooks/useRun";
import { useConfirm } from "@/hooks/useConfirm";
import { useReportUnsaved } from "@/hooks/useUnsavedChanges";
import { removeById, replaceById, sortByName } from "@/lib/list";
import { errorFields, errorMessage } from "@/lib/errors";
import s from "./style.module.css";
import ErrorText from "@/components/ErrorText";

const EMPTY: BabytheekInput = { name: "", email: "", address: "" };
const FIELDS: [keyof BabytheekInput, string, string][] = [
  ["name", "Naam", "text"],
  ["email", "E-mailadres", "email"],
  ["address", "Adres", "text"],
];

/** "E-mails babytheken": who gets the rental mails for the volunteers of each babytheek. */
export default function BabytheekManager() {
  const { data: loaded, error: loadError } = useApi(getBabytheken, []);
  const [list, setList] = useState<Babytheek[] | null>(null);
  const [draft, setDraft] = useState<BabytheekInput>(EMPTY);
  const [editing, setEditing] = useState<Babytheek | null>(null);
  const { confirm, dialog } = useConfirm();

  useOnChange(loaded, setList);

  // An edit in progress that differs from what is stored
  const stored = editing && list?.find((b) => b.id === editing.id);
  useReportUnsaved(
    !!editing && (!stored || stored.name !== editing.name || stored.email !== editing.email || stored.address !== editing.address),
    `Babytheken: ${stored?.name ?? editing?.name ?? ""}`,
  );

  const complete = (b: BabytheekInput) => b.name.trim() !== "" && b.email.trim() !== "";

  const { run, error } = useRun((err) => {
    const fields = errorFields(err);
    return fields ? Object.values(fields).join(" ") : errorMessage(err);
  });

  const add = (e: SyntheticEvent): void => {
    e.preventDefault();
    void run(async () => {
      const created = await createBabytheek(draft);
      setList((prev) => sortByName([...(prev ?? []), created]));
      setDraft(EMPTY);
    });
  };

  const save = (e: SyntheticEvent): void => {
    e.preventDefault();
    if (!editing) return;
    void run(async () => {
      const { id, ...input } = editing;
      const updated = await updateBabytheek(id, input);
      setList((prev) => sortByName(replaceById(prev ?? [], updated)));
      setEditing(null);
    });
  };

  const remove = async (babytheek: Babytheek): Promise<void> => {
    const text = `Babytheek "${babytheek.name}" verwijderen? Haar vrijwilligers krijgen dan geen babytheek meer.`;
    if (!(await confirm({ text, confirmLabel: "Verwijderen" }))) return;
    void run(async () => {
      await deleteBabytheek(babytheek.id);
      setList((prev) => removeById(prev ?? [], babytheek.id));
    });
  };

  return (
    <section className={s.brands} aria-labelledby="babytheken-title">
      {dialog}
      <h2 id="babytheken-title">E-mails babytheken</h2>
      <p className={s.hint}>
        Een babytheek krijgt de e-mails over de reservaties van haar vrijwilligers. Welke babytheek bij
        een vrijwilliger hoort, kies je bij het account van de vrijwilliger.
      </p>
      <ErrorText className={s.message}>{loadError ?? error}</ErrorText>

      <form className={s.babytheekForm} onSubmit={add}>
        {FIELDS.map(([key, label, type]) => (
          <input
            key={key}
            type={type}
            aria-label={label}
            placeholder={label}
            required={key !== "address"}
            value={draft[key]}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
          />
        ))}
        <button className="btn" type="submit" disabled={!complete(draft)}>
          Toevoegen
        </button>
      </form>

      {list && (
        <ul className={`${s.brandList} ${s.babytheekList}`}>
          {list.map((babytheek) => (
            <li key={babytheek.id}>
              {editing?.id === babytheek.id ? (
                <form className={s.babytheekForm} onSubmit={save}>
                  {FIELDS.map(([key, label, type], i) => (
                    <input
                      key={key}
                      type={type}
                      aria-label={`${label} van ${babytheek.name}`}
                      placeholder={label}
                      autoFocus={i === 0}
                      required={key !== "address"}
                      value={editing[key]}
                      onChange={(e) => setEditing({ ...editing, [key]: e.target.value })}
                      onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
                    />
                  ))}
                  <button type="submit" disabled={!complete(editing)}>
                    Opslaan
                  </button>
                  <button type="button" onClick={() => setEditing(null)}>
                    Annuleren
                  </button>
                </form>
              ) : (
                <>
                  <span className={s.brandName}>
                    {babytheek.name}
                    <small>
                      {babytheek.email}
                      {babytheek.address && ` · ${babytheek.address}`}
                    </small>
                  </span>
                  <button type="button" aria-label={`${babytheek.name} wijzigen`} onClick={() => setEditing(babytheek)}>
                    Wijzigen
                  </button>
                  <button type="button" aria-label={`${babytheek.name} verwijderen`} onClick={() => void remove(babytheek)}>
                    Verwijderen
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {list?.length === 0 && <p className={s.hint}>Nog geen babytheken.</p>}
    </section>
  );
}
