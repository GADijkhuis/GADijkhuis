import { Project } from '../../../shared/models/project/project';

export type Localized<T = string> = { default: T } & Record<string, T>;

export interface PrivacySection {
    heading: string;
    paragraphs: string[];
}

export abstract class Content {
    static readonly about: Localized = {
        default: `Hey! I'm Gideon, born in 2006 and a Software Engineering student at NHL Stenden in Emmen.
          <br>Before I got into programming, I was already into canoeing. Canoe sprint is an Olympic discipline where you race on flat water, without waves or currents, in your own lane, as fast as possible from start to finish.
          <br>That sport was also where my first big project came from. I wanted my programming work to contribute something to the sport I do myself, and that's how Klokking came about: a timing system with online registration for canoe sprint and marathon races. Since I compete in races myself, I know from experience what such a system needs to deliver. I still maintain and keep expanding it.
          <br>In 2024 I carried out my first major project for an external client: an employee app for Biologisch Bouwbedrijf Dijkhuis. This app is meant to make managing all sorts of useful links easy through a single app, for photos, for example. By now the app also includes an hours-registration system. In 2025 I did a six-month internship at <a href="https://teamfoster.nl/over-ons?teamlid=gideon" target="_blank" rel="noopener noreferrer">Foster</a> in Zwolle. <a href="https://teamfoster.nl/over-ons?teamlid=gideon" target="_blank" rel="noopener noreferrer">Foster</a> is a team of creative tech folks who help clients with questions around digitalization. After my internship, I've worked there part-time as a software developer, and besides the technical side, I've learned a lot about professional collaboration and backing up decisions.`,
        nl: `Hey! Ik ben Gideon, geboren in 2006 en student Software Engineering aan NHL Stenden in Emmen.
          <br>Voordat ik ging programmeren, zat ik al in de kano. Kanosprint is een Olympische discipline waarbij je op vlak water, zonder golven of stroming, in een eigen baan zo snel mogelijk van start naar finish vaart.
          <br>Uit die sport kwam ook mijn eerste grote project voort. Ik wilde met mijn programmeerwerk graag iets bijdragen aan de sport die ik zelf beoefen, en zo ontstond Klokking: een tijdregistratiesysteem met online inschrijvingen voor kanosprint- en marathonwedstrijden. Omdat ik zelf wedstrijden vaar, weet ik uit ervaring waar zo'n systeem aan moet voldoen. Ik onderhoud en breid het nog steeds uit.
          <br>In 2024 voerde ik mijn eerste grote project voor een externe opdrachtgever uit: een werknemersapp voor Biologisch Bouwbedrijf Dijkhuis. Deze app is bedoeld om alle handige links makkelijk te beheren via één app, voor bijvoorbeeld foto’s. Inmiddels bevat de app ook een urenregistratiesysteem . In 2025 liep ik een half jaar stage bij <a href="https://teamfoster.nl/over-ons?teamlid=gideon" target="_blank" rel="noopener noreferrer">Foster</a> in Zwolle. <a href="https://teamfoster.nl/over-ons?teamlid=gideon" target="_blank" rel="noopener noreferrer">Foster</a> is een team van creatieve	techneuten die klanten helpt met vraagstukken rondom digitalisering. Na mijn stage werk ik er parttime als software developer, en leer er naast de techniek vooral veel over professioneel samenwerken en het onderbouwen van keuzes.`,
    };
    static readonly project: Localized = {
        default: "A mix of personal projects and work I've built for others. Most sync straight from GitHub, some of them are private and are shown without a repository link.",
        nl: "Een mix van persoonlijke projecten en werk dat ik voor anderen heb gebouwd. De meeste laden rechtstreeks vanuit GitHub, een aantal zijn privé en worden getoond zonder link naar de repository.",
    };
    static readonly github_username = "GADijkhuis";
    static readonly projects: Project[] = [
        {
            title: "Klokking",
            description: "Timeregistration system Klokking for canoesprint / canoemarathon with (national) registration system.",
            bulletpoints: [
                "Made with React Native using FluentUI Components",
                "Supabase for Authentication and Database with RLS policies",
                "Using Electron for running on Windows and macOS devices"
            ],
            homepage: "https://klokking.nl/"
        },
        {
            title: "Dijkhuis",
            description: "Employee-app for biological builder Dijkhuis, including Timeregistration for employees.",
            bulletpoints: [
                "Made with Flutter",
                "For Android, iOS and Windows",
                "Supabase for Authentication and Database with RLS policies"
            ],
        },
        {
            title: "Boom Legal",
            description: "Website for law form Boom Legal at Leiden",
            homepage: "https://boomadvocaten.nl/"
        },
        {
            title: "Watersport Drenthe",
            description: "Website for watersports association Watersport Drenthe at Emmen",
            homepage: "https://watersportdrenthe.nl/"
        }
    ];
    static readonly skip_project_titles: string[] = [
        "VereniQ",
        "DijkhuisAppOnline",
        "GADijkhuis",
        "Klokking-2026-Beta",
        "Klokking-2026-Registration-Beta"
    ];
    static readonly skill_appdev = [
        "Swift",
        "Skip.dev",
        "Flutter",
        "Kotlin",
        "Java",
        "Xamarin.forms",
        "MAUI",
        "WinForms",
        "UWP"
    ];
    static readonly skill_webdev = [
        "ReactJS",
        "Angular",
        "ASP.NET",
        "Typescript",
        "Javascript",
        "Laravel",
        "PHP"
    ];
    static readonly skill_db = [
        "MySQL",
        "Supabase",
        "Firebase",
    ];

