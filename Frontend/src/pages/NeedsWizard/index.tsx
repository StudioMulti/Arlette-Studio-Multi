import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getFeatures } from "@/api";
import type { Feature } from "@/api/types";
import WizardBuggy, { type WizardHotspot } from "@/components/WizardBuggy";
import BackButton from "@/components/BackButton";
import Container from "@/components/Container";
import ErrorText from "@/components/ErrorText";
import { useApi } from "@/hooks/useApi";
import { categoryLabel } from "@/lib/labels";
import s from "./style.module.css";

/** Hotspots for known category names (lower case); positions match the drawn buggy. */
const HOTSPOT_POSITIONS: Record<string, { x: number; y: number }> = {
  draagmand: { x: 98, y: 58 },
  wielen: { x: 150, y: 106 },
  bekleding: { x: 97, y: 34 },
  vervoer: { x: 163, y: 49 },
};

/** "Geschikt voor zandstrand" reads mid-sentence after "Ik wil graag…"; keeps acronyms ("ISOFIX"). */
function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

export default function NeedsWizard() {
  const { data: features, error, loading } = useApi(getFeatures, []);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const navigate = useNavigate();

  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const feature of features ?? []) seen.add(feature.category);
    return [...seen];
  }, [features]);

  // Derived (not effect state): defaults to the first category while loading.
  const active = activeCategory ?? categories[0] ?? null;

  const hotspots: WizardHotspot[] = useMemo(
    () =>
      categories
        .filter((category) => HOTSPOT_POSITIONS[category.toLowerCase()])
        .map((category) => ({
          category,
          label: categoryLabel(category),
          ...HOTSPOT_POSITIONS[category.toLowerCase()],
        })),
    [categories],
  );

  const featuresForCategory = useMemo(
    () => (features ?? []).filter((feature) => feature.category === active),
    [features, active],
  );

  // One paragraph per category: every distinct explanation of its features.
  const info = [...new Set(featuresForCategory.map((f) => f.info).filter(Boolean))].join(" ");

  const selectedCategories = useMemo(() => {
    return new Set(
      (features ?? []).filter((f) => selected.includes(f.id)).map((f) => f.category),
    );
  }, [features, selected]);

  function toggleFeature(id: number) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((n) => n !== id) : [...prev, id],
    );
  }

  function handleSubmit() {
    navigate(`/noden/resultaat?features=${selected.join(",")}`);
  }

  return (
      <Container>
        <BackButton label="Terug" />
        <h1>Wat zijn uw noden?</h1>
        <p className={s.intro}>
          Klik op een deel van de buggy en vink aan wat u graag wilt.
        </p>

        <ErrorText>{error}</ErrorText>
        {loading && <p role="status">Kenmerken laden…</p>}

        {features && features.length > 0 && (
          <div className={s.layout}>
            <div className={s.stage}>
              <WizardBuggy
                hotspots={hotspots}
                activeCategory={active}
                selectedCategories={selectedCategories}
                onSelect={setActiveCategory}
              />
              <div className={s.categoryTabs} role="group" aria-label="Delen van de buggy">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={category === active}
                    className={`${s.tab} ${category === active ? s.tabActive : ""}`}
                    onClick={() => setActiveCategory(category)}
                  >
                    {categoryLabel(category)}
                  </button>
                ))}
              </div>
            </div>

            <aside className={s.panel} aria-label="Ik wil graag…">
              {active && (
                <>
                  <h2>{categoryLabel(active)}</h2>
                  <p className={s.info}>{info}</p>

                  <ul className={s.options}>
                    {featuresForCategory.map((feature: Feature) => (
                      <li key={feature.id}>
                        <label className={s.option}>
                          <input
                            type="checkbox"
                            checked={selected.includes(feature.id)}
                            onChange={() => toggleFeature(feature.id)}
                          />
                          <span>Ik wil graag… {lowerFirst(feature.label)}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <div className={s.summary}>
                {selected.length > 0 ? (
                  <p>{selected.length} {selected.length === 1 ? "wens" : "wensen"} gekozen</p>
                ) : (
                  <p>Nog geen wensen gekozen.</p>
                )}
                <button className="btn" type="button" onClick={handleSubmit}>
                  Bekijk uw match
                </button>
              </div>
            </aside>
          </div>
        )}
      </Container>
  );
}
