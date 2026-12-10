import {
  Baby,
  BookOpen,
  ChefHat,
  Cross,
  Crosshair,
  Crown,
  Eye,
  FlaskConical,
  Flame,
  Ghost,
  HandHeart,
  House,
  Landmark,
  Link,
  MoonStar,
  Search,
  Shield,
  Shovel,
  Skull,
  Sparkles,
  VenetianMask,
  Wine,
  type LucideIcon,
} from "lucide-react";
import type { ReminderId, Role, RoleType } from "@/lib/game/types";

/** Marker names. The first five are from the character sheet (Romanian); the rest are app-only (English). */
export const REMINDER_LABELS: Record<ReminderId, string> = {
  otravit: "Otrăvit",
  protejat: "Protejat",
  stapan: "Stăpân",
  "fals-mafiot": "Fals Mafiot",
  ametit: "Amețit",
  "mort-azi": "Killed tonight",
  "executat-azi": "Voted out today",
  "putere-folosita": "Power used",
};

export const ROLE_TYPES: RoleType[] = ["cetatean", "strain", "impostor", "mafia"];
export const TYPE_LABELS: Record<RoleType, string> = {
  cetatean: "Cetățeni",
  strain: "Străini",
  impostor: "Impostori",
  mafia: "Mafia",
};
export const TYPE_SINGULAR: Record<RoleType, string> = {
  cetatean: "Cetățean",
  strain: "Străin",
  impostor: "Impostor",
  mafia: "Mafiot",
};

