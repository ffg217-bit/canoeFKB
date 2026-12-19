import { Component, DestroyRef, computed, HostListener, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { klassenLabel } from '../data/class-catalog';
import { CompetitionLibrary } from '../data/competition-library';
import { RaceService } from '../data/race.service';
import { Ergebniszeile, Gesamtzeile, ergebnisseDerKlasse, gesamtwertung, klassenMitMeldungen } from '../race/ergebnis';
import { Startplatz, formatCountdown, formatZeit, istAufStrecke, istOffen, startplaetze, uhrzeit } from '../race/zeiten';

interface Eingang {
  schluessel: string;
  startnr: number;
  name: string;
  verein: string;
  phase: string;
  zeit: string;
  strafen: number;
  gesamt: string;
  rang: string;
}

interface Tabellenzeile {
  platz: string;
  startnr: string;
  name: string;
  verein: string;
  zeit: string;
}

type Ansicht = 'alles' | 'start' | 'ziel' | 'ergebnis';

/**
 * Liveanzeige für ein großes Display: nur Anzeige, keine Eingabe.
 * Adresse: /apps/kanu/live/:id, optional mit ?ansicht=start, ziel oder ergebnis für getrennte Anzeigen.
 */
@Component({
  selector: 'app-live-page',
  imports: [RouterLink],
  template: `
    <div class="live">
      @if (competition(); as c) {
        <header class="kopf">
          <div>
            <h1>{{ c.titel }}</h1>
            <p class="ort">{{ c.ort }}</p>
          </div>
          <div class="rechts">
            <span class="uhr">{{ tageszeit() }}</span>
            @if (!race.verbunden()) {
              <span class="offline">Keine Verbindung</span>
            }
          </div>
        </header>

        @if (!c.startlisten) {
          <p class="leer">Noch keine Startlisten.</p>
        } @else {
          <div class="raster" [class.einzeln]="ansicht() !== 'alles'">
            @if (zeigt('start')) {
              <section class="feld start">
                <h2>Nächster Start</h2>
                @if (aktuell(); as a) {
                  <p class="phase">{{ phaseText(a) }}</p>
                  <p class="nummer">{{ a.startnr }}</p>
                  <p class="name">{{ a.meldung.name }}, {{ a.meldung.vorname }}</p>
                  <p class="verein">{{ a.meldung.verein }}</p>
                  <p class="countdown" [class.faellig]="countdownMs() <= 0">{{ countdownText() }}</p>
                  <ul class="folge">
                    @for (platz of danach(); track platz.meldung.id + platz.phase.id) {
                      <li>
                        <strong>{{ platz.startnr }}</strong> {{ platz.meldung.name }}, {{ platz.meldung.vorname }}
                        <span class="zeit">{{ plan(platz) }}</span>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="leer">Keine offenen Starts.</p>
                }
              </section>
            }

            @if (zeigt('ziel')) {
              <section class="feld">
                <h2>Auf der Strecke</h2>
                @for (platz of aufStrecke(); track platz.meldung.id + platz.phase.id) {
                  <p class="zeile">
                    <strong>{{ platz.startnr }}</strong> {{ platz.meldung.name }}
                    <span class="laufzeit">{{ laufzeit(platz) }}</span>
                  </p>
                } @empty {
                  <p class="leer">Niemand auf der Strecke.</p>
                }
              </section>

              <section class="feld breit">
                <h2>Zuletzt im Ziel</h2>
                <table>
                  <tbody>
                    @for (zeile of zuletzt(); track zeile.schluessel) {
                      <tr>
                        <td class="nr">{{ zeile.startnr }}</td>
                        <td>{{ zeile.name }}<br /><span class="klein">{{ zeile.verein }} · {{ zeile.phase }}</span></td>
                        <td class="zahl">{{ zeile.zeit }}<br /><span class="klein">+ {{ zeile.strafen }} s</span></td>
                        <td class="zahl gross">{{ zeile.gesamt }}</td>
                        <td class="zahl">Platz {{ zeile.rang }}</td>
                      </tr>
                    } @empty {
                      <tr>
                        <td class="leer">Noch niemand im Ziel.</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </section>
            }

            @if (zeigt('ergebnis')) {
              <section class="feld breit">
                <h2>
                  Ergebnis {{ klasseText() }}
                  @if (!offiziell()) {
                    <span class="marke">vorläufig</span>
                  }
                </h2>
                <table>
                  <tbody>
                    @for (zeile of tabelle(); track $index) {
                      <tr>
                        <td class="nr">{{ zeile.platz }}</td>
                        <td class="nr">{{ zeile.startnr }}</td>
                        <td>{{ zeile.name }}<br /><span class="klein">{{ zeile.verein }}</span></td>
                        <td class="zahl gross">{{ zeile.zeit }}</td>
                      </tr>
                    } @empty {
                      <tr>
                        <td class="leer">Noch keine Ergebnisse.</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </section>
            }
          </div>
        }
        <a class="zurueck" [routerLink]="['/apps/kanu/uebersicht', id]">Zur Übersicht</a>
      } @else {
        <p class="leer">Wird geladen …</p>
      }
    </div>
  `,
  styles: `
    .live {
      position: fixed;
      inset: 0;
      z-index: 900;
      padding: 1.5rem 2rem;
      overflow: auto;
      color: #f8fafc;
      background: #0b1220;
      font-size: 1.25rem;
    }

    .kopf {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1rem;
    }

    h1 {
      margin: 0;
      font-size: 2rem;
    }

    h2 {
      margin: 0 0 0.75rem;
      font-size: 1.1rem;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .ort {
      margin: 0;
      color: #94a3b8;
    }

    .rechts {
      text-align: right;
    }

    .uhr {
      font-size: 2.6rem;
      font-variant-numeric: tabular-nums;
    }

    .offline {
      display: block;
      color: #fbbf24;
      font-size: 1rem;
    }

    .raster {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
      gap: 1rem;
    }

    .raster.einzeln {
      grid-template-columns: 1fr;
    }

    .feld {
      padding: 1rem 1.25rem;
      background: #111c33;
      border: 1px solid #1e2b4a;
      border-radius: 14px;
    }

    .breit {
      grid-column: 1 / -1;
    }

    .phase {
      margin: 0;
      color: #94a3b8;
    }

    .nummer {
      margin: 0;
      font-size: 6rem;
      font-weight: 700;
      line-height: 1;
    }

    .name {
      margin: 0.25rem 0 0;
      font-size: 2.2rem;
    }

    .verein {
      margin: 0;
      color: #94a3b8;
    }

    .countdown {
      margin: 0.5rem 0;
      font-size: 4.5rem;
      font-variant-numeric: tabular-nums;
    }

    .countdown.faellig {
      color: #f87171;
    }

    .folge {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .folge li,
    .zeile {
      display: flex;
      gap: 0.75rem;
      padding: 0.4rem 0;
      border-top: 1px solid #1e2b4a;
    }

    .zeit,
    .laufzeit {
      margin-left: auto;
      font-variant-numeric: tabular-nums;
    }

    .laufzeit {
      font-size: 1.8rem;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    td {
      padding: 0.45rem 0.6rem;
      border-top: 1px solid #1e2b4a;
      vertical-align: middle;
    }

    .nr {
      width: 3.5rem;
      font-weight: 700;
      text-align: right;
    }

    .zahl {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }

    .gross {
      font-size: 1.8rem;
      font-weight: 700;
    }

    .klein {
      color: #94a3b8;
      font-size: 0.95rem;
    }

    .marke {
      margin-left: 0.5rem;
      padding: 0.1rem 0.6rem;
      font-size: 0.85rem;
      color: #fbbf24;
      border: 1px solid #fbbf24;
      border-radius: 999px;
    }

    .leer {
      color: #94a3b8;
    }

    .zurueck {
      position: fixed;
      right: 1rem;
      bottom: 0.5rem;
      font-size: 0.8rem;
      color: #475569;
    }
  `,
})
export class LivePage {
  private readonly route = inject(ActivatedRoute);
  private readonly library = inject(CompetitionLibrary);
  protected readonly race = inject(RaceService);

  protected readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly ansicht = signal<Ansicht>(this.leseAnsicht());
  private readonly jetzt = signal(Date.now());

  protected readonly competition = computed(() => this.library.find(this.id));
  private readonly alle = computed(() => {
    const wettkampf = this.competition();
    return wettkampf ? startplaetze(wettkampf, this.race.stand()) : [];
  });
  private readonly offen = computed(() => this.alle().filter((platz) => istOffen(platz, this.race.stand())));

  protected readonly aktuell = computed(() => this.offen()[0]);
  protected readonly danach = computed(() => this.offen().slice(1, 5));
  protected readonly aufStrecke = computed(() =>
    this.alle()
      .filter((platz) => istAufStrecke(platz))
      .sort((a, b) => (a.lauf?.startMs ?? 0) - (b.lauf?.startMs ?? 0)),
  );

  protected readonly tageszeit = computed(() => uhrzeit(this.jetzt()));
  protected readonly countdownMs = computed(() => (this.aktuell()?.geplantMs ?? 0) - this.jetzt());
  protected readonly countdownText = computed(() => formatCountdown(this.countdownMs()));

  /** Die letzten acht im Ziel mit Platz in ihrer Wertung (Läufe: bester Lauf, sonst die Phase). */
  protected readonly zuletzt = computed<Eingang[]>(() => {
    const wettkampf = this.competition();
    if (!wettkampf) return [];
    const stand = this.race.stand();
    const zwischenspeicher = new Map<string, Ergebniszeile[]>();

    return this.alle()
      .filter((platz) => platz.lauf?.zielMs !== null && platz.lauf?.zielMs !== undefined && platz.lauf.laufzeitMs !== null)
      .sort((a, b) => (b.lauf?.zielMs ?? 0) - (a.lauf?.zielMs ?? 0))
      .slice(0, 8)
      .map((platz) => {
        const schluessel = `${platz.phase.klasse}|${platz.phase.art === 'lauf' ? 'lauf' : platz.phase.id}`;
        let zeilen = zwischenspeicher.get(schluessel);
        if (!zeilen) {
          zeilen =
            platz.phase.art === 'lauf'
              ? ergebnisseDerKlasse(wettkampf, stand, platz.phase.klasse)
              : ergebnisseDerKlasse(wettkampf, stand, platz.phase.klasse, [platz.phase], true);
          zwischenspeicher.set(schluessel, zeilen);
        }
        const eigene = zeilen.find((zeile) => zeile.meldung.id === platz.meldung.id);
        const strafen = Object.values(platz.lauf?.strafen ?? {}).reduce((summe, wert) => summe + wert, 0);
        const lauf = platz.lauf;
        return {
          schluessel: `${platz.phase.id}-${platz.meldung.id}`,
          startnr: platz.startnr,
          name: `${platz.meldung.name}, ${platz.meldung.vorname}`,
          verein: platz.meldung.verein,
          phase: `${platz.phase.name} · ${klassenLabel(platz.phase.klasse)}`,
          zeit: formatZeit(lauf?.laufzeitMs),
          strafen,
          gesamt: formatZeit((lauf?.laufzeitMs ?? 0) + strafen * 1000),
          rang: eigene?.platz === null || eigene?.platz === undefined ? '–' : String(eigene.platz),
        };
      });
  });

  /** Klassen mit mindestens einem Ergebnis. Die Anzeige wechselt alle zehn Sekunden zur nächsten Klasse. */
  private readonly klassenMitErgebnis = computed(() => {
    const wettkampf = this.competition();
    if (!wettkampf) return [];
    const stand = this.race.stand();
    return klassenMitMeldungen(wettkampf).filter((klasse) =>
      stand.laeufe.some((lauf) => {
        const meldung = wettkampf.meldungen.find((eintrag) => eintrag.id === lauf.entryId);
        return meldung?.klasse === klasse.key && lauf.laufzeitMs !== null;
      }),
    );
  });

  private readonly aktuelleKlasse = computed(() => {
    const liste = this.klassenMitErgebnis();
    return liste.length === 0 ? undefined : liste[Math.floor(this.jetzt() / 10000) % liste.length];
  });

  protected readonly klasseText = computed(() => this.aktuelleKlasse()?.label ?? '');
  protected readonly offiziell = computed(() => {
    const wettkampf = this.competition();
    const klasse = this.aktuelleKlasse();
    if (!wettkampf || !klasse) return false;
    const phasen = wettkampf.zeitplan.filter((phase) => phase.klasse === klasse.key);
    const stand = this.race.stand();
    return phasen.length > 0 && phasen.every((phase) => stand.phasen.find((e) => e.phaseId === phase.id)?.status === 'offiziell');
  });

  protected readonly tabelle = computed<Tabellenzeile[]>(() => {
    const wettkampf = this.competition();
    const klasse = this.aktuelleKlasse();
    if (!wettkampf || !klasse) return [];
    const stand = this.race.stand();

    const gesamt: Gesamtzeile[] | null = gesamtwertung(wettkampf, stand, klasse.key);
    if (gesamt) {
      return gesamt
        .filter((zeile) => zeile.platz !== null)
        .slice(0, 10)
        .map((zeile) => {
          const stufe = zeile.stufen[zeile.stufe];
          return {
            platz: String(zeile.platz),
            startnr: zeile.startnr === null ? '' : String(zeile.startnr),
            name: `${zeile.meldung.name}, ${zeile.meldung.vorname}`,
            verein: zeile.meldung.verein,
            zeit: formatZeit(stufe?.besterMs),
          };
        });
    }

    return ergebnisseDerKlasse(wettkampf, stand, klasse.key)
      .filter((zeile) => zeile.platz !== null)
      .slice(0, 10)
      .map((zeile) => ({
        platz: String(zeile.platz),
        startnr: zeile.startnr === null ? '' : String(zeile.startnr),
        name: `${zeile.meldung.name}, ${zeile.meldung.vorname}`,
        verein: zeile.meldung.verein,
        zeit: formatZeit(zeile.besterMs),
      }));
  });

  constructor() {
    this.race.oeffnen(this.id);
    const takt = setInterval(() => this.jetzt.set(this.race.jetzt()), 250);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(takt);
      this.race.schliessen();
    });
  }

  private leseAnsicht(): Ansicht {
    const wert = this.route.snapshot.queryParamMap.get('ansicht');
    return wert === 'start' || wert === 'ziel' || wert === 'ergebnis' ? wert : 'alles';
  }

  protected zeigt(teil: Exclude<Ansicht, 'alles'>): boolean {
    return this.ansicht() === 'alles' || this.ansicht() === teil;
  }

  protected phaseText(platz: Startplatz): string {
    return `${platz.phase.name} · ${klassenLabel(platz.phase.klasse)}`;
  }

  protected plan(platz: Startplatz): string {
    return uhrzeit(platz.geplantMs);
  }

  protected laufzeit(platz: Startplatz): string {
    return formatZeit(this.jetzt() - (platz.lauf?.startMs ?? this.jetzt()));
  }

  /** Taste F schaltet den Vollbildmodus um, sonst bleibt die Seite reine Anzeige. */
  @HostListener('document:keydown', ['$event'])
  protected taste(event: KeyboardEvent): void {
    if (event.key.toLowerCase() === 'f') {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen?.();
    }
  }
}
