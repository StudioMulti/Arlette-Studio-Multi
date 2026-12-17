import { Fragment, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { assetUrl } from "@/api/client";
import {
  createBrand,
  createBuggy,
  deleteBuggy,
  deleteBuggyImage,
  getBrands,
  getBuggyCategories,
  getBuggyTypes,
  getSettings,
  updateBuggy,
  uploadBuggyImage,
} from "@/api";
import type {
  Buggy,
  BuggyColor,
  BuggyInput,
  BuggyStatus,
  SeatType,
} from "@/api/types";
import BackButton from "@/components/BackButton";
import ConfirmDialog from "@/components/ConfirmDialog";
import Container from "@/components/Container";
import FormField from "@/components/FormField";
import { PhotoPlaceholder } from "@/components/Icons";
import Modal from "@/components/Modal";
import ErrorText from "@/components/ErrorText";
import SubmitButton from "@/components/SubmitButton";
import { useApi } from "@/hooks/useApi";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { IMAGE_ACCEPT, useImagePicker } from "@/hooks/useImagePicker";
import { useLeaveGuard } from "@/hooks/useUnsavedChanges";
import { useAuth } from "@/context/AuthContext";
import { errorFields, errorMessage } from "@/lib/errors";
import { byName, compareNl } from "@/lib/list";
import { matchesBuggyText } from "@/lib/search";
import {
  colorLabels,
  formatWeight,
  MANUAL_STATUSES,
  seatTypeLabels,
  statusLabels,
  typeLabel,
  WEIGHT_OPTIONS,
} from "@/lib/labels";
import s from "./style.module.css";

// const RENTAL_MONTHS = [1, 3, 6, 12];
const COLORS = Object.keys(colorLabels) as BuggyColor[];
const SEAT_TYPES = Object.keys(seatTypeLabels) as SeatType[];
// Same limit as the backend's upload middleware, checked here so a photo picked in add mode can't fail after saving
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Extra photo slots next to the main photo
const SLOTS = 5;

const EMPTY_INPUT: BuggyInput = {
  intakeId: "",
  name: "",
  type: "plooibuggy",
  categories: [],
  brand: "",
  model: "",
  color: null,
  seatType: null,
  status: "intake",
  zone: "",
  maxWeightKg: 15,
  maxRentalMonths: 12,
  compatibleWith: [],
  pricePerDay: 0,
  description: "",
};

/** The editable part of a buggy, in EMPTY_INPUT's key order (so dirty-checking is stable). */
function toInput(buggy: Buggy): BuggyInput {
  return Object.fromEntries(
    Object.keys(EMPTY_INPUT).map((key) => [key, buggy[key as keyof BuggyInput]]),
  ) as unknown as BuggyInput;
}

const describeBuggy = (b: Buggy): string =>
  [b.name, [b.brand, b.model].filter(Boolean).join(" "), typeLabel(b.type)].filter(Boolean).join(" · ");

interface Props {
  mode: "add" | "edit";
  /** Edit mode only: the buggy being edited (prefill + album + paspoort). */
  buggy?: Buggy;
  /** All buggies, for the "Past met" checklist. */
  allBuggies?: Buggy[];
  /** Edit mode: called after a save, so the page can reload allBuggies (their "past met" lists change too). */
  onSaved?: () => void;
}

/**
 * One form for "Nieuwe buggy toevoegen" (add) and EditBuggy (edit).
 * Images can only be uploaded once the buggy exists, so in add mode the picked
 * photos wait in the browser and are uploaded right after the buggy is created.
 */
export default function BuggyForm({ mode, buggy, allBuggies = [], onSaved }: Props) {
  const navigate = useNavigate();
  // Opened from the werkplaats: "Terug" and "Annuleren" go back to that tab
  const from = (useLocation().state as { from?: unknown } | null)?.from;
  const backTo = typeof from === "string" && from.startsWith("/admin/") ? from : "/admin/buggies";
  // A technieker can't set prices, add brands or delete buggies (the backend enforces it too)
  const isAdmin = useAuth().user?.role === "admin";
  const [input, setInput] = useState<BuggyInput>(
    buggy ? toInput(buggy) : EMPTY_INPUT,
  );
  const { data: brandList } = useApi(getBrands, []);
  const { data: typeList } = useApi(getBuggyTypes, []);
  const { data: categoryList, error: categoryError } = useApi(getBuggyCategories, []);
  const { data: settings } = useApi(getSettings, []);
  const [addedBrands, setAddedBrands] = useState<string[]>([]);
  const [newBrand, setNewBrand] = useState("");
  const [brandError, setBrandError] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>(buggy?.images ?? []);
  // Add mode: photos picked before the buggy exists, previewed from object URLs
  const [pending, setPending] = useState<{ file: File; url: string }[]>([]);
  const pendingRef = useRef(pending);
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);
  // Free the previews when leaving the page
  useEffect(() => () => pendingRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);
  const shownImages = buggy ? images : pending.map((p) => p.url);
  // Add mode: photos that failed to upload after creating, mentioned in the popup
  const [failedUploads, setFailedUploads] = useState(0);
  const [customBrand, setCustomBrand] = useState(false);
  const { saving, generalError, setGeneralError, fieldErrors, submit: save } = useFormSubmit();
  const [saved, setSaved] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [compatibleQuery, setCompatibleQuery] = useState("");

  // A new buggy starts at the global minimum price, once the settings are in.
  const minimumPrice = settings?.minimumPrice ?? 0;
  const emptyInput = { ...EMPTY_INPUT, pricePerDay: minimumPrice };
  const [prevMinimum, setPrevMinimum] = useState(0);
  if (!buggy && minimumPrice !== prevMinimum) {
    setPrevMinimum(minimumPrice);
    // Only replace the default; keep a price the admin already typed.
    if (input.pricePerDay === prevMinimum) setInput({ ...input, pricePerDay: minimumPrice });
  }

  // What counts as unchanged: the buggy as last saved here, else as loaded (or the empty form)
  const [savedInput, setSavedInput] = useState<BuggyInput | null>(null);
  const initialKey = JSON.stringify(savedInput ?? (buggy ? toInput(buggy) : emptyInput));
  const dirty = JSON.stringify(input) !== initialKey || pending.length > 0;

  const set = (update: Partial<BuggyInput>): void => {
    setInput((prev) => ({ ...prev, ...update }));
    setSaved(false);
  };

  const toggleCompatible = (id: number, checked: boolean): void => {
    set({
      compatibleWith: checked
        ? [...input.compatibleWith, id]
        : input.compatibleWith.filter((other) => other !== id),
    });
  };

  // "Type buggy", oldest first like the backend returns them, so ticking something off and on again is no change
  const categories = [...(categoryList ?? [])].sort((a, b) => a.id - b.id);
  const toggleCategory = (key: string, checked: boolean): void => {
    set({
      categories: categories
        .map((c) => c.key)
        .filter((k) => (k === key ? checked : input.categories.includes(k))),
    });
  };

  // Brand dropdown: the admin-managed list (+ brands added here, + the current value).
  const brands = [...new Set([...(brandList ?? []).map((b) => b.name), ...addedBrands])].sort(compareNl);
  if (input.brand && !brands.includes(input.brand)) brands.unshift(input.brand);

  // Type dropdown: the admin-managed list (GET /api/buggy-types), + the current value.
  const types = (typeList ?? []).map((t) => t.name);
  if (input.type && !types.includes(input.type)) types.unshift(input.type);

  const addBrand = async (): Promise<void> => {
    setBrandError(null);
    try {
      const created = await createBrand(newBrand);
      setAddedBrands((prev) => [...prev, created.name]);
      set({ brand: created.name });
      setNewBrand("");
      setCustomBrand(false);
    } catch (err) {
      setBrandError(errorFields(err)?.name ?? errorMessage(err));
    }
  };

  const weights = WEIGHT_OPTIONS.includes(input.maxWeightKg)
    ? WEIGHT_OPTIONS
    : [...WEIGHT_OPTIONS, input.maxWeightKg].sort((a, b) => a - b);
  const others = allBuggies
    .filter((b) => b.id !== buggy?.id)
    .sort(byName);
  // Ticked buggies stay listed while searching, so a search never hides what is selected.
  const shownOthers = others.filter(
    (b) => input.compatibleWith.includes(b.id) || matchesBuggyText(b, compatibleQuery),
  );

  // Add mode: the buggy just created, shown in the confirmation popup
  const [created, setCreated] = useState<Buggy | null>(null);
  // Leaving with unsaved edits asks first (Terug, links, browser back; reload/close gets the browser's warning).
  // Not once the buggy is created: the popup's buttons leave on purpose.
  const { dialog, leave } = useLeaveGuard(dirty && !created);

  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setSaved(false);
    // The form has one "Model" field (Figma): it is both the buggy's name and its model, so model is never empty
    const payload: BuggyInput = { ...input, model: input.name };
    await save(async () => {
      if (mode === "add") {
        let result = await createBuggy(payload);
        // Now that it has an id, upload the photos picked meanwhile, in order; one failing doesn't stop the rest
        let failed = 0;
        for (const { file } of pending) {
          try {
            result = await uploadBuggyImage(result.id, file);
          } catch {
            failed++;
          }
        }
        setFailedUploads(failed);
        // Confirm in a popup; the user picks the list or the new buggy's edit page
        setCreated(result);
        return;
      }
      const updated = await updateBuggy(buggy!.id, payload);
      setInput(toInput(updated));
      setSavedInput(toInput(updated));
      setSaved(true);
      onSaved?.();
    });
  };

  const uploadImage = async (file: File): Promise<void> => {
    setGeneralError(null);
    if (!buggy) {
      if (!IMAGE_ACCEPT.split(",").includes(file.type)) {
        setGeneralError("Alleen jpg, png of webp toegestaan");
      } else if (file.size > MAX_IMAGE_BYTES) {
        setGeneralError("Afbeelding mag maximaal 5 MB zijn");
      } else {
        setPending((prev) => [...prev, { file, url: URL.createObjectURL(file) }]);
      }
      return;
    }
    try {
      const updated = await uploadBuggyImage(buggy.id, file);
      setImages(updated.images);
    } catch (err) {
      setGeneralError(errorMessage(err));
    }
  };
  const picker = useImagePicker((file) => void uploadImage(file));

  const removeImage = async (index: number): Promise<void> => {
    setGeneralError(null);
    if (!buggy) {
      URL.revokeObjectURL(pending[index].url);
      setPending((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    try {
      const updated = await deleteBuggyImage(buggy.id, index);
      setImages(updated.images);
    } catch (err) {
      setGeneralError(errorMessage(err));
    }
  };

  const remove = async (): Promise<void> => {
    if (!buggy) return;
    setConfirmingDelete(false);
    try {
      await deleteBuggy(buggy.id);
      leave(); // deleted: unsaved edits no longer matter
      navigate("/admin/buggies");
    } catch (err) {
      setGeneralError(errorMessage(err));
    }
  };

  // Unsaved edits: the leave guard asks first
  const cancel = (): void => {
    navigate(backTo);
  };

  return (
    <div>
      {dialog}
      <Container>
        <div className={s.back}>
          <BackButton label="Terug" />
        </div>
        {mode === "edit" && <h1 className={s.title}>Buggy ID: {buggy?.code}</h1>}

        <form className={s.form} onSubmit={(e) => void submit(e)}>
          <div className={s.column}>
            <div className={s.photos}>
              <div className={s.mainPhoto}>
                {shownImages[0] ? (
                  <PhotoTile src={shownImages[0]} alt={`${input.name || "Buggy"} 1`} onDelete={() => void removeImage(0)} />
                ) : (
                  <PhotoPlaceholder className={s.placeholder} label="Geen foto" />
                )}
              </div>
              {Array.from({ length: SLOTS }, (_, i) => {
                const src = shownImages[i + 1];
                if (src) {
                  return (
                    <div key={i} className={s.slot}>
                      <PhotoTile src={src} alt={`${input.name || "Buggy"} ${i + 2}`} onDelete={() => void removeImage(i + 1)} />
                    </div>
                  );
                }
                // First free slot is the upload button
                if (i === Math.max(shownImages.length - 1, 0)) {
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`${s.slot} ${s.empty} ${s.add}`}
                      title="Afbeelding toevoegen"
                      aria-label="Afbeelding toevoegen"
                      onClick={() => picker.open()}
                    >
                      +
                    </button>
                  );
                }
                return <div key={i} className={`${s.slot} ${s.empty}`} aria-hidden="true" />;
              })}
              {picker.input}
            </div>            {/* Prices are for admins: a technieker never gets them from the backend */}
            {isAdmin && (
              <FormField
                label="Prijs per dag (€)"
                type="number"
                min={minimumPrice}
                step="0.01"
                required
                value={input.pricePerDay}
                error={fieldErrors.pricePerDay}
                onChange={(e) => set({ pricePerDay: Number(e.target.value) })}
              />
            )}
          </div>

          <div className={s.column}>
            <div className={s.field}>
              <label htmlFor="brand">Merk</label>
              {customBrand ? (
                <div className={s.inline}>
                  <input
                    id="brand"
                    placeholder="Nieuw merk"
                    aria-invalid={brandError ? true : undefined}
                    aria-describedby={brandError ? "brand-error" : undefined}
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void addBrand();
                      }
                    }}
                  />
                  <button
                    className={s.linkButton}
                    type="button"
                    disabled={!newBrand.trim()}
                    onClick={() => void addBrand()}
                  >
                    Toevoegen
                  </button>
                  <button
                    className={s.linkButton}
                    type="button"
                    onClick={() => {
                      setCustomBrand(false);
                      setBrandError(null);
                    }}
                  >
                    Annuleren
                  </button>
                </div>
              ) : (
                <select
                  id="brand"
                  required
                  aria-invalid={(brandError ?? fieldErrors.brand) ? true : undefined}
                  aria-describedby={(brandError ?? fieldErrors.brand) ? "brand-error" : undefined}
                  value={input.brand}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") setCustomBrand(true);
                    else set({ brand: e.target.value });
                  }}
                >
                  <option value="" disabled>
                    Kies een merk…
                  </option>
                  {brands.map((brand) => (
                    <option key={brand} value={brand}>
                      {brand}
                    </option>
                  ))}
                  {isAdmin && <option value="__custom__">+ Nieuw merk toevoegen…</option>}
                </select>
              )}
              <ErrorText className={s.fieldError} id="brand-error">{brandError ?? fieldErrors.brand}</ErrorText>
            </div>
            <FormField
              label="Model"
              required
              value={input.name}
              error={fieldErrors.name ?? fieldErrors.model}
              onChange={(e) => set({ name: e.target.value })}
            />
            <SelectField
              id="type"
              label="Buggytype"
              value={input.type}
              error={fieldErrors.type}
              options={types.map((type) => [type, typeLabel(type)])}
              onChange={(type) => set({ type })}
            />
            {/* New buggies start in intake; reserved, lent, inspected or scrapped ones change status in the werkplaats */}
            {!buggy ? (
              <div className={s.field}>
                <span>Status</span>
                <p>{statusLabels.intake}: eerst nakijken in de werkplaats</p>
              </div>
            ) : MANUAL_STATUSES.includes(buggy.status) ? (
              <SelectField
                id="status"
                label="Status"
                value={input.status}
                error={fieldErrors.status}
                options={MANUAL_STATUSES.map((status) => [status, statusLabels[status]])}
                onChange={(status) => set({ status: status as BuggyStatus })}
              />
            ) : (
              <div className={s.field}>
                <span>Status</span>
                <p>
                  {statusLabels[input.status]} (<Link to="/admin/werkplaats">aanpassen in de werkplaats</Link>)
                </p>
              </div>
            )}
            <SelectField
              id="color"
              label="Kleur"
              value={input.color ?? ""}
              error={fieldErrors.color}
              empty="Kies een kleur…"
              options={COLORS.map((color) => [color, colorLabels[color]])}
              onChange={(color) => set({ color: (color || null) as BuggyColor | null })}
            />
            <SelectField
              id="seatType"
              label="Type zitje"
              value={input.seatType ?? ""}
              error={fieldErrors.seatType}
              empty="Niet van toepassing"
              options={SEAT_TYPES.map((seat) => [seat, seatTypeLabels[seat]])}
              onChange={(seat) => set({ seatType: (seat || null) as SeatType | null })}
            />
            <SelectField
              id="weight"
              label="Gewicht (draagt tot)"
              value={String(input.maxWeightKg)}
              error={fieldErrors.maxWeightKg}
              options={weights.map((kg) => [String(kg), formatWeight(kg)])}
              onChange={(kg) => set({ maxWeightKg: Number(kg) })}
            />
            <FormField
              label="Locatie"
              required
              value={input.zone}
              error={fieldErrors.zone}
              onChange={(e) => set({ zone: e.target.value })}
            />
          </div>

          <div className={s.column}>
            <fieldset className={s.section}>
              <legend>Type buggy</legend>
              <p className={s.albumNote}>Vink alles aan waaronder deze buggy te vinden moet zijn in de filter “Type buggy”.</p>
              <div className={s.pills}>
                {categories.map(({ key, name }) => (
                  <Fragment key={key}>
                    <input
                      id={`category-${key}`}
                      className="visuallyHidden"
                      type="checkbox"
                      checked={input.categories.includes(key)}
                      onChange={(e) => toggleCategory(key, e.target.checked)}
                    />
                    <label htmlFor={`category-${key}`}>{name}</label>
                  </Fragment>
                ))}
              </div>
              <ErrorText className={s.fieldError}>{categoryError ?? fieldErrors.categories}</ErrorText>
            </fieldset>

            <fieldset className={s.section}>
              <legend>Past met</legend>
              {others.length === 0 ? (
                <p className={s.albumNote}>Nog geen andere buggy’s.</p>
              ) : (
                <>
                  <input
                    type="search"
                    className={s.checklistSearch}
                    aria-label="Zoek een buggy voor &quot;Past met&quot;"
                    placeholder="Zoek op naam, merk of code…"
                    value={compatibleQuery}
                    onChange={(e) => setCompatibleQuery(e.target.value)}
                  />
                  <div className={s.checklist}>
                    {shownOthers.length === 0 && <p className={s.albumNote}>Geen buggy gevonden.</p>}
                    {shownOthers.map((other) => (
                      <label key={other.id}>
                        <input
                          type="checkbox"
                          checked={input.compatibleWith.includes(other.id)}
                          onChange={(e) => toggleCompatible(other.id, e.target.checked)}
                        />
                        <span>
                          {describeBuggy(other)} <small>({other.code})</small>
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              )}
              <ErrorText className={s.fieldError}>{fieldErrors.compatibleWith}</ErrorText>
            </fieldset>

            <div className={s.field}>
              <label htmlFor="description">Omschrijving</label>
              <textarea
                id="description"
                rows={5}
                aria-invalid={fieldErrors.description ? true : undefined}
                aria-describedby={fieldErrors.description ? "description-error" : undefined}
                placeholder="Productomschrijving…"
                value={input.description}
                onChange={(e) => set({ description: e.target.value })}
              />
              <ErrorText className={s.fieldError} id="description-error">{fieldErrors.description}</ErrorText>
            </div>

            <ErrorText className={s.message}>{generalError}</ErrorText>
            <div className={s.status} role="status">
              {saved && !generalError && <p className={s.saved}>Opgeslagen.</p>}
            </div>

            <div className={s.actions}>
              <SubmitButton busy={saving} className={`btn ${s.action}`}>
                {mode === "add" ? "Creëer buggy" : "Buggy opslaan"}
              </SubmitButton>
              {mode === "edit" && buggy && (
                <button
                  className={`btn btnOutline ${s.action}`}
                  type="button"
                  onClick={() => navigate(`/admin/buggies/${buggy.id}/paspoort`)}
                >
                  Paspoort openen
                </button>
              )}
              {mode === "add" && (
                <button className={`btn btnOutline ${s.action}`} type="button" onClick={cancel}>
                  Annuleren
                </button>
              )}
              {isAdmin && mode === "edit" && buggy && (
                <button className={`btn btnOutline ${s.action}`} type="button" onClick={() => setConfirmingDelete(true)}>
                  Verwijderen
                </button>
              )}
            </div>
          </div>
        </form>

        {created && (
          <Modal title="Buggy aangemaakt" onClose={() => navigate(`/admin/buggies/${created.id}`)}>
            <p>
              {created.brand} {created.name} is toegevoegd met code <strong>{created.code}</strong>.
            </p>
            {failedUploads > 0 && (
              <p className={s.fieldError} role="alert">
                {failedUploads === 1 ? "1 foto kon" : `${failedUploads} foto's konden`} niet geüpload worden. Voeg ze toe via
                &quot;Buggy bewerken&quot;.
              </p>
            )}
            <div className={s.createdActions}>
              <button className="btn" type="button" autoFocus onClick={() => navigate(`/admin/buggies/${created.id}`)}>
                Buggy bewerken
              </button>
              <button className="btn btnOutline" type="button" onClick={() => navigate("/admin/buggies")}>
                Naar de lijst
              </button>
            </div>
          </Modal>
        )}
        {confirmingDelete && (
          <ConfirmDialog
            text="Weet je zeker dat je wilt doorgaan? Deze handeling kan niet ongedaan worden gemaakt en zal dit item definitief verwijderen."
            confirmLabel="Buggy verwijderen"
            onConfirm={() => void remove()}
            onCancel={() => setConfirmingDelete(false)}
          />
        )}
      </Container>
    </div>
  );
}

interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  options: [value: string, label: string][];
  onChange: (value: string) => void;
  error?: string;
  /** Label of an empty first option ("" = no value); omit to make a value required. */
  empty?: string;
}

function SelectField({ id, label, value, options, onChange, error, empty }: SelectFieldProps) {
  return (
    <div className={s.field}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
      <ErrorText className={s.fieldError} id={`${id}-error`}>{error}</ErrorText>
    </div>
  );
}

interface PhotoTileProps {
  src: string;
  alt: string;
  onDelete: () => void;
}

function PhotoTile({ src, alt, onDelete }: PhotoTileProps) {
  return (
    <>
      <img className={s.photo} src={assetUrl(src)} alt={alt} />
      <button type="button" className={s.photoDelete} aria-label={`Verwijder ${alt}`} onClick={onDelete}>
        ✕
      </button>
    </>
  );
}
