import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { match } from "@/api";
import BuggyCard from "@/components/BuggyCard";
import BackButton from "@/components/BackButton";
import Container from "@/components/Container";
import ErrorText from "@/components/ErrorText";
import { useApi } from "@/hooks/useApi";
import s from "./style.module.css";

export default function MatchResult() {
  const [params] = useSearchParams();
  const features = useMemo(
    () => (params.get("features")?.split(",").map(Number).filter((id) => id > 0) ?? []),
    [params],
  );
  const featuresKey = features.join(",");

  const { data, error, loading } = useApi(() => match(features), [featuresKey]);

  return (
      <Container>
        <BackButton label="Terug" />
        <h1>Uw persoonlijke match</h1>

        <ErrorText>{error}</ErrorText>
        {loading && <p role="status">Match zoeken…</p>}

        {data && !data.match && (
          <p className={s.empty}>
            We vonden helaas geen buggy die past bij uw noden. Pas uw selectie gerust aan.
          </p>
        )}

        {data?.match && (
          <>
            <h2 className="visuallyHidden">Beste match</h2>
            <div className={s.matchRow}>
              <BuggyCard buggy={data.match} />
            </div>

            {data.alsoSee.length > 0 && (
              <section className={s.also} aria-label="Bekijk ook">
                <h2>Bekijk ook</h2>
                <div className="cardGrid">
                  {data.alsoSee.map((buggy) => <BuggyCard key={buggy.id} buggy={buggy} />)}
                </div>
              </section>
            )}
          </>
        )}
      </Container>
  );
}
