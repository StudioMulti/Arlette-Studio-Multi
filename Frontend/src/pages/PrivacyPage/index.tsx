import {Link} from "react-router-dom";
import BackButton from "@/components/BackButton";
import Container from "@/components/Container";
import Footer from "@/components/Footer";
import {organisation, organisationLabel} from "@/lib/organisation";
import s from "./style.module.css";

// Public privacy statement (GDPR art. 13). Keep it in step with what the app
// really stores: see "Open issues (GDPR / AVG)" in TASKS.md.

/** A detail from organisation.ts, or a visible placeholder while it is empty. */
function Fill({value}: { value: string }) {
    return value ? <>{value}</> : <mark className={s.todo}>nog in te vullen</mark>;
}

export default function PrivacyPage() {
    // Back goes to the previous page in the app. Opened in a new tab (the cart links
    // here with target="_blank") there is no app history, so fall back to start.

    return (
        <div className={s.page}>
            <header className={s.top}>
                <Container>
                    <Link to="/" aria-label="Arlette — naar start">
                        <img src="/assets/logo_small.svg" alt="Arlette-logo"/>
                    </Link>
                </Container>
            </header>

            <main id="main" className={s.main}>
                <Container>
                    <article className={s.article}>
                        <div className={s.back}>
                            <BackButton label="Terug" />
                        </div>
                        <h1>Privacyverklaring</h1>
                        <p className={s.lead}>
                            Via deze website leent {organisationLabel()} buggy’s uit aan gezinnen. Hier lees je welke
                            persoonsgegevens we daarvoor bijhouden, waarom, hoe lang, en welke rechten je hebt. Werk je
                            zelf met de website, dan vind je onderaan een apart deel voor medewerkers.
                        </p>

                        <h2>Wie is verantwoordelijk?</h2>
                        <p>
                            Verantwoordelijk is {organisationLabel()}, <Fill value={organisation.address}/>, ondernemingsnummer{" "}
                            <Fill value={organisation.companyNumber}/> (<Fill value={organisation.rpr}/>). Vragen over
                            je gegevens stuur je naar{" "}
                            {organisation.email
                                ? <a href={`mailto:${organisation.email}`}>{organisation.email}</a>
                                : <Fill value=""/>}
                            .
                        </p>

                        <h2>Welke gegevens houden we bij?</h2>
                        <p>
                            Je naam, e-mailadres en telefoonnummer, welke buggy je leent, de periode en de prijs. Een
                            vrijwilliger of beheerder vult dit samen met jou in. Tot de reservatie geplaatst is, staan
                            deze gegevens ook tijdelijk in de browser van die persoon; ze worden daar gewist zodra de
                            reservatie geplaatst is of die persoon uitlogt.
                        </p>

                        <h2>Waarvoor en op welke basis?</h2>
                        <p>
                            Om je reservatie op te volgen: weten wie welke buggy heeft, wanneer die terug moet en je
                            kunnen contacteren als er iets is. Basis: de uitleenovereenkomst met jou (art. 6.1.b AVG).
                        </p>
                        <p>We gebruiken je gegevens niet voor reclame en verkopen ze niet.</p>

                        <h2>Wie krijgt je gegevens?</h2>
                        <ul>
                            <li><strong>Beheerders</strong> zien alle gegevens van je reservatie.</li>
                            <li>
                                <strong>Technici</strong>, die de buggy’s klaarmaken en nakijken, zien je naam en
                                telefoonnummer, welke buggy je leent en de periode, maar niet je e-mailadres of de prijs.
                            </li>
                            <li>
                                <strong>De vrijwilliger</strong> die je reservatie invult, ziet wat je dan opgeeft. Een
                                geplaatste reservatie kan een vrijwilliger niet meer opzoeken op de website.
                            </li>
                            <li>
                                <strong>De babytheek van je vrijwilliger</strong> krijgt e-mails over je reservatie, met
                                je naam, contactgegevens en welke buggy je leent.
                            </li>
                        </ul>
                        <p>
                            De website draait bij een hostingbedrijf dat de gegevens binnen de Europese Economische
                            Ruimte (EER) voor ons bewaart (verwerker): <Fill value={organisation.host}/>. Via diezelfde
                            verwerker sturen we e-mails over je reservatie (bevestiging, ophalen, terugbrengen,
                            annulering) naar jou, naar Arlette en naar de babytheek. We geven je gegevens aan niemand
                            anders door en gebruiken geen geautomatiseerde besluitvorming.
                        </p>

                        <h2>Hoe lang bewaren we ze?</h2>
                        <p>Gegevens van een reservatie: <Fill value={organisation.retention}/>.</p>

                        <h2>Cookies en tracking</h2>
                        <p>
                            Als je deze pagina leest zonder in te loggen, plaatsen we geen cookies. We gebruiken geen
                            analytics, geen advertentiecookies en laden niets van andere websites (ook geen
                            lettertypes).
                        </p>

                        <h2>Je rechten</h2>
                        <p>
                            Je mag vragen welke gegevens we over jou hebben, er een kopie van krijgen in een gangbaar
                            formaat, ze laten verbeteren of verwijderen, de verwerking laten beperken of er bezwaar
                            tegen maken. Stuur je vraag naar het e-mailadres hierboven; we antwoorden binnen een maand.
                        </p>
                        <p>
                            Vraag je om je gegevens te verwijderen, dan halen we je naam, e-mailadres en telefoonnummer
                            weg. Welke buggy wanneer uitgeleend was, blijft bewaard, maar zonder je contactgegevens.
                            Verwijderen kan pas als alle buggy’s van je reservatie terug en afgehandeld zijn, of als de
                            reservatie geannuleerd is. E-mails die al verstuurd zijn, kunnen we niet terughalen.
                        </p>
                        <p>
                            Ben je niet tevreden, dan kun je een klacht indienen bij de Gegevensbeschermingsautoriteit,
                            Drukpersstraat 35, 1000 Brussel, <a
                            href="https://www.gegevensbeschermingsautoriteit.be">gegevensbeschermingsautoriteit.be</a>.
                        </p>

                        <h2>Beveiliging</h2>
                        <p>
                            De website werkt alleen over een versleutelde verbinding, wachtwoorden worden versleuteld
                            opgeslagen en alleen ingelogde beheerders en technici kunnen geplaatste reservaties
                            bekijken.
                        </p>

                        <section className={s.staff} aria-labelledby="medewerkers">
                            <h2 id="medewerkers">Voor medewerkers (vrijwilligers, technici en beheerders)</h2>
                            <p>
                                Dit deel gaat over je eigen gegevens als je inlogt op de website. Wie verantwoordelijk
                                is, het hostingbedrijf, de beveiliging en waar je een klacht indient, lees je hierboven.
                            </p>

                            <h3>Welke gegevens houden we bij?</h3>
                            <ul>
                                <li>
                                    <strong>Vrijwilligers</strong>: voornaam, achternaam, gemeente, je babytheek, je
                                    inlogcode en een profielfoto (als die is toegevoegd).
                                </li>
                                <li>
                                    <strong>Technici en beheerders</strong>: voornaam, achternaam, e-mailadres, een
                                    versleuteld wachtwoord en een profielfoto (als je die toevoegt).
                                </li>
                                <li>
                                    <strong>Wie een reservatie plaatst</strong>: we bewaren bij de reservatie dat je ze
                                    geplaatst hebt.
                                </li>
                            </ul>

                            <h3>Inloggen en wachtwoord vergeten</h3>
                            <p>
                                Vrijwilligers loggen in met een code van 6 cijfers. Beheerders kunnen die code lezen,
                                om ze aan jou te bezorgen.
                            </p>
                            <p>
                                Technici en beheerders loggen in met hun e-mailadres en wachtwoord. Ben je je wachtwoord
                                vergeten, dan sturen we op jouw vraag een e-mail met een link die 1 uur geldig is en één
                                keer werkt. Van die link bewaren we alleen een versleutelde controlecode, die na 1 uur
                                vervalt en daarna automatisch gewist wordt.
                            </p>

                            <h3>Waarvoor en op welke basis?</h3>
                            <p>
                                Om je te laten inloggen en bij te houden wie een reservatie plaatste. Basis: ons
                                gerechtvaardigd belang om de werking te organiseren (art. 6.1.f AVG).
                            </p>

                            <h3>Wie ziet je gegevens?</h3>
                            <p>
                                Beheerders zien de accounts. Je profielfoto is alleen zichtbaar voor jezelf en voor
                                beheerders. Plaats je een reservatie, dan staat je naam in de e-mails daarover naar het
                                gezin, de babytheek en Arlette.
                            </p>

                            <h3>Hoe lang bewaren we ze?</h3>
                            <p>
                                Tot een beheerder je account verwijdert; je foto wordt dan mee verwijderd. Reservaties
                                die je plaatste blijven bestaan, maar zijn dan niet meer aan jou gekoppeld. Je naam blijft
                                wel staan in e-mails die al verstuurd zijn.
                            </p>

                            <h3>Cookies en lokale opslag</h3>
                            <ul>
                                <li>
                                    <strong>Cookie <code>sid</code></strong>: houdt je ingelogd. Die blijft maximaal 7
                                    dagen geldig en wordt gewist als je uitlogt.
                                </li>
                                <li>
                                    <strong>Winkelwagen</strong>: je browser bewaart tijdelijk de reservatie die je aan
                                    het invullen bent (lokale opslag), met de contactgegevens van het gezin, tot die
                                    geplaatst is of je uitlogt. Log daarom altijd uit, zeker op een gedeelde computer.
                                </li>
                                <li>
                                    <strong>Weergave</strong>: je browser onthoudt je filters tot je het tabblad sluit,
                                    en of je buggy’s als lijst of als raster bekijkt. Daar staan geen gegevens van
                                    gezinnen in.
                                </li>
                            </ul>
                            <p>
                                De cookie en de winkelwagen zijn nodig om de website te laten werken, dus we vragen er
                                geen toestemming voor.
                            </p>

                            <h3>Je rechten</h3>
                            <p>
                                Je hebt dezelfde rechten als hierboven. Je naam en profielfoto pas je zelf aan in je
                                account; technici en beheerders ook hun e-mailadres en wachtwoord. Voor al de rest
                                stuur je een e-mail naar het adres hierboven.
                            </p>
                        </section>

                        <p className={s.updated}>Laatst bijgewerkt: december 2026.</p>
                    </article>
                </Container>
            </main>

            <Footer/>
        </div>
    );
}
