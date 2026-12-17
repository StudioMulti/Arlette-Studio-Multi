import { useState } from "react";
import { Link } from "react-router-dom";
import { getCustomer, getCustomers } from "@/api";
import type { Customer } from "@/api/types";
import AdminList from "@/components/AdminList";
import Container from "@/components/Container";
import PageHeading from "@/components/PageHeading";
import { useApi } from "@/hooks/useApi";
import { useRun } from "@/hooks/useRun";
import { customerSheets, matchesCustomer } from "@/lib/customerExport";
import { saveExcel } from "@/lib/excel";
import { formatPhone } from "@/lib/format";
import s from "./style.module.css";

/** "Gezinnen" (admin only): every family that ordered, each with an Excel export of its data. */
export default function AdminCustomers() {
  const { data, error, loading } = useApi(() => getCustomers(), []);
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState<number | null>(null);
  const download = useRun();
  const customers = data?.filter((c) => matchesCustomer(c, search)) ?? [];

  const exportOne = async ({ id }: Customer): Promise<void> => {
    setExporting(id);
    await download.run(async () => saveExcel(customerSheets(await getCustomer(id)), `gegevens-gezin-${id}.xlsx`));
    setExporting(null);
  };

  return (
    <Container>
      <PageHeading title="Gezinnen" back>
        <p>Bestellingen met hetzelfde e-mailadres staan samen. Gewiste gezinnen staan hier niet meer.</p>
      </PageHeading>

      <AdminList
        className={s.list}
        title="Alle gezinnen"
        toolbar={
          <input
            className={s.search}
            type="search"
            aria-label="Gezinnen opzoeken"
            placeholder="Zoek op naam, e-mail of telefoon"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
        loading={loading}
        error={error ?? download.error}
        emptyText={data && customers.length === 0 ? (data.length ? "Geen gezinnen gevonden." : "Nog geen gezinnen.") : null}
      >
        {customers.map((c) => (
          <article key={c.id} className={`rowCard ${s.row}`}>
            <div className={s.info}>
              <h3>{c.contactName}</h3>
              <p>{[c.email, formatPhone(c.phone)].filter(Boolean).join(" · ")}</p>
              {c.otherNames.length > 0 && (
                <p className={s.warning}>
                  Ook besteld als {c.otherNames.join(", ")}. De export bevat ook die gegevens: kijk dit na voor je ze doorgeeft.
                </p>
              )}
              <p>
                {c.orderIds.map((id) => (
                  <Link key={id} className={s.order} to={`/admin/bestellingen/${id}`}>Bestelling #{id}</Link>
                ))}
              </p>
            </div>
            <button
              className={`btn ${s.export}`}
              type="button"
              disabled={exporting !== null}
              aria-label={`Gegevens van ${c.contactName} exporteren naar Excel`}
              onClick={() => void exportOne(c)}
            >
              {exporting === c.id ? "Exporteren…" : "Exporteren"}
            </button>
          </article>
        ))}
      </AdminList>
    </Container>
  );
}
