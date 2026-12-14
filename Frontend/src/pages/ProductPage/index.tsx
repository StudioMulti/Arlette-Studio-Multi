import {Link, useParams} from "react-router-dom";
import {getBuggy, getCompatibleBuggies, getFeatures, getRelatedBuggies, getSettings} from "@/api";
import type {Buggy, Feature, Settings} from "@/api/types";
import BuggyCard from "@/components/BuggyCard";
import BuggyFrame from "@/components/BuggyFrame";
import BackButton from "@/components/BackButton";
import ErrorPage from "@/components/ErrorPage";
import {ApiError} from "@/api/client";
import Container from "@/components/Container";
import ImageAlbum from "@/components/ImageAlbum";
import {Accordion, Promises} from "./InfoSections";
import {PeriodPanel} from "./RentalForm";
import {useRentalForm} from "./useRentalForm";
import {useApi} from "@/hooks/useApi";
import {monthlyFromLabel} from "@/lib/rental";
import {
    buggySpecs,
    publicStatusLabels,
    statusChipClass,
    typeLabel,
} from "@/lib/labels";
import s from "./style.module.css";

export default function ProductPage() {
    const {id} = useParams();
    const buggyId = Number(id);
    const valid = Number.isInteger(buggyId) && buggyId > 0;

    const {data: buggy, errorKind, loading, retry} = useApi(
        () =>
            valid
                ? getBuggy(buggyId)
                : Promise.reject(new ApiError(404, "NOT_FOUND", "Buggy niet gevonden")),
        [buggyId, valid],
    );
    const {data: related} = useApi(
        () => (valid ? getRelatedBuggies(buggyId) : Promise.resolve([])),
        [buggyId, valid],
    );
    const {data: compatible} = useApi(
        () => (valid ? getCompatibleBuggies(buggyId) : Promise.resolve([])),
        [buggyId, valid],
    );
    const {data: settings} = useApi(getSettings, []);
    const {data: features} = useApi(getFeatures, []);

    if (errorKind === "notFound") {
        return (
            <ErrorPage
                kind="notFound"
                title="Buggy niet gevonden"
                text="Deze buggy bestaat niet (meer) of is uit de catalogus gehaald."
                homeTo="/catalogus"
                homeLabel="Naar catalogus"
            />
        );
    }
    if (errorKind) return <ErrorPage kind={errorKind} onRetry={retry} homeTo="/catalogus" homeLabel="Naar catalogus"/>;

    if (loading || !buggy) {
        return (
            <Container>
                <BackButton label="Terug" />
                <p className={s.message} role="status">Buggy laden…</p>
            </Container>
        );
    }

    return (
        <BuggyDetail
            key={buggy.id}
            buggy={buggy}
            settings={settings}
            features={features}
            compatible={compatible}
            related={related}
        />
    );
}

interface DetailProps {
    buggy: Buggy;
    settings: Settings | null;
    features: Feature[] | null;
    compatible: Buggy[] | null;
    related: Buggy[] | null;
}

function BuggyDetail({buggy, settings, compatible, related}: DetailProps) {
    const bufferDays = settings?.bufferDays ?? 0;
    // Used by the commented-out "Kenmerken Buggy" block below; add `features` back to the props above when re-enabling.
    // const buggyFeatures = features?.filter((feature) => buggy.features.includes(feature.id)) ?? [];
    const form = useRentalForm(buggy, settings);

    // The page's <main> comes from AppShell (App.tsx)
    return (
        <>
            <Container>
                <div className={s.back}>
                    <BackButton label="Terug" />
                </div>

                <div className={s.layout}>
                    <header className={s.title}>
                        <h1>{buggy.name}</h1>
                        <p>{[buggy.brand, buggy.model].filter(Boolean).join(" ")}</p>
                        {buggy.status !== "beschikbaar" && (
                            <span className={`chip ${statusChipClass[buggy.status]}`}>
                                {publicStatusLabels[buggy.status]}
                            </span>
                        )}
                    </header>

                    <section className={s.details} aria-label={`${buggy.name} foto’s`}>
                        <BuggyFrame src={buggy.images[0]} alt={buggy.name}/>
                        {buggy.images.length > 1 && <ImageAlbum images={buggy.images.slice(1)} alt={buggy.name}/>}
                    </section>

                    <section className={s.info} aria-label={`${buggy.name} details`}>
                        {buggy.pricePerDay !== undefined && buggy.pricePerDay > 0 && (
                            <p className={s.price}>{monthlyFromLabel(buggy.pricePerDay)}</p>
                        )}
                        <Accordion title="Specificaties">
                            <dl className={s.specs}>
                                {buggySpecs(buggy).map(([label, value]) => (
                                    <div key={label}>
                                        <dt>{label}:</dt>
                                        <dd>{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </Accordion>
                        <Accordion title="Omschrijving">
                            {buggy.description && <p className={s.description}>{buggy.description}</p>}
                            {compatible && compatible.length > 0 && (
                                <section className={s.features}>
                                    <h3>Past met</h3>
                                    <ul>
                                        {compatible.map((other) => (
                                            <li key={other.id}>
                                                <Link to={`/buggy/${other.id}`}>
                                                    {other.name} ({typeLabel(other.type).toLowerCase()})
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            )}
                            <p className={s.excluded} role="note">
                                <strong>Niet inbegrepen:</strong> accessoires en adapters
                            </p>
                        </Accordion>
                        <Promises/>
                        {/* TODO: re-enable "Kenmerken Buggy" once the design is confirmed (built to the December 2026 design). */}
                        {/*{buggyFeatures.length > 0 && (*/}
                        {/*    <section className={s.features}>*/}
                        {/*        <h2>Kenmerken Buggy</h2>*/}
                        {/*        <ul>*/}
                        {/*            {buggyFeatures.map((feature) => (*/}
                        {/*                <li key={feature.id}>{feature.label}</li>*/}
                        {/*            ))}*/}
                        {/*        </ul>*/}
                        {/*    </section>*/}
                        {/*)}*/}
                    </section>

                    <section className={s.rental} aria-label="Huurperiode kiezen">
                        {settings ? (
                            <PeriodPanel form={form} bufferDays={bufferDays}/>
                        ) : (
                            <p className={s.message} role="status">Instellingen laden…</p>
                        )}
                    </section>
                </div>
            </Container>

            {related && related.length > 0 && (
                <section className={s.related} aria-label="Zie ook">
                    <Container>
                        <h2>Zie ook</h2>
                        <div className="cardGrid">
                            {related.map((other) => <BuggyCard key={other.id} buggy={other}/>)}
                        </div>
                    </Container>
                </section>
            )}
        </>
    );
}