export const ROLES: Role[] = [
  // CETĂȚENI
  {
    id: "ingrijitor",
    name: "Îngrijitor",
    type: "cetatean",
    team: "good",
    power:
      "Doar în prima noapte: Naratorul îți arată un rol de Cetățean și arată spre doi jucători. Unul dintre ei are acel rol, celălalt poate fi oricine, chiar și rău.",
    example: "Doctor → Ioana sau Vlad. Unul dintre ei sigur e Doctorul.",
    firstNight: 3,
    reminders: [],
  },
  {
    id: "bibliotecar",
    name: "Bibliotecar",
    type: "cetatean",
    team: "good",
    power:
      "Doar în prima noapte: Naratorul îți arată un rol de Străin și arată spre doi jucători. Unul dintre ei are acel rol. Dacă nu există niciun Străin în joc, îți arată 0.",
    example: "Martir → Fineas sau Rebeca. Spune-le celorlalți să nu-i execute.",
    firstNight: 4,
    reminders: [],
  },
  {
    id: "detectiv",
    name: "Detectiv",
    type: "cetatean",
    team: "good",
    power:
      "Doar în prima noapte: Naratorul îți arată un rol de Impostor și arată spre doi jucători. Unul dintre ei este acel Impostor.",
    example: "Otrăvitor → Simona sau Edi. Unul dintre ei sigur e rău.",
    firstNight: 5,
    reminders: [],
  },
  {
    id: "chef",
    name: "Chef",
    type: "cetatean",
    team: "good",
    power:
      "Doar în prima noapte: afli câte perechi de jucători răi stau unul lângă altul în cerc. Doi răi vecini = 1 pereche, trei răi la rând = 2 perechi.",
    example: "Dani (Mafiot) stă lângă Sara (Spion) → 1.",
    firstNight: 6,
    reminders: [],
  },
  {
    id: "vecin",
    name: "Vecin",
    type: "cetatean",
    team: "good",
    power:
      "În fiecare noapte: afli câți dintre cei 2 vecini ai tăi sunt răi (0, 1 sau 2). Morții nu contează: dacă un vecin a murit, se ia următorul jucător în viață din acea parte.",
    example: "Stai între Emily (rea) și Elias (bun) → vezi 1, dar nu știi care dintre ei e cel rău.",
    firstNight: 7,
    otherNights: 8,
    reminders: [],
  },
  {
    id: "profet",
    name: "Profet",
    type: "cetatean",
    team: "good",
    power:
      "În fiecare noapte: arăți spre 2 jucători, iar Naratorul dă din cap „da” dacă unul dintre ei e Mafiotul. Atenție: la început, Naratorul alege în secret un jucător bun care îți va apărea mereu ca Mafiot.",
    example: "Sefora și Antony → „da”. Unul e Mafiotul sau jucătorul bun care te păcălește.",
    firstNight: 8,
    otherNights: 9,
    reminders: ["fals-mafiot"],
    setup: "profet",
  },
  {
    id: "gropar",
    name: "Gropar",
    type: "cetatean",
    team: "good",
    power:
      "Din a doua noapte: dacă cineva a fost executat prin vot în ziua aceea, afli ce rol avea cu adevărat. Dacă nu a fost nicio execuție, nu afli nimic.",
    example: "Enos zicea că e Vânător → afli Otrăvitor, deci Enos mințea.",
    otherNights: 7,
    reminders: ["executat-azi"],
  },
  {
    id: "doctor",
    name: "Doctor",
    type: "cetatean",
    team: "good",
    power:
      "Din a doua noapte: în fiecare noapte alegi un jucător pe care îl protejezi (nu pe tine). Dacă Mafiotul îl atacă în noaptea aceea, nu moare.",
    example: "Îl aperi pe Vlad, Bau-bau îl atacă → nu moare nimeni.",
    otherNights: 2,
    reminders: ["protejat"],
  },
  {
    id: "martor",
    name: "Martor",
    type: "cetatean",
    team: "good",
    power:
      "Dacă ești omorât noaptea, Naratorul te trezește: arăți spre un jucător și îi afli rolul. Chiar dacă ești mort, a doua zi poți spune tuturor ce ai aflat.",
    example: "Alegi pe Denisa → Spion. A doua zi le spui tuturor că Denisa e rea.",
    otherNights: 6,
    reminders: [],
  },
  {
    id: "copil",
    name: "Copil",
    type: "cetatean",
    team: "good",
    power:
      "Prima dată când cineva te propune la vot: dacă acel jucător e Cetățean, el e executat pe loc și ziua se încheie. Dacă nu e Cetățean, nu se întâmplă nimic și votul continuă. Puterea merge doar o dată.",
    example: "Te propune Ioana (Cetățean) → Ioana e executată, iar orașul știe că voi doi sunteți buni.",
    reminders: ["putere-folosita"],
  },
  {
    id: "vanator",
    name: "Vânător",
    type: "cetatean",
    team: "good",
    power:
      "O singură dată pe joc, ziua, anunți cu voce tare că tragi și arăți spre un jucător. Dacă e Mafiotul, moare pe loc. Dacă nu, nu se întâmplă nimic, dar ți-ai consumat glonțul.",
    example: "„Trag în Fineas!” → era Mafiotul și moare.",
    reminders: ["putere-folosita"],
  },
  {
    id: "soldat",
    name: "Soldat",
    type: "cetatean",
    team: "good",
    power:
      "Mafiotul nu te poate omorî noaptea: dacă te atacă, nu moare nimeni. Poți fi totuși executat prin vot.",
    example: "Bau-bau te atacă → nu moare nimeni.",
    reminders: [],
  },
  {
    id: "primar",
    name: "Primar",
    type: "cetatean",
    team: "good",
    power:
      "Dacă rămân 3 jucători și nu e executat nimeni, Bunii câștigă. Dacă ești atacat noaptea, poate muri altcineva în locul tău.",
    example: "Tu, Rebeca și Dani nu executați pe nimeni → câștigați.",
    reminders: [],
  },

  // STRĂINI
  {
    id: "sclav",
    name: "Sclav",
    type: "strain",
    team: "good",
    power:
      "În fiecare noapte îți alegi un stăpân (nu pe tine). A doua zi poți ridica mâna la vot doar dacă și stăpânul tău are mâna ridicată.",
    example: "Stăpâna e Emily → votezi doar când votează ea.",
    firstNight: 9,
    otherNights: 10,
    reminders: ["stapan"],
  },
  {
    id: "ametit",
    name: "Amețit",
    type: "strain",
    team: "good",
    power:
      "Primești cartonașul unui Cetățean și crezi că ești acel rol, dar n-ai nicio putere și doar Naratorul știe asta. Te trezește normal, dar informațiile primite pot fi greșite.",
    example: "Crezi că ești Vecin lângă Antony (rău) → vezi 0.",
    reminders: ["ametit"],
    setup: "ametit",
  },
  {
    id: "mistic",
    name: "Mistic",
    type: "strain",
    team: "good",
    power:
      "Ești bun, dar puterile altora te pot vedea ca rău, chiar ca Impostor sau Mafiot. Naratorul decide de fiecare dată, chiar și după ce mori.",
    example: "Profetul te alege → poate primi „da”, deși tu ești bun.",
    reminders: [],
  },
  {
    id: "martir",
    name: "Martir",
    type: "strain",
    team: "good",
    power:
      "Dacă ești executat prin vot, Bunii pierd pe loc. Dacă mori altfel, de exemplu noaptea, jocul continuă.",
    example: "Orașul îl execută pe Elias (Martir) → câștigă Răii.",
    reminders: [],
  },

  // IMPOSTORI
  {
    id: "otravitor",
    name: "Otrăvitor",
    type: "impostor",
    team: "evil",
    power:
      "În fiecare noapte alegi un jucător: e otrăvit în noaptea aceea și toată ziua următoare. Puterea lui nu merge, dar el nu știe, iar Naratorul îi poate da informații greșite.",
    example: "Simona (Vecin) e otrăvită → vede 0 lângă doi răi.",
    firstNight: 1,
    otherNights: 1,
    reminders: ["otravit"],
  },
  {
    id: "spion",
    name: "Spion",
    type: "impostor",
    team: "evil",
    power:
      "În fiecare noapte vezi lista Naratorului cu rolurile tuturor. Puterile altora te pot vedea ca bun, chiar ca un anumit Cetățean sau Străin, și după ce mori. Naratorul decide.",
    example: "Vezi că Sefora e Profet și că nimeni nu e Doctor → te dai drept Doctor.",
    firstNight: 2,
    otherNights: 3,
    reminders: [],
  },
  {
    id: "omul-din-umbra",
    name: "Omul din umbră",
    type: "impostor",
    team: "evil",
    power:
      "Dacă Mafiotul moare și chiar înainte erau cel puțin 5 jucători în viață, devii tu noul Mafiot, iar jocul continuă. Naratorul te anunță noaptea.",
    example: "Vlad (Mafiot) e împușcat → tu ești noul Bau-bau.",
    otherNights: 4,
    reminders: [],
  },
  {
    id: "nobil",
    name: "Nobil",
    type: "impostor",
    team: "evil",
    power:
      "Nu ai o putere de folosit. Doar pentru că ești în joc, Naratorul pune la început 2 Străini în plus, în locul a 2 Cetățeni.",
    example: "La 7 jucători → 3 Cetățeni și 2 Străini.",
    reminders: [],
    setup: "nobil",
  },

  // MAFIA
  {
    id: "bau-bau",
    name: "Bau-bau",
    type: "mafia",
    team: "evil",
    power:
      "Prima noapte afli cine sunt Impostorii și 3 roluri bune care nu sunt în joc, ca să minți. Din a doua noapte, omori pe cineva în fiecare noapte. Dacă te omori singur, un Impostor devine Bau-bau. Dacă ești executat, Bunii câștigă, cu excepția cazului în care Omul din umbră preia rolul.",
    example: "Te dai drept Chef și o omori pe Rebeca.",
    otherNights: 5,
    reminders: ["mort-azi"],
  },
];

export const ROLES_BY_ID: Record<string, Role> = Object.fromEntries(ROLES.map((r) => [r.id, r]));

/** Role icons (lucide-react), shown team-coloured on tokens, cards, night steps and Show mode. Change freely. */
export const ROLE_ICONS: Record<string, LucideIcon> = {
  ingrijitor: HandHeart,
  bibliotecar: BookOpen,
  detectiv: Search,
  chef: ChefHat,
  vecin: House,
  profet: Sparkles,
  gropar: Shovel,
  doctor: Cross,
  martor: Ghost,
  copil: Baby,
  vanator: Crosshair,
  soldat: Shield,
  primar: Landmark,
  sclav: Link,
  ametit: Wine,
  mistic: MoonStar,
  martir: Flame,
  otravitor: FlaskConical,
  spion: Eye,
  "omul-din-umbra": VenetianMask,
  nobil: Crown,
  "bau-bau": Skull,
};
