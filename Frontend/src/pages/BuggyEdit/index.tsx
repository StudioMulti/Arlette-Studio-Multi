import { useParams } from "react-router-dom";
import { getBuggies, getBuggy } from "@/api";
import BackButton from "@/components/BackButton";
import BuggyForm from "@/components/BuggyForm";
import Container from "@/components/Container";
import ErrorPage from "@/components/ErrorPage";
import { useApi } from "@/hooks/useApi";
import s from "./style.module.css";

/** EditBuggy — BuggyForm in edit mode, prefilled with the loaded buggy. */
export default function BuggyEdit() {
  const { id } = useParams();
  const buggyId = Number(id);

  const { data: buggy, errorKind, loading, retry } = useApi(
    () => getBuggy(buggyId),
    [buggyId],
  );
  const { data: allBuggies, retry: reloadAllBuggies } = useApi(() => getBuggies({ all: true }), []);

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

  if (loading || !buggy) {
    return (
      <div>
        <Container>
          <BackButton label="Terug" />
          <p className={s.message}>Buggy laden…</p>
        </Container>
      </div>
    );
  }

  return <BuggyForm mode="edit" buggy={buggy} allBuggies={allBuggies ?? []} onSaved={reloadAllBuggies} />;
}
