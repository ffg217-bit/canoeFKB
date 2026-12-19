import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { klassenLabel } from '../data/class-catalog';
import { abschnitteDerStrecke } from '../data/abschnitte';
import { CompetitionLibrary, Phase } from '../data/competition-library';
import { GeraeteRolle, NetzInfo } from '../data/race.model';
import { RaceService } from '../data/race.service';
import { strafSekunden } from '../race/ergebnis';
import { TorAuswahl, TorRaster } from '../race/tor-raster';
import { Startplatz, formatZeit, istAufStrecke, istOffen, startplaetze, statusVon, uhrzeit } from '../race/zeiten';
import { sortierePhasen } from '../wizard/zeitplan-rules';

@Component({
  selector: 'app-device-page',
  imports: [RouterLink, TorRaster],
  template: `
    <p><a [routerLink]="['/apps/kanu/uebersicht', id]">← Zur Übersicht</a></p>

    <header class="kopf">
      <div>
        <h1>Gerät</h1>
        <p class="muted">Dieses Tablet oder Handy für den Rennbetrieb einrichten.</p>
      </div>
      <span class="live" [class.an]="race.verbunden()">{{ race.verbunden() ? 'Live verbunden' : 'Keine Live-Verbindung' }}</span>
    </header>

    @if (race.fehler(); as meldung) {
      <p class="errors" role="alert">{{ meldung }}</p>
    }

    <section class="card einstellung">
      <div class="row">
        <label>
          Gerätename
          <input type="text" [value]="einst().name" (change)="nameSetzen($event)" />
        </label>
        <label>
          Rolle
          <select (change)="rolleSetzen($event)">
            <option value="zeitnahme" [selected]="einst().rolle === 'zeitnahme'">Zeitnahme (Start und Ziel)</option>
            <option value="strafen" [selected]="einst().rolle === 'strafen'">Strafen (Torrichter)</option>
          </select>
        </label>
      </div>
      @if (einst().rolle === 'strafen') {
        @if (abschnitte().length > 0) {
          <label>
            Abschnitt (Sektor)
            <select (change)="abschnittWaehlen($event)">
              <option value="" [selected]="aktuellerAbschnitt() === ''">eigene Tore einstellen</option>
              @for (abschnitt of abschnitte(); track abschnitt.nr) {
                <option [value]="abschnitt.nr" [selected]="aktuellerAbschnitt() === '' + abschnitt.nr">
                  Abschnitt {{ abschnitt.nr }}: Tor {{ abschnitt.von }} bis {{ abschnitt.bis }}
                </option>
              }
            </select>
          </label>
        }
        <div class="row">
          <label>
            Erstes Tor des Abschnitts
            <input type="number" min="1" step="1" [value]="einst().torVon" (change)="torVonSetzen($event)" />
          </label>
          <label>
            Letztes Tor des Abschnitts
            <input type="number" min="1" step="1" [value]="einst().torBis ?? ''" (change)="torBisSetzen($event)" />
          </label>
        </div>
        <p class="muted small">Leer lassen heißt: bis zum letzten Tor. Dieses Gerät zeigt nur die Tore seines Abschnitts.</p>
      }
    </section>

    @if (competition(); as c) {
      @if (!c.startlisten) {
        <p class="card">Für diesen Wettkampf gibt es keine Startlisten.</p>
      } @else {
        @switch (einst().rolle) {
          @case ('zeitnahme') {
            <section class="card">
              <h2>Nächster Start</h2>
              @if (naechster(); as n) {
                <p class="gross-text">{{ n.startnr }} · {{ n.meldung.name }}, {{ n.meldung.vorname }}</p>
                <p class="muted">{{ phaseText(n.phase) }} · geplant {{ plan(n) }}</p>
                <div class="inline-actions">
                  <button type="button" class="btn-primary riesig" (click)="race.start(n.phase.id, n.meldung.id)">Start</button>
                  <button type="button" class="btn-secondary riesig" (click)="race.kennzeichen(n.phase.id, n.meldung.id, 'DNS', null)">
                    Nicht gestartet
                  </button>
                </div>
              } @else {
                <p class="muted">Keine offenen Starts.</p>
              }
            </section>

            <section class="card">
              <h2>Auf der Strecke</h2>
              @for (platz of aufStrecke(); track platz.meldung.id + platz.phase.id) {
                <div class="zeile">
                  <span><strong>{{ platz.startnr }}</strong> {{ platz.meldung.name }}, {{ platz.meldung.vorname }}</span>
                  <span class="lauf">{{ laufzeit(platz) }}</span>
                  <button type="button" class="btn-primary riesig" (click)="race.ziel(platz.phase.id, platz.meldung.id)">Ziel</button>
                </div>
              } @empty {
                <p class="muted">Niemand auf der Strecke.</p>
              }
            </section>
          }

          @case ('strafen') {
            <section class="card">
              <label>
                Phase
                <select (change)="phaseWaehlen($event)">
                  @for (eintrag of phasen(); track eintrag.id) {
                    <option [value]="eintrag.id" [selected]="eintrag.id === phase()?.id">{{ phaseText(eintrag) }}</option>
                  }
                </select>
              </label>
            </section>

            <section class="card">
              <h2>Auf der Strecke</h2>
              <div class="auswahl">
                @for (platz of aufStrecke(); track platz.meldung.id + platz.phase.id) {
                  <button
                    type="button"
                    class="starter"
                    [class.aktiv]="platz.meldung.id === gewaehlt()"
                    (click)="gewaehlt.set(platz.meldung.id)"
                  >
                    <strong>{{ platz.startnr }}</strong> {{ platz.meldung.name }}
                  </button>
                } @empty {
                  <p class="muted">Niemand auf der Strecke. Über „Alle Starter" lässt sich jeder Starter wählen.</p>
                }
              </div>
              <details>
                <summary>Alle Starter dieser Phase</summary>
                <div class="auswahl">
                  @for (platz of phasenStarter(); track platz.meldung.id) {
                    <button
                      type="button"
                      class="starter"
                      [class.aktiv]="platz.meldung.id === gewaehlt()"
                      (click)="gewaehlt.set(platz.meldung.id)"
                    >
                      <strong>{{ platz.startnr }}</strong> {{ platz.meldung.name }}
                    </button>
                  }
                </div>
              </details>
            </section>

            @if (auswahl(); as a) {
              <section class="card">
                <h2>#{{ a.startnr }} {{ a.meldung.name }}, {{ a.meldung.vorname }}</h2>
                <p class="muted">Strafen bisher: {{ summe(a) }} s · Tore {{ von() }} bis {{ bis() }}</p>
                @if (bis() >= von()) {
                  <app-tor-raster
                    [von]="von()"
                    [bis]="bis()"
                    [werte]="a.lauf?.strafen ?? leer"
                    [richtungen]="richtungen()"
                    [gesperrt]="gesperrt()"
                    (gewaehlt)="torSetzen($event, a)"
                  />
                  <div class="inline-actions">
                    <button type="button" class="btn-secondary" [disabled]="gesperrt()" (click)="restNull(a)">
                      Fehlende Tore meines Abschnitts auf 0
                    </button>
                  </div>
                } @else {
                  <p class="muted">Kein Tor im eingestellten Abschnitt.</p>
                }
              </section>
            }
          }
        }
      }
    }

    <section class="card">
      <h2>Adressen für Tablets im WLAN</h2>
      @if (netz(); as n) {
        @if (n.imNetz) {
          <ul>
            @for (adresse of n.adressen; track adresse.adresse) {
              <li>
                <code>http://{{ adresse.adresse }}:{{ n.webPort }}/apps/kanu/geraet/{{ id }}</code>
                <span class="muted small"> ({{ adresse.name }})</span>
              </li>
            }
          </ul>
          <p class="muted small">Alle Geräte müssen im selben WLAN sein. Beim ersten Start fragt die Windows-Firewall nach Zugriff.</p>
        } @else {
          <p class="muted">
            Der Server läuft nur auf diesem Rechner. Für Tablets stoppe ihn und starte mit <code>npm run start:netz</code>.
          </p>
        }
      } @else {
        <p class="muted">Netzwerkinformationen werden geladen …</p>
      }
    </section>
  `,
  styles: `
    .kopf {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 1rem;
    }

    .live {
      align-self: flex-start;
      padding: 0.2rem 0.7rem;
      font-size: 0.85rem;
      color: #92400e;
      background: #fef3c7;
      border-radius: 999px;
    }

    .live.an {
      color: #166534;
      background: #dcfce7;
    }

    section {
      margin-bottom: 1rem;
    }

    .einstellung {
      display: grid;
      gap: 0.75rem;
    }

    .gross-text {
      margin: 0;
      font-size: 1.8rem;
    }

    .riesig {
      padding: 1rem 2rem;
      font-size: 1.25rem;
    }

    .zeile {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.5rem 0;
      border-bottom: 1px solid #e5e7eb;
    }

    .lauf {
      margin-left: auto;
      font-size: 1.4rem;
      font-variant-numeric: tabular-nums;
    }

    .auswahl {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0.5rem 0;
    }

    .starter {
      min-height: 3rem;
      padding: 0.5rem 1rem;
      background: #fff;
      border: 1px solid #d1d5db;
      border-radius: 10px;
    }

    .starter.aktiv {
      color: #fff;
      background: #0b57d0;
      border-color: #0b57d0;
    }
  `,
})
export class DevicePage {
  private readonly route = inject(ActivatedRoute);
  private readonly library = inject(CompetitionLibrary);
  private readonly http = inject(HttpClient);
  protected readonly race = inject(RaceService);

