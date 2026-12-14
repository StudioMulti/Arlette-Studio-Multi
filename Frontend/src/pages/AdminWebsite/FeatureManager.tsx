import { useState, type KeyboardEvent, type SyntheticEvent } from "react";
import {
  createFeature,
  createFeatureCategory,
  deleteFeature,
  deleteFeatureCategory,
  getFeatureCategories,
  getFeatures,
  renameFeatureCategory,
  updateFeature,
} from "@/api";
import type { Feature, FeatureCategory } from "@/api/types";
import { useApi } from "@/hooks/useApi";
import { useOnChange } from "@/hooks/useOnChange";
import { useRun } from "@/hooks/useRun";
import { useConfirm } from "@/hooks/useConfirm";
import { useReportUnsaved } from "@/hooks/useUnsavedChanges";
import { categoryLabel } from "@/lib/labels";
import { removeById, replaceById, sortByName } from "@/lib/list";
import { errorFields, errorMessage } from "@/lib/errors";
import s from "./style.module.css";
import ErrorText from "@/components/ErrorText";

type Editing =
  | { kind: "category"; id: number; name: string }
  | { kind: "feature"; id: number; categoryId: number; label: string; info: string };


/**
 * "Kenmerken": feature categories and their features. The same features are the
 * options of the "Wat zijn uw noden?" wizard and the checkboxes in the BuggyForm.
 */
