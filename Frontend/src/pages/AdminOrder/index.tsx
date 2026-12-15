import { useState, type SyntheticEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { eraseOrderData, getOrder, getOrderExport, updateOrderContact } from "@/api";
import type { OrderContactInput, OrderDetail } from "@/api/types";
import Container from "@/components/Container";
import ErrorPage from "@/components/ErrorPage";
import ErrorText from "@/components/ErrorText";
import FormField from "@/components/FormField";
import PageHeading from "@/components/PageHeading";
import SubmitButton from "@/components/SubmitButton";
import { useApi } from "@/hooks/useApi";
import { useConfirm } from "@/hooks/useConfirm";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { useRun } from "@/hooks/useRun";
import { useLeaveGuard } from "@/hooks/useUnsavedChanges";
import { saveJson } from "@/lib/download";
import { formatDateNl, formatEuros, formatPhone, toIsoDate } from "@/lib/format";
import { rentalStatusLabels } from "@/lib/labels";
import { contactChanges, contactOf, hasRunningRental } from "./contact";
import s from "./style.module.css";

const WORKSHOP = "/admin/werkplaats";

const day = (iso: string | null): string => (iso ? formatDateNl(iso) : "–");
/** An ISO time as its local day. */
const localDay = (iso: string): string => formatDateNl(toIsoDate(new Date(iso)));

/** Corrects the contact details; only what changed is sent. */
function ContactForm({ order, onSaved }: { order: OrderDetail; onSaved: (order: OrderDetail) => void }) {
  const [contact, setContact] = useState(() => contactOf(order));
  const [done, setDone] = useState<string | null>(null);
  const { saving, generalError, fieldErrors, submit } = useFormSubmit();
  const changes = contactChanges(order, contact);
  const dirty = Object.keys(changes).length > 0;
  const { dialog } = useLeaveGuard(dirty);

  const edit = (patch: OrderContactInput): void => {
    setContact((prev) => ({ ...prev, ...patch }));
    setDone(null);
  };

  const save = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setDone(null);
    await submit(async () => {
      const saved = await updateOrderContact(order.id, changes);
      setContact(contactOf(saved));
      onSaved(saved);
      setDone("De gegevens zijn opgeslagen.");
    });
  };

  return (
    <form className={`card ${s.section}`} onSubmit={(e) => void save(e)} aria-labelledby="bestelling-gegevens">
      {dialog}
      <h2 id="bestelling-gegevens">Gegevens van het gezin</h2>
      <div className={s.fields}>
        <FormField
          label="Contactnaam"
          name="contactName"
          autoComplete="off"
          required
          value={contact.contactName}
          error={fieldErrors.contactName}
          onChange={(e) => edit({ contactName: e.target.value })}
        />
        <FormField
          label="E-mail"
          name="email"
          type="email"
          autoComplete="off"
          required
          value={contact.email}
          error={fieldErrors.email}
          onChange={(e) => edit({ email: e.target.value })}
        />
        <FormField
          label="Telefoonnummer"
          name="phone"
          type="tel"
          autoComplete="off"
          inputMode="tel"
          maxLength={16}
          required
          value={contact.phone}
          error={fieldErrors.phone}
          onChange={(e) => edit({ phone: formatPhone(e.target.value) })}
        />
      </div>
      {/* A field already says what is wrong; the general "Ongeldige invoer" would only repeat it */}
      <ErrorText className={s.error}>
        {fieldErrors.contactName || fieldErrors.email || fieldErrors.phone ? null : generalError}
      </ErrorText>
      <p className={s.success} role="status">{done}</p>
      <div className={s.actions}>
        <SubmitButton busy={saving} disabled={!dirty}>Opslaan</SubmitButton>
      </div>
    </form>
  );
}

