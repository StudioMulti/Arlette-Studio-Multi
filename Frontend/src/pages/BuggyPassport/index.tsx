import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { getBuggy, getBuggyTypes } from "@/api";
import BackButton from "@/components/BackButton";
import Container from "@/components/Container";
import ErrorPage from "@/components/ErrorPage";
import { useApi } from "@/hooks/useApi";
import { PASSPORT_GRADES, passportSheet } from "@/lib/passport";
import s from "./style.module.css";

const Box = () => <span className={s.box} aria-hidden="true" />;

/**
 * Buggy passport: the inspection sheet for the buggy's type, shown as an A4 page.
 * "Printen" opens the browser's print dialog; print CSS keeps only the sheet.
 * The checklist comes from the type list (admin-edited); if that list fails to
 * load the sheet falls back to the built-in default instead of blocking the print.
 */
export default function BuggyPassport() {
  const { id } = useParams();
  const buggyId = Number(id);
  const { data: buggy, errorKind, loading, retry } = useApi(() => getBuggy(buggyId), [buggyId]);
  const { data: types, loading: typesLoading } = useApi(getBuggyTypes, []);

  // Tab title doubles as the file name when saving the print as PDF.
  useEffect(() => {
    if (!buggy) return;
    const prev = document.title;
    document.title = `Paspoort ${buggy.code}`;
    return () => { document.title = prev; };
  }, [buggy]);

  if (errorKind === "notFound") {
    return (
      <ErrorPage
        kind="notFound"
        title="Buggy niet gevonden"
        text="Deze buggy bestaat niet (meer). Misschien is hij verwijderd."
        homeTo="/admin/buggies"
        homeLabel="Naar buggy’s"
      />
    );
  }
  if (errorKind) return <ErrorPage kind={errorKind} onRetry={retry} homeTo="/admin/buggies" homeLabel="Naar buggy’s" />;

  if (loading || typesLoading || !buggy) {
    return (
      <Container>
        <BackButton label="Terug" />
        <p className={s.message}>Paspoort laden…</p>
      </Container>
    );
  }

  const sheet = passportSheet(buggy.type, types ?? []);

  return (
    <Container>
      <div className={s.toolbar}>
        <BackButton label="Terug" />
        <button className="btn" type="button" onClick={() => window.print()}>
          Printen
        </button>
      </div>

      <article className={s.sheet} aria-label={`Paspoort ${buggy.code}`}>
        <h1 className={s.title}>Buggy {buggy.code}</h1>
        <p className={s.subtitle}>{sheet.subtitle}</p>

        <table className={s.info}>
          <tbody>
            <tr>
              <th scope="row">Merk</th>
              <td>{buggy.brand}</td>
              <th scope="row">Model</th>
              <td>{buggy.model}</td>
            </tr>
            <tr>
              <th scope="row">Vrijwilliger</th>
              <td />
              <th scope="row">Datum</th>
              <td />
            </tr>
          </tbody>
        </table>

        <table className={s.checklist}>
          <colgroup>
            <col className={s.colPart} />
            {PASSPORT_GRADES.map((g) => <col key={g} className={s.colGrade} />)}
            <col className={s.colFlag} />
            <col className={s.colFlag} />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" rowSpan={2} className={s.left}>Onderdeel</th>
              <th scope="colgroup" colSpan={PASSPORT_GRADES.length}>Kwaliteit</th>
              <th scope="col" rowSpan={2}>Ontbreekt</th>
              <th scope="col" rowSpan={2}>n.v.t.</th>
              <th scope="col" rowSpan={2} className={s.left}>Opmerking/todo</th>
            </tr>
            <tr>
              {PASSPORT_GRADES.map((g) => <th key={g} scope="col">{g}</th>)}
            </tr>
          </thead>
          <tbody>
            {sheet.parts.map((part) => (
              <tr key={part}>
                <td className={s.part}>{part}</td>
                {PASSPORT_GRADES.map((g) => <td key={g}><Box /></td>)}
                <td><Box /></td>
                <td><Box /></td>
                <td />
              </tr>
            ))}
          </tbody>
        </table>

        <p className={s.overall}>
          <strong>Algemene staat:</strong>
          {PASSPORT_GRADES.map((g) => (
            <span key={g} className={s.grade}><Box /> {g}</span>
          ))}
        </p>
      </article>
    </Container>
  );
}