    static readonly privacy_link: Localized = {
        default: "Privacy",
        nl: "Privacy",
    };
    static readonly privacy_back: Localized = {
        default: "Back to home",
        nl: "Terug naar home",
    };
    static readonly privacy_title: Localized = {
        default: "Privacy notice",
        nl: "Privacyverklaring",
    };
    static readonly privacy_updated: Localized = {
        default: "Last updated: 6 December 2026",
        nl: "Laatst bijgewerkt: 6 december 2026",
    };
    static readonly privacy_contact_label: Localized = {
        default: "Questions? Contact:",
        nl: "Heeft u vragen? Neem dan contact op via:",
    };
    static readonly privacy_sections: Localized<PrivacySection[]> = {
        default: [
            {
                heading: "Who is responsible",
                paragraphs: [
                    "This is the personal portfolio website of Gideon Dijkhuis. I am the controller for the limited data described below.",
                ],
            },
            {
                heading: "Cookies and tracking",
                paragraphs: [
                    "This site does not use cookies, analytics, advertising or any other tracking. I do not collect or store personal data about you myself.",
                ],
            },
            {
                heading: "Data stored on your device",
                paragraphs: [
                    "If you choose a language with the language toggle, your choice is saved in your browser's local storage under the key \"language\". It stays on your device, is never sent to me or anyone else, and is only used to show the site in your language. Because it is a preference you ask for, no consent is required. You can remove it at any time by clearing your site data in your browser.",
                ],
            },
            {
                heading: "Third parties",
                paragraphs: [
                    "GitHub: to list my projects, your browser requests my public repositories from api.github.com. GitHub therefore receives your IP address and browser details when you open the site. Legal basis: legitimate interest (art. 6(1)(f) GDPR), to show my work.",
                    "Vercel: the site is hosted by Vercel, which processes your IP address in its server logs to deliver the site and keep it secure. Legal basis: legitimate interest (art. 6(1)(f) GDPR).",
                    "Links to LinkedIn, Instagram, GitHub and project websites lead to other parties. Once you open them, their own privacy policies apply.",
                ],
            },
            {
                heading: "Your rights",
                paragraphs: [
                    "Under the GDPR you have the right to access, correct and delete your personal data, and to object to processing. As I hold no personal data about you, there is usually nothing to provide, but you can ask via the address below. You can also file a complaint with the Dutch Data Protection Authority (Autoriteit Persoonsgegevens).",
                ],
            },
        ],
        nl: [
            {
                heading: "Wie is verantwoordelijk",
                paragraphs: [
                    "Dit is de persoonlijke portfoliowebsite van Gideon Dijkhuis. Ik ben de verwerkingsverantwoordelijke voor de beperkte gegevens die hieronder staan.",
                ],
            },
            {
                heading: "Cookies en tracking",
                paragraphs: [
                    "Deze site gebruikt geen cookies, analytics, advertenties of andere tracking. Ik verzamel of bewaar zelf geen persoonsgegevens van bezoekers.",
                ],
            },
            {
                heading: "Gegevens op uw apparaat",
                paragraphs: [
                    "Kiest u een taal met de taalknop, dan wordt deze keuze in de lokale opslag van uw browser bewaard onder de sleutel \"language\". Deze informatie blijft op uw apparaat, wordt nooit naar mij of naar anderen verzonden en wordt uitsluitend gebruikt om de site in de door u gekozen taal weer te geven. Omdat het een voorkeur betreft waar u zelf om verzoekt, is geen toestemming vereist. U kunt deze gegevens op elk moment verwijderen door de sitegegevens in uw browser te wissen.",
                ],
            },
            {
                heading: "Derde partijen",
                paragraphs: [
                    "GitHub: om mijn projecten te tonen vraagt uw browser mijn openbare repositories op bij api.github.com. GitHub ontvangt hierdoor uw IP-adres en browsergegevens wanneer u de site opent. Grondslag: gerechtvaardigd belang (art. 6 lid 1 sub f AVG), om mijn werk te laten zien.",
                    "Vercel: de site wordt gehost door Vercel, dat uw IP-adres verwerkt in serverlogs om de site te leveren en te beveiligen. Grondslag: gerechtvaardigd belang (art. 6 lid 1 sub f AVG).",
                    "Links naar LinkedIn, Instagram, GitHub en projectwebsites leiden naar andere partijen. Zodra u deze opent, zijn de eigen privacyverklaringen van die partijen van toepassing.",
                ],
            },
            {
                heading: "Uw rechten",
                paragraphs: [
                    "Op grond van de AVG heeft u recht op inzage, correctie en verwijdering van uw persoonsgegevens en het recht om bezwaar te maken tegen verwerking. Omdat ik geen persoonsgegevens van u bewaar, is er doorgaans niets te verstrekken, maar u kunt hiertoe een verzoek indienen via onderstaand adres. Ook kunt u een klacht indienen bij de Autoriteit Persoonsgegevens.",
                ],
            },
        ],
    };
    static readonly privacy_policy_links = [
        { name: "GitHub", url: "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" },
        { name: "Vercel", url: "https://vercel.com/legal/privacy-policy" },
    ];
}