export default function FeatureManager() {
  const { data: loaded, error: loadError, loading } = useApi(
    () => Promise.all([getFeatureCategories(), getFeatures()]),
    [],
  );
  const [categories, setCategories] = useState<FeatureCategory[] | null>(null);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [newFeature, setNewFeature] = useState<Record<number, { label: string; info: string }>>({});
  const [editing, setEditing] = useState<Editing | null>(null);
  const { confirm, dialog } = useConfirm();

  useOnChange(loaded, (next) => {
    if (!next) return;
    setCategories(sortByName(next[0]));
    setFeatures(next[1]);
  });

  // An edit in progress that differs from what is stored
  useReportUnsaved((() => {
    if (editing?.kind === "category") return categories?.find((c) => c.id === editing.id)?.name !== editing.name;
    if (editing?.kind === "feature") {
      const f = features.find((x) => x.id === editing.id);
      return !f || f.label !== editing.label || f.info !== editing.info || f.categoryId !== editing.categoryId;
    }
    return false;
  })());

  const { run, error } = useRun((err) => {
    const fields = errorFields(err);
    return fields?.name ?? fields?.label ?? fields?.info ?? errorMessage(err);
  });

  /** featureCount follows the local list, so "Verwijderen" enables as soon as a category is empty. */
  const countIn = (categoryId: number, list: Feature[]) => list.filter((f) => f.categoryId === categoryId).length;
  const setFeatureList = (next: Feature[]) => {
    setFeatures(next);
    setCategories((prev) => (prev ?? []).map((c) => ({ ...c, featureCount: countIn(c.id, next) })));
  };

  const addCategory = (e: SyntheticEvent): void => {
    e.preventDefault();
    void run(async () => {
      const created = await createFeatureCategory(newCategory);
      setCategories((prev) => sortByName([...(prev ?? []), created]));
      setNewCategory("");
    });
  };

  const addFeature = (e: SyntheticEvent, categoryId: number): void => {
    e.preventDefault();
    const draft = newFeature[categoryId];
    if (!draft?.label.trim()) return;
    void run(async () => {
      const created = await createFeature({ categoryId, label: draft.label, info: draft.info });
      setFeatureList([...features, created]);
      setNewFeature((prev) => ({ ...prev, [categoryId]: { label: "", info: "" } }));
    });
  };

  const saveEdit = (): void => {
    if (!editing) return;
    void run(async () => {
      if (editing.kind === "category") {
        const updated = await renameFeatureCategory(editing.id, editing.name);
        setCategories((prev) => sortByName(replaceById(prev ?? [], updated)));
        setFeatures((prev) => prev.map((f) => (f.categoryId === updated.id ? { ...f, category: updated.name } : f)));
      } else {
        const updated = await updateFeature(editing.id, {
          categoryId: editing.categoryId,
          label: editing.label,
          info: editing.info,
        });
        setFeatureList(replaceById(features, updated));
      }
      setEditing(null);
    });
  };

  const removeCategory = async (category: FeatureCategory): Promise<void> => {
    if (!(await confirm({ text: `Categorie "${categoryLabel(category.name)}" verwijderen?`, confirmLabel: "Verwijderen" }))) return;
    void run(async () => {
      await deleteFeatureCategory(category.id);
      setCategories((prev) => removeById(prev ?? [], category.id));
    });
  };

  const removeFeature = async (feature: Feature): Promise<void> => {
    const used = feature.buggyCount > 0 ? ` Het wordt ook weggehaald bij ${feature.buggyCount} ${feature.buggyCount === 1 ? "buggy" : "buggy’s"}.` : "";
    if (!(await confirm({ text: `Kenmerk "${feature.label}" verwijderen?${used}`, confirmLabel: "Verwijderen" }))) return;
    void run(async () => {
      await deleteFeature(feature.id);
      setFeatureList(removeById(features, feature.id));
    });
  };

  const editKeys = (e: KeyboardEvent): void => {
    if (e.key === "Enter") {
      e.preventDefault();
      saveEdit();
    }
    if (e.key === "Escape") setEditing(null);
  };

  return (
    <section className={s.brands} aria-labelledby="features-title">
      {dialog}
      <h2 id="features-title">Kenmerken</h2>
      <p className={s.hint}>
        De kenmerken die u bij een buggy aanvinkt, per categorie. Dezelfde lijst zijn de keuzes in de
        wizard "Wat zijn uw noden?"; de uitleg verschijnt daar in het paneel. Een kenmerk verwijderen
        haalt het ook bij alle buggy’s weg; een categorie kan pas weg als ze leeg is.
      </p>
      <ErrorText className={s.message}>{loadError ?? error}</ErrorText>

      <form className={s.brandAdd} onSubmit={addCategory}>
        <label htmlFor="new-category" className="visuallyHidden">
          Nieuwe categorie
        </label>
        <input
          id="new-category"
          placeholder="Nieuwe categorie"
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
        />
        <button className="btn" type="submit" disabled={!newCategory.trim()}>
          Toevoegen
        </button>
      </form>

      {loading && !categories && <p className={s.hint} role="status">Laden…</p>}
      {categories?.length === 0 && <p className={s.hint}>Nog geen categorieën.</p>}

      {categories?.map((category) => {
        const draft = newFeature[category.id] ?? { label: "", info: "" };
        const inCategory = features.filter((f) => f.categoryId === category.id);
        return (
          <div key={category.id} className={s.category}>
            <div className={s.categoryHead}>
              {editing?.kind === "category" && editing.id === category.id ? (
                <>
                  <input
                    aria-label={`Nieuwe naam voor ${categoryLabel(category.name)}`}
                    value={editing.name}
                    autoFocus
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    onKeyDown={editKeys}
                  />
                  <button type="button" disabled={!editing.name.trim()} onClick={saveEdit}>
                    Opslaan
                  </button>
                  <button type="button" onClick={() => setEditing(null)}>
                    Annuleren
                  </button>
                </>
              ) : (
                <>
                  <h3>{categoryLabel(category.name)}</h3>
                  <button type="button" aria-label={`${categoryLabel(category.name)} wijzigen`} onClick={() => setEditing({ kind: "category", id: category.id, name: category.name })}>
                    Wijzigen
                  </button>
                  <button
                    type="button"
                    disabled={category.featureCount > 0}
                    aria-label={`${categoryLabel(category.name)} verwijderen`}
                    title={category.featureCount > 0 ? "Heeft nog kenmerken" : undefined}
                    onClick={() => void removeCategory(category)}
                  >
                    Verwijderen
                  </button>
                </>
              )}
            </div>

            <form className={s.featureAdd} onSubmit={(e) => addFeature(e, category.id)}>
              <input
                aria-label={`Nieuw kenmerk in ${categoryLabel(category.name)}`}
                placeholder="Nieuw kenmerk"
                value={draft.label}
                onChange={(e) => setNewFeature((prev) => ({ ...prev, [category.id]: { ...draft, label: e.target.value } }))}
              />
              <input
                aria-label={`Uitleg bij het nieuwe kenmerk in ${categoryLabel(category.name)}`}
                placeholder="Uitleg (optioneel)"
                value={draft.info}
                onChange={(e) => setNewFeature((prev) => ({ ...prev, [category.id]: { ...draft, info: e.target.value } }))}
              />
              <button className="btn" type="submit" disabled={!draft.label.trim()}>
                Toevoegen
              </button>
            </form>
            {inCategory.length === 0 && <p className={s.hint}>Nog geen kenmerken.</p>}
            {inCategory.length > 0 && (
              <ul className={s.brandList}>
                {inCategory.map((feature) => (
                  <li key={feature.id} className={s.featureItem}>
                    {editing?.kind === "feature" && editing.id === feature.id ? (
                      <>
                        <input
                          aria-label={`Naam van ${feature.label}`}
                          value={editing.label}
                          autoFocus
                          onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                          onKeyDown={editKeys}
                        />
                        <textarea
                          aria-label={`Uitleg bij ${feature.label}`}
                          rows={3}
                          value={editing.info}
                          onChange={(e) => setEditing({ ...editing, info: e.target.value })}
                        />
                        <div className={s.featureButtons}>
                          <button type="button" disabled={!editing.label.trim()} onClick={saveEdit}>
                            Opslaan
                          </button>
                          <button type="button" onClick={() => setEditing(null)}>
                            Annuleren
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className={s.brandName}>
                          {feature.label}
                          <small>
                            {feature.buggyCount} {feature.buggyCount === 1 ? "buggy" : "buggy’s"}
                            {feature.info ? ` · ${feature.info}` : " · Geen uitleg"}
                          </small>
                        </span>
                        <button
                          type="button"
                          aria-label={`${feature.label} wijzigen`}
                          onClick={() =>
                            setEditing({
                              kind: "feature",
                              id: feature.id,
                              categoryId: feature.categoryId,
                              label: feature.label,
                              info: feature.info,
                            })
                          }
                        >
                          Wijzigen
                        </button>
                        <button type="button" aria-label={`${feature.label} verwijderen`} onClick={() => void removeFeature(feature)}>
                          Verwijderen
                        </button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}

          </div>
        );
      })}
    </section>
  );
}