function OrderView({ id }: { id: number }) {
  const { data, errorKind, loading, retry } = useApi(() => getOrder(id), [id]);
  // What a correction or erasure made of it, so the page shows it without loading again
  const [changed, setChanged] = useState<OrderDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const { confirm, dialog } = useConfirm();
  const download = useRun();
  const erasure = useRun();
  const order = changed ?? data;

  if (errorKind === "notFound") {
    return (
      <ErrorPage
        kind="notFound"
        title="Bestelling niet gevonden"
        text="Deze bestelling bestaat niet (meer). Verhuringen worden 24 maanden na de terugkeer van de buggy verwijderd."
        homeTo={WORKSHOP}
        homeLabel="Naar werkplaats"
      />
    );
  }
  if (errorKind) return <ErrorPage kind={errorKind} onRetry={retry} homeTo={WORKSHOP} homeLabel="Naar werkplaats" />;

  if (loading || !order) {
    return (
      <Container>
        <PageHeading title="Bestelling" back />
        <p role="status">Bestelling laden…</p>
      </Container>
    );
  }

  const running = hasRunningRental(order);

  const save = (): Promise<void> =>
    download.run(async () => saveJson(await getOrderExport(id), `gegevens-bestelling-${id}.json`));

  const erase = async (): Promise<void> => {
    const ok = await confirm({
      text: `Naam, e-mailadres en telefoonnummer van ${order.contactName} wissen uit bestelling #${id}? Dit kan niet ongedaan gemaakt worden.`,
      confirmLabel: "Definitief wissen",
    });
    if (!ok) return;
    setBusy(true);
    await erasure.run(async () => {
      await eraseOrderData(id);
      setChanged({ ...order, contactName: "", email: "", phone: "", anonymisedAt: new Date().toISOString() });
    });
    setBusy(false);
  };

  return (
    <Container>
      {dialog}
      <PageHeading title={`Bestelling #${order.id}`} back>
        <p>Persoonsgegevens van het gezin bekijken, downloaden, verbeteren of wissen.</p>
      </PageHeading>
      <div className={s.page}>
        {order.anonymisedAt ? (
          <section className={`card ${s.section}`} aria-labelledby="bestelling-gegevens">
            <h2 id="bestelling-gegevens">Gegevens van het gezin</h2>
            <p role="status">
              De persoonsgegevens van deze bestelling zijn gewist op {localDay(order.anonymisedAt)}. De verhuringen
              blijven bewaard, zonder naam, e-mailadres of telefoonnummer.
            </p>
          </section>
        ) : (
          <ContactForm order={order} onSaved={setChanged} />
        )}

        <section className={`card ${s.section}`} aria-labelledby="bestelling-verhuringen">
          <h2 id="bestelling-verhuringen">Bestelling</h2>
          <dl className={s.meta}>
            <dt>Geplaatst op</dt>
            <dd>{localDay(order.createdAt)}</dd>
            <dt>Vrijwilliger</dt>
            <dd>{order.volunteer?.name ?? "–"}</dd>
            <dt>Babytheek</dt>
            <dd>{order.babytheek ?? "–"}</dd>
          </dl>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th scope="col">Buggy</th>
                  <th scope="col">Periode</th>
                  <th scope="col">Status</th>
                  <th scope="col">Terug op</th>
                  <th scope="col">Prijs</th>
                </tr>
              </thead>
              <tbody>
                {order.rentals.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link to={`/admin/buggies/${r.buggy.id}`}>{r.buggy.name}</Link>
                      <div>{r.buggy.code}</div>
                    </td>
                    <td>{day(r.startDate)} – {day(r.endDate)}</td>
                    <td>{rentalStatusLabels[r.status]}</td>
                    <td>{day(r.returnedAt)}</td>
                    <td>{r.price === null ? "–" : formatEuros(r.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={`card ${s.section}`} aria-labelledby="bestelling-privacy">
          <h2 id="bestelling-privacy">Privacyverzoek</h2>
          <p>
            Vraagt het gezin welke gegevens we bijhouden? Download ze als bestand. Heeft het gezin meerdere bestellingen,
            behandel ze dan elk apart.
          </p>
          <ErrorText className={s.error}>{download.error}</ErrorText>
          {!order.anonymisedAt && running && (
            <p id="bestelling-wissen-uitleg">
              Wissen kan pas als elke verhuur van deze bestelling afgerond of geannuleerd is.
            </p>
          )}
          <ErrorText className={s.error}>{erasure.error}</ErrorText>
          <div className={s.actions}>
            <button className="btn" type="button" onClick={() => void save()}>Gegevens downloaden</button>
            {!order.anonymisedAt && (
              <button
                className="btn btnOutline"
                type="button"
                disabled={busy || running}
                aria-describedby={running ? "bestelling-wissen-uitleg" : undefined}
                onClick={() => void erase()}
              >
                Persoonsgegevens wissen
              </button>
            )}
          </div>
        </section>
      </div>
    </Container>
  );
}

/** One order for an admin answering a family's GDPR request (art. 15-17): view, download, correct, erase. */
export default function AdminOrder() {
  const id = Number(useParams().id);
  return <OrderView key={id} id={id} />;
}
