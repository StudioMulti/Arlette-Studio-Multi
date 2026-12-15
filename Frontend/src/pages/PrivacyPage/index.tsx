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
                            Via deze website leent {organisationLabel()} buggy’s uit aan gezinnen. Hier leest u welke
                            persoonsgegevens we daarvoor bijhouden, waarom, hoe lang, en welke rechten u hebt. Werkt u
                            zelf met de website, dan vindt u onderaan een apart deel voor medewerkers.
                        </p>

                        <h2>Wie is verantwoordelijk?</h2>
                        <p>
                            Verantwoordelijk is {organisationLabel()}, <Fill value={organisation.address}/>, ondernemingsnummer{" "}
                            <Fill value={organisation.companyNumber}/> (<Fill value={organisation.rpr}/>). Vragen over
                            uw gegevens stuurt u naar{" "}
                            {organisation.email
                                ? <a href={`mailto:${organisation.email}`}>{organisation.email}</a>
                                : <Fill value=""/>}
                            .
                        </p>

                        <h2>Welke gegevens houden we bij?</h2>
                        <p>
                            Uw naam, e-mailadres en telefoonnummer, welke buggy u leent, de periode en de prijs. Een
                            vrijwilliger of beheerder vult dit samen met u in. Tot de reservatie geplaatst is, staan
                            deze gegevens ook tijdelijk in de browser van die persoon; ze worden daar gewist zodra de
                            reservatie geplaatst is of die persoon uitlogt.
                        </p>

                        <h2>Waarvoor en op welke basis?</h2>
                        <p>
                            Om uw reservatie op te volgen: weten wie welke buggy heeft, wanneer die terug moet en u
                            kunnen contacteren als er iets is. Basis: de uitleenovereenkomst met u (art. 6.1.b AVG).
                        </p>
                        <p>We gebruiken uw gegevens niet voor reclame en verkopen ze niet.</p>

                        <h2>Wie krijgt uw gegevens?</h2>
                        <ul>
                            <li><strong>Beheerders</strong> zien alle gegevens van uw reservatie.</li>
                            <li>
                                <strong>Technici</strong>, die de buggy’s klaarmaken en nakijken, zien uw naam en
                                telefoonnummer, welke buggy u leent en de periode, maar niet uw e-mailadres of de prijs.
                            </li>
                            <li>
                                <strong>De vrijwilliger</strong> die uw reservatie invult, ziet wat u dan opgeeft. Een
                                geplaatste reservatie kan een vrijwilliger niet meer opzoeken op de website.
                            </li>
                            <li>
                                <strong>De babytheek van uw vrijwilliger</strong> krijgt e-mails over uw reservatie, met
                                uw naam, contactgegevens en welke buggy u leent.
                            </li>
                        </ul>
                        <p>
                            De website draait bij een hostingbedrijf dat de gegevens binnen de Europese Economische
                            Ruimte (EER) voor ons bewaart (verwerker): <Fill value={organisation.host}/>. Via diezelfde
                            verwerker sturen we e-mails over uw reservatie (bevestiging, ophalen, terugbrengen,
                            annulering) naar u, naar Arlette en naar de babytheek. We geven uw gegevens aan niemand
                            anders door en gebruiken geen geautomatiseerde besluitvorming.
                        </p>

                        <h2>Hoe lang bewaren we ze?</h2>
                        <p>Gegevens van een reservatie: <Fill value={organisation.retention}/>.</p>

                        <h2>Cookies en tracking</h2>
                        <p>
                            Als u deze pagina leest zonder in te loggen, plaatsen we geen cookies. We gebruiken geen
                            analytics, geen advertentiecookies en laden niets van andere websites (ook geen
                            lettertypes).
                        </p>

                        <h2>Uw rechten</h2>
                        <p>
                            U mag vragen welke gegevens we over u hebben, er een kopie van krijgen in een gangbaar
                            formaat, ze laten verbeteren of verwijderen, de verwerking laten beperken of er bezwaar
                            tegen maken. Stuur uw vraag naar het e-mailadres hierboven; we antwoorden binnen een maand.
                        </p>
                        <p>
                            Vraagt u om uw gegevens te verwijderen, dan halen we uw naam, e-mailadres en telefoonnummer
                            weg. Welke buggy wanneer uitgeleend was, blijft bewaard, maar zonder uw contactgegevens.
                            Verwijderen kan pas als alle buggy’s van uw reservatie terug en afgehandeld zijn, of als de
                            reservatie geannuleerd is. E-mails die al verstuurd zijn, kunnen we niet terughalen.
                        </p>
                        <p>
                            Bent u niet tevreden, dan kunt u een klacht indienen bij de Gegevensbeschermingsautoriteit,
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
                                Dit deel gaat over uw eigen gegevens als u inlogt op de website. Wie verantwoordelijk
                                is, het hostingbedrijf, de beveiliging en waar u een klacht indient, leest u hierboven.
                            </p>

                            <h3>Welke gegevens houden we bij?</h3>
                            <ul>
                                <li>
                                    <strong>Vrijwilligers</strong>: voornaam, achternaam, gemeente, uw babytheek, uw
                                    inlogcode en een profielfoto (als die is toegevoegd).
                                </li>
                                <li>
                                    <strong>Technici en beheerders</strong>: voornaam, achternaam, e-mailadres, een
                                    versleuteld wachtwoord en een profielfoto (als u die toevoegt).
                                </li>
                                <li>
                                    <strong>Wie een reservatie plaatst</strong>: we bewaren bij de reservatie dat u ze
                                    geplaatst hebt.
                                </li>
                            </ul>

                            <h3>Inloggen en wachtwoord vergeten</h3>
                            <p>
                                Vrijwilligers loggen in met een code van 6 cijfers. Beheerders kunnen die code lezen,
                                om ze aan u te bezorgen.
                            </p>
                            <p>
                                Technici en beheerders loggen in met hun e-mailadres en wachtwoord. Bent u uw wachtwoord
                                vergeten, dan sturen we op uw vraag een e-mail met een link die 1 uur geldig is en één
                                keer werkt. Van die link bewaren we alleen een versleutelde controlecode, die na 1 uur
                                vervalt en daarna automatisch gewist wordt.
                            </p>

                            <h3>Waarvoor en op welke basis?</h3>
                            <p>
                                Om u te laten inloggen en bij te houden wie een reservatie plaatste. Basis: ons
                                gerechtvaardigd belang om de werking te organiseren (art. 6.1.f AVG).
                            </p>

                            <h3>Wie ziet uw gegevens?</h3>
                            <p>
                                Beheerders zien de accounts. Uw profielfoto is alleen zichtbaar voor uzelf en voor
                                beheerders. Plaatst u een reservatie, dan staat uw naam in de e-mails daarover naar het
                                gezin, de babytheek en Arlette.
                            </p>

                            <h3>Hoe lang bewaren we ze?</h3>
                            <p>
                                Tot een beheerder uw account verwijdert; uw foto wordt dan mee verwijderd. Reservaties
                                die u plaatste blijven bestaan, maar zijn dan niet meer aan u gekoppeld. Uw naam blijft
                                wel staan in e-mails die al verstuurd zijn.
                            </p>

                            <h3>Cookies en lokale opslag</h3>
                            <ul>
                                <li>
                                    <strong>Cookie <code>sid</code></strong>: houdt u ingelogd. Die blijft maximaal 7
                                    dagen geldig en wordt gewist als u uitlogt.
                                </li>
                                <li>
                                    <strong>Winkelwagen</strong>: uw browser bewaart tijdelijk de reservatie die u aan
                                    het invullen bent (lokale opslag), met de contactgegevens van het gezin, tot die
                                    geplaatst is of u uitlogt. Log daarom altijd uit, zeker op een gedeelde computer.
                                </li>
                                <li>
                                    <strong>Weergave</strong>: uw browser onthoudt uw filters tot u het tabblad sluit,
                                    en of u buggy’s als lijst of als raster bekijkt. Daar staan geen gegevens van
                                    gezinnen in.
                                </li>
                            </ul>
                            <p>
                                De cookie en de winkelwagen zijn nodig om de website te laten werken, dus we vragen er
                                geen toestemming voor.
                            </p>

                            <h3>Uw rechten</h3>
                            <p>
                                U hebt dezelfde rechten als hierboven. Uw naam en profielfoto past u zelf aan in uw
                                account; technici en beheerders ook hun e-mailadres en wachtwoord. Voor al de rest
                                stuurt u een e-mail naar het adres hierboven.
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