  protected readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly einst = this.race.geraet;
  protected readonly leer: Record<string, number> = {};
  protected readonly netz = signal<NetzInfo | null>(null);
  protected readonly gewaehlt = signal('');
  private readonly gewaehltePhase = signal('');
  private readonly jetzt = signal(Date.now());

  protected readonly competition = computed(() => this.library.find(this.id));
  protected readonly phasen = computed(() => sortierePhasen(this.competition()?.zeitplan ?? []));

  protected readonly phase = computed<Phase | undefined>(() => {
    const phasen = this.phasen();
    const stand = this.race.stand();
    return (
      phasen.find((eintrag) => eintrag.id === this.gewaehltePhase()) ??
      phasen.find((eintrag) => statusVon(stand, eintrag.id) === 'laeuft') ??
      phasen.find((eintrag) => statusVon(stand, eintrag.id) !== 'offiziell') ??
      phasen[0]
    );
  });
  protected readonly gesperrt = computed(() => {
    const aktuell = this.phase();
    return !aktuell || statusVon(this.race.stand(), aktuell.id) === 'offiziell';
  });

  private readonly alle = computed(() => {
    const wettkampf = this.competition();
    return wettkampf ? startplaetze(wettkampf, this.race.stand()) : [];
  });
  protected readonly naechster = computed(() => this.alle().find((platz) => istOffen(platz, this.race.stand())));
  protected readonly aufStrecke = computed(() => {
    const aktuell = this.phase();
    const alle = this.alle().filter((platz) => istAufStrecke(platz));
    // Zeitnahme sieht alle Phasen, der Strafen-Modus nur die gewählte.
    const gefiltert = this.einst().rolle === 'strafen' && aktuell ? alle.filter((platz) => platz.phase.id === aktuell.id) : alle;
    return gefiltert.sort((a, b) => (a.lauf?.startMs ?? 0) - (b.lauf?.startMs ?? 0));
  });
  protected readonly phasenStarter = computed(() => {
    const aktuell = this.phase();
    return this.alle()
      .filter((platz) => platz.phase.id === aktuell?.id)
      .sort((a, b) => a.position - b.position);
  });
  protected readonly auswahl = computed(
    () => this.phasenStarter().find((platz) => platz.meldung.id === this.gewaehlt()),
  );

