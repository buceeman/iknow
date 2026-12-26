import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Cloud,
  Copy,
  Dices,
  FileText,
  Headphones,
  History,
  Layers,
  LayoutDashboard,
  ListPlus,
  Moon,
  Network,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react';
import type { AppView } from '../types/models';

interface GuidePageProps {
  onNavigate: (view: AppView) => void;
  onOpenWizard: () => void;
}

interface SettingExplanation {
  setting: string;
  what: string;
  why: string;
}

function SettingList({ items }: { items: SettingExplanation[] }) {
  return (
    <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-stone-50/50">
      {items.map((item) => (
        <div
          key={item.setting}
          className="grid gap-1.5 px-4 py-3 sm:grid-cols-12 sm:gap-3"
        >
          <p className="text-xs font-extrabold text-stone-900 sm:col-span-3">
            {item.setting}
          </p>
          <p className="text-xs leading-relaxed text-stone-700 sm:col-span-4">
            <span className="font-semibold text-stone-500">Mit állíts be: </span>
            {item.what}
          </p>
          <p className="text-xs leading-relaxed text-teal-900 sm:col-span-5">
            <span className="font-semibold text-teal-700">Miért fontos: </span>
            {item.why}
          </p>
        </div>
      ))}
    </div>
  );
}

export function GuidePage({ onNavigate, onOpenWizard }: GuidePageProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-in">
      {/* Intro Header */}
      <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8">
        <p className="text-xs font-bold tracking-wider text-teal-700 uppercase">
          Teljes végigjátszás • Példa tantárgy & lecke
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
          Hogyan használd az OxIPO rendszert?
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Az alábbi útmutató egy komplett folyamaton vezet végig — a kezdeti beállítástól kezdve
          a <strong>„Szociálpolitika II.”</strong> tantárgy és a{' '}
          <strong>„3. előadás: Családtámogatások és juttatások”</strong> lecke felvitelén át egészen
          a fókuszblokk lezárásáig, az elosztott ismétlésig és a vizsga előtti tételhúzásig.
        </p>

        {/* Quick Flow Summary */}
        <div className="mt-5 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            '1. Kapacitás',
            '2. Tantárgy',
            '3. Lecke & AI',
            '4. Ütemezés',
            '5. Fókusz mód',
            '6. Vizsga & Sync',
          ].map((label) => (
            <div
              key={label}
              className="rounded-xl border border-teal-200 bg-teal-50/50 px-3 py-2 text-center text-[11px] font-bold text-teal-900"
            >
              {label}
            </div>
          ))}
        </div>
      </div>

      {/* STEP 1: Schedule & Settings */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                1. lépés • Kapacitás & Sync
              </p>
              <h2 className="text-lg font-extrabold text-stone-900">
                Napi terhelhetőség, Pomodoro és alvásvédelem
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('schedule')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
          >
            <span>Megnyitás</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <SettingList
          items={[
            {
              setting: 'Heti sablon (Max blokk)',
              what: 'Naponta add meg, hány Pomodoro blokk fér bele reálisan (pl. Hétfő: 2, Szombat: 5).',
              why: 'Így az ütemező nem tervez be teljesíthetetlen napokat, és elosztja az anyagot vizsgáig.',
            },
            {
              setting: 'Zsúfolt nap kapcsoló',
              what: 'Jelöld be a hosszú egyetemi vagy munkanapokat.',
              why: 'Zsúfolt napra a rendszer könnyű blokkokat (útközbeni audió, gyors ismétlés) tesz, a nehéz tanulást a szabadabb napokra tolja.',
            },
            {
              setting: 'Egyedi naptári napok',
              what: 'Írj felül konkrét dátumokat (pl. vizsganap vagy családi esemény = 0 blokk).',
              why: 'A heti sablon megmarad, mégis pontosan illeszkedik az élethelyzetedhez.',
            },
            {
              setting: 'Pomodoro ciklus',
              what: 'Válassz 25/5 vagy 40/10 perces blokkot.',
              why: 'A figyelem ciklikusan fenntartható marad; minden 4. blokk után az app kötelező 15–30 perces hosszú szünetet jelez.',
            },
            {
              setting: 'Esti alvásvédelem',
              what: 'Állítsd be a záróidőpontot (pl. 21:00).',
              why: 'Az alvás rögzíti a tanultakat a hosszú távú memóriába — ezen időpont után az ütemező holnapra tolja az új blokkokat.',
            },
          ]}
        />
      </section>

      {/* STEP 2: Add / Edit Subject */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                2. lépés • Tantárgyak & Leckék
              </p>
              <h2 className="text-lg font-extrabold text-stone-900">
                Tantárgy létrehozása (példa: „Szociálpolitika II.”)
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('curriculum')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
          >
            <span>Megnyitás</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="text-sm text-stone-600">
          Kattints az <strong>„+ Új tantárgy”</strong> gombra, add meg a nevet, a vizsgadátumot és a prioritást, majd nyomj a <strong>Mentés</strong> gombra. Később a tantárgy fülére kattintva a <strong>Szerkesztés</strong> (átnevezés, szín, prioritás, vizsgadátum) vagy a <strong>Tantárgy törlése</strong> (megerősítő ablakkal) bármikor elérhető.
        </p>

        <SettingList
          items={[
            {
              setting: 'Tantárgy neve',
              what: 'Rövid, felismerhető név (pl. „Szociálpolitika II.”).',
              why: 'Ez jelenik meg a napi kártyákon, a szűrőfüleken és a generált AI-promptokban.',
            },
            {
              setting: 'Vizsga dátuma',
              what: 'A pontos vizsganap (YYYY-MM-DD).',
              why: 'Az ütemező innen számol visszafelé: az utolsó 1–2 napra már csak könnyű ismétlést hagy.',
            },
            {
              setting: 'Prioritás (P1–P5)',
              what: 'P5 = kritikus / nehéz tárgy, P1 = könnyebb melléktárgy.',
              why: 'Szűkös kapacitásnál a magasabb prioritású tárgyak előnyt élveznek a Pareto-rangsorban.',
            },
            {
              setting: 'Színkód',
              what: 'Különböző szín minden tantárgyhoz.',
              why: 'Ránézésre látod a Napi Irányítópulton és a 14 napos diagram vizsgajelölőin, hogy jól váltakoznak-e (Interleaving) a tárgyak.',
            },
          ]}
        />
      </section>

      {/* STEP 3: Add Lesson (Wizard + Bulk Import + AI Prompt) */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                3. lépés • Lecke hozzáadása
              </p>
              <h2 className="text-lg font-extrabold text-stone-900">
                Előadás felvitele (példa: „3. előadás: Családtámogatások és juttatások”)
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            <span>Varázsló indítása</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-stone-200 bg-stone-50/50 p-4">
            <div className="flex items-center gap-2 text-stone-900">
              <ListPlus className="h-4 w-4 text-teal-700" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider">
                A) Tömeges import (gyors indulás)
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
              Ha egyszerre 10–15 előadást szeretnél felvinni, másold be a tematikát{' '}
              <strong>soronként 1 címmel</strong>. A rendszer letisztítja a sorszámokat és felsorolásjeleket,
              létrehozza a formátumokat és azonnal újratervez.
            </p>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4">
            <div className="flex items-center gap-2 text-teal-900">
              <Copy className="h-4 w-4 text-teal-700" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider">
                B) Vezetett varázsló + AI-prompt
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-teal-950/90">
              Egyedi leckénél 3 lépésen vezet végig: <strong>1. Súlyozás</strong> →{' '}
              <strong>2. Formátumok</strong> → <strong>3. Prompt-minőség ellenőrző</strong>. Itt egyetlen
              kattintással kimásolhatod a NotebookLM / Gemini számára írt promptot!
            </p>
          </div>
        </div>

        <SettingList
          items={[
            {
              setting: 'Pareto súlyozás',
              what: 'Alapozó/nehéz (HIGH_CORE), Közepes (MEDIUM) vagy Kiegészítő (LOW_SUPPLEMENT).',
              why: 'HIGH_CORE esetén mind a 4 formátumot kéri; LOW_SUPPLEMENT esetén időt spórol (kihagyja a gondolattérképet és az audiót).',
            },
            {
              setting: 'Becsült blokkok',
              what: 'Hány Pomodoro blokk kell a feldolgozáshoz (ált. 1–3).',
              why: 'Nagyobb tananyagot automatikusan több kezelhető részre bont a halogatás elkerülésére.',
            },
            {
              setting: 'AI-prompt másolása',
              what: 'A 3. lépésben vagy a PDF ikonra kattintva másold ki és add meg a PPT mellé NotebookLM-ben/Geminiben.',
              why: 'A prompt automatikusan kéri a Tematikát, Blokk-összefoglalókat, Fogalomtárat, Ellenőrző kérdéseket és életközeli példákat.',
            },
          ]}
        />

        {/* 4 Core Material Formats */}
        <div className="grid gap-2.5 sm:grid-cols-4">
          {[
            { icon: FileText, name: 'Magyarázó PDF', desc: 'Fő tananyag a PQRST olvasáshoz (4 pontos minőséglistával).' },
            { icon: Layers, name: 'Kártya / Kvíz', desc: 'Aktív felidézéshez és az ellenőrző kapu %-os eredményéhez.' },
            { icon: Network, name: 'Gondolattérkép', desc: 'Összefüggések átlátására (főleg HIGH_CORE leckékhez).' },
            { icon: Headphones, name: 'Audió összefoglaló', desc: 'Útközbeni előkészítésre (zsúfolt napokra).' },
          ].map(({ icon: Icon, name, desc }) => (
            <div key={name} className="rounded-xl border border-stone-100 bg-stone-50/70 p-3">
              <div className="flex items-center gap-1.5 text-stone-900">
                <Icon className="h-3.5 w-3.5 text-teal-700" />
                <span className="text-xs font-bold">{name}</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-stone-500">{desc}</p>
            </div>
          ))}
        </div>

        <p className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-950">
          <strong>Tipp:</strong> ha a <em>Magyarázó PDF</em> és a <em>Kártya / Kvíz</em> is „Kész” állapotú,
          a lecke azonnal <strong>Előkészítve</strong> státuszt kap, és kihagyja a <code>PREP</code> blokkot!
          Ha véletlenül törölsz egy leckét, 5,5 másodpercig elérhető a <strong>Visszavonás</strong> gomb.
        </p>
      </section>

      {/* STEP 4: Dashboard & Dynamic Replan */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                4. lépés • Napi Irányítópult
              </p>
              <h2 className="text-lg font-extrabold text-stone-900">
                Ütemezés és „Újratervezés (Dynamic Replan)”
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
          >
            <span>Megnyitás</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <SettingList
          items={[
            {
              setting: 'Újratervezés gomb',
              what: 'Nyomd meg új lecke hozzáadása vagy kihagyott blokk után.',
              why: 'Újraszámolja a teljes vizsgáig tartó tervet a Pareto-súly, a zsúfolt napok, az interleaving és az alvásvédelem figyelembevételével.',
            },
            {
              setting: 'Prep vs. Study sáv',
              what: 'Tartsd az előkészítést (PREP) 20% alatt.',
              why: 'A vizsgaeredményt az aktív felidézés adja (80%), nem a jegyzetgyártás.',
            },
            {
              setting: '14 napos kapacitás-diagram',
              what: 'Ellenőrizd a napi oszlopokat és a színes vizsganap pontokat.',
              why: 'Azonnal látod, ha egy nap piros (túlterhelt), és még időben módosíthatsz a kapacitáson vagy a kiegészítő anyagokon.',
            },
            {
              setting: 'Lejárt / Gyenge kártyák',
              what: 'Indítsd el a piros (lejárt) és sárga (alacsony kvíz / Zavaros) leckéket.',
              why: 'A felejtési görbe ellen a legfontosabb a késlekedés nélküli ismétlés.',
            },
          ]}
        />
      </section>

      {/* STEP 5: Focus Mode & Active Recall Gate */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                5. lépés • Fókusz Mód
              </p>
              <h2 className="text-lg font-extrabold text-stone-900">
                Egy teljes tanulási blokk végigvitele és lezárása
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('focus')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
          >
            <span>Megnyitás</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <SettingList
          items={[
            {
              setting: 'PQRST vs. Retrieval-First',
              what: 'Új anyagnál 20/50/30 PQRST, ismétlésnél 30/50/20 Retrieval-First fázisokat kapsz.',
              why: 'Első tanuláskor a szerkezet megértése a cél; ismétléskor viszont tilos az újraolvasással kezdeni — először fejből idézz!',
            },
            {
              setting: 'Időzítő, hang, fülcím',
              what: 'Használd a Space (indít/szünet) és R (alaphelyzet) billentyűket; a hang ikonnal némítható.',
              why: 'A valós idejű (targetEndTime) óra háttérfülben sem késik, és a lágy csengés jelzi a fázisváltást.',
            },
            {
              setting: 'Cornell + Feynman-lap',
              what: 'Balra kulcskérdések, jobbra felidézés fejből, alul 3–5 mondatos összefoglaló.',
              why: 'Automatikusan menti a leckéhez; saját szavaiddal írva rögzül igazán mélyen a tudás.',
            },
            {
              setting: 'Szünet-útmutató',
              what: 'Szünetre váltva kövesd a vízivás, nyújtás, szemtorna javaslatokat.',
              why: 'A valódi pihenés (nem telefonozás!) feltölti a figyelmi kapacitást a következő blokkra.',
            },
            {
              setting: 'Aktív Kimeneti Kapu',
              what: 'Lezáráskor adj meg kvíz-%-ot VAGY Feynman-értékelést (Tisztán / Részben / Zavaros).',
              why: 'Ez kényszeríti ki a valódi tudást: Tisztán / ≥80% → +1/+3/+7 nap, Zavaros / <60% → visszadobja +1 napra.',
            },
          ]}
        />
      </section>

      {/* STEP 6: Exam Simulator, History, Evening Reflection, Sync & Dark Mode */}
      <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              6. lépés • Vizsga előtti főpróba, előzmények & szinkron
            </p>
            <h2 className="text-lg font-extrabold text-stone-900">
              Finomhangolás, többeszközös mentés és mindennapi extrák
            </h2>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-4">
            <Dices className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <h3 className="text-xs font-extrabold text-stone-900">Tételhúzó (Vizsgaszimuláció)</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                A Napi Irányítópult <strong>Tételhúzó</strong> gombjával húzz egy véletlenszerű{' '}
                <code>HIGH_CORE</code> tételt 3 vagy 5 perces időzítővel, majd értékeld magad — frissíti
                az ismétlési ütemtervet!
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-4">
            <History className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <div>
              <h3 className="text-xs font-extrabold text-stone-900">Előzménynapló & jegyzetek</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                A mátrixban az óra ikonnal minden leckénél visszanézheted az összes kvíz-/Feynman-értékelést
                és a mentett <strong>Cornell + Feynman-lapot</strong>.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-4">
            <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div>
              <h3 className="text-xs font-extrabold text-stone-900">Esti zárás & önjutalmazás</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                A Napi Irányítópult alján este látod a napi mérleget, a pozitív visszajelzést, és
                egy kattintással újratervezheted a kimaradt blokkokat.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-4">
            <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
            <div>
              <h3 className="text-xs font-extrabold text-stone-900">GitHub Secret Gist Sync & Backup</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                Adj meg egy csak <code>gist</code> jogú tokent (a token kizárólag a böngészőben marad).
                Az app 6 mp-cel a változtatás után automatikusan szinkronizál, és JSON Export/Import is van.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-stone-100 bg-stone-50/60 p-4 sm:col-span-2">
            <Moon className="mt-0.5 h-4 w-4 shrink-0 text-stone-600" />
            <div>
              <h3 className="text-xs font-extrabold text-stone-900">Sötét mód & PWA telepítés</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                A jobb felső sarokban lévő 🌙/☀️ ikonnal bármikor válthatsz sötét és világos mód között.
                Mobil vagy asztali böngészőben a <em>„Telepítés / Hozzáadás a kezdőképernyőhöz”</em> opcióval
                offline is indítható appként működik.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/50 px-6 py-4">
        <div className="flex items-center gap-2 text-sm font-bold text-teal-950">
          <CheckCircle2 className="h-5 w-5 text-teal-700" />
          <span>Készen állsz? Indítsd az első saját leckédet!</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="rounded-xl border border-teal-300 bg-white px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 cursor-pointer"
          >
            Napi Irányítópult
          </button>
          <button
            type="button"
            onClick={onOpenWizard}
            className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            + Új lecke hozzáadása
          </button>
        </div>
      </div>
    </div>
  );
}