  protected readonly richtungen = computed(() => this.competition()?.strecke.richtungen ?? []);
  protected readonly abschnitte = computed(() => {
    const strecke = this.competition()?.strecke;
    return strecke && strecke.richtungen.length > 0 ? abschnitteDerStrecke(strecke) : [];
  });
  protected readonly aktuellerAbschnitt = computed(() => {
    const einstellung = this.einst();
    const treffer = this.abschnitte().find(
      (abschnitt) => abschnitt.von === einstellung.torVon && abschnitt.bis === (einstellung.torBis ?? abschnitt.bis),
    );
    return treffer ? String(treffer.nr) : '';
  });

  protected readonly von = computed(() => Math.max(1, this.einst().torVon));
  protected readonly bis = computed(() => {
    const tore = this.competition()?.strecke.tore ?? 0;
    return Math.min(tore, this.einst().torBis ?? tore);
  });

  constructor() {
    this.race.oeffnen(this.id);
    const takt = setInterval(() => this.jetzt.set(this.race.jetzt()), 250);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(takt);
      this.race.schliessen();
    });
    this.http.get<NetzInfo>('/api/netz').subscribe({ next: (info) => this.netz.set(info) });
  }

  protected phaseText(phase: Phase): string {
    return `${phase.name} · ${klassenLabel(phase.klasse)} · ${phase.startzeit}`;
  }

  protected plan(platz: Startplatz): string {
    return uhrzeit(platz.geplantMs);
  }

  protected laufzeit(platz: Startplatz): string {
    return formatZeit(this.jetzt() - (platz.lauf?.startMs ?? this.jetzt()));
  }

  protected summe(platz: Startplatz): number {
    return strafSekunden(platz.lauf);
  }

  protected phaseWaehlen(event: Event): void {
    this.gewaehltePhase.set((event.target as HTMLSelectElement).value);
    this.gewaehlt.set('');
  }

  protected abschnittWaehlen(event: Event): void {
    const nr = Number((event.target as HTMLSelectElement).value);
    const abschnitt = this.abschnitte().find((eintrag) => eintrag.nr === nr);
    if (abschnitt) {
      this.race.geraetSpeichern({ ...this.einst(), torVon: abschnitt.von, torBis: abschnitt.bis });
    }
  }

  protected nameSetzen(event: Event): void {
    const name = (event.target as HTMLInputElement).value.trim();
    this.race.geraetSpeichern({ ...this.einst(), name: name === '' ? 'Gerät' : name });
  }

  protected rolleSetzen(event: Event): void {
    const rolle: GeraeteRolle = (event.target as HTMLSelectElement).value === 'strafen' ? 'strafen' : 'zeitnahme';
    this.race.geraetSpeichern({ ...this.einst(), rolle });
  }

  protected torVonSetzen(event: Event): void {
    const wert = Number((event.target as HTMLInputElement).value);
    this.race.geraetSpeichern({ ...this.einst(), torVon: Number.isInteger(wert) && wert >= 1 ? wert : 1 });
  }

  protected torBisSetzen(event: Event): void {
    const roh = (event.target as HTMLInputElement).value;
    const wert = Number(roh);
    this.race.geraetSpeichern({ ...this.einst(), torBis: roh === '' || !Number.isInteger(wert) || wert < 1 ? null : wert });
  }

  protected torSetzen(auswahl: TorAuswahl, platz: Startplatz): void {
    this.race.strafen(platz.phase.id, platz.meldung.id, { [String(auswahl.torNr)]: auswahl.wert });
  }

  protected restNull(platz: Startplatz): void {
    const fehlend: Record<string, number | null> = {};
    for (let tor = this.von(); tor <= this.bis(); tor++) {
      if (platz.lauf?.strafen[String(tor)] === undefined) fehlend[String(tor)] = 0;
    }
    if (Object.keys(fehlend).length > 0) this.race.strafen(platz.phase.id, platz.meldung.id, fehlend);
  }
}
