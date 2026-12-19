import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { klassenLabel } from '../data/class-catalog';
import { CompetitionLibrary, Phase } from '../data/competition-library';
import { IRM_LISTE, IRM_TEXTE, Irm, Lauf, PHASEN_STATUS_LABELS, irmKuerzel } from '../data/race.model';
import { RaceService } from '../data/race.service';
import { eingetrageneTore, gesamtMs, strafSekunden } from '../race/ergebnis';
import { FolgelistePanel } from '../race/folgeliste-panel';
import { KontrollePanel } from '../race/kontrolle-panel';
import { TorAuswahl, TorRaster } from '../race/tor-raster';
import { Startplatz, formatZeit, parseZeitText, startplaetze, statusVon, uhrzeit } from '../race/zeiten';
import { formatDatum } from '../wizard/time-utils';
import { sortierePhasen } from '../wizard/zeitplan-rules';

@Component({
  selector: 'app-race-page',
  imports: [RouterLink, TorRaster, KontrollePanel, FolgelistePanel],
  template: `
    <p class="no-print">
      <a [routerLink]="['/apps/kanu/uebersicht', id]">← Zur Übersicht</a>
    </p>

    @if (competition(); as c) {
      <header class="kopf">
        <div>
          <h1>Rennbetrieb</h1>
          <p class="muted">{{ c.titel }}</p>
        </div>
        <span class="live" [class.an]="race.verbunden()">
          {{ race.verbunden() ? 'Live verbunden' : 'Keine Live-Verbindung' }}
        </span>
      </header>

      @if (race.fehler(); as meldung) {
        <p class="errors" role="alert">{{ meldung }}</p>
      }

      @if (!c.startlisten || phasen().length === 0) {
        <p class="card">Für diesen Wettkampf gibt es keine Startlisten. Sie entstehen im Wizard.</p>
      } @else {
        <div class="card leiste">
          <label>
            Phase
            <select (change)="phaseWaehlen($event)">
              @for (eintrag of phasen(); track eintrag.id) {
                <option [value]="eintrag.id" [selected]="eintrag.id === phase()?.id">{{ phaseTitel(eintrag) }}</option>
              }
            </select>
          </label>
          <span class="badge" [class]="status()">{{ statusText() }}</span>
          <span class="spacer"></span>
          @switch (status()) {
            @case ('geplant') {
              <button type="button" class="btn-secondary" (click)="statusSetzen('laeuft')">Phase starten</button>
            }
            @case ('laeuft') {
              <button type="button" class="btn-primary" (click)="statusSetzen('vorlaeufig')">Vorläufig setzen</button>
            }
            @case ('vorlaeufig') {
              <button type="button" class="btn-secondary" (click)="statusSetzen('laeuft')">Zurück auf Läuft</button>
            }
            @case ('kontrolliert') {
              <span class="muted small">Kontrolliert, siehe unten</span>
            }
            @case ('offiziell') {
              <button type="button" class="btn-secondary" (click)="wiederOeffnen()">Wieder öffnen</button>
            }
          }
        </div>

        @if (status() === 'offiziell') {
          <p class="hints">Diese Phase ist offiziell und gesperrt. Änderungen sind erst nach dem Wiederöffnen möglich.</p>
        }

        @if (phase(); as folgePhase) {
          @if (folgePhase.art !== 'lauf' && (plaetze().length === 0 || status() === 'geplant')) {
            <app-folgeliste-panel [competitionId]="id" [phase]="folgePhase" />
          }
        }

        <div class="table-wrap card">
          <table class="table">
            <thead>
              <tr>
                <th>Pos.</th>
                <th>Nr.</th>
                <th>Name</th>
                <th>Plan</th>
                <th>Fahrzeit</th>
                <th>Tore</th>
                <th>Strafen</th>
                <th>Gesamt</th>
                <th>Kennz.</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (platz of plaetze(); track platz.meldung.id) {
                <tr [class.gewaehlt]="platz.meldung.id === gewaehlt()" (click)="waehlen(platz.meldung.id)">
                  <td>{{ platz.position }}</td>
                  <td>{{ platz.startnr }}</td>
                  <td>
                    {{ platz.meldung.name }}, {{ platz.meldung.vorname }}<br />
                    <span class="muted small">{{ platz.meldung.verein }}</span>
                  </td>
                  <td>{{ plan(platz) }}</td>
                  <td>{{ zeit(platz.lauf) }}</td>
                  <td [class.unvollstaendig]="toreOffen(platz.lauf)">{{ toreText(platz.lauf) }}</td>
                  <td>{{ strafen(platz.lauf) }}</td>
                  <td>
                    <strong>{{ gesamt(platz.lauf) }}</strong>
                  </td>
                  <td>{{ kennzeichen(platz.lauf) }}</td>
                  <td class="aktion">
                    @if (platz.lauf?.irm) {
                      <span class="muted small">{{ irmText(platz.lauf) }}</span>
                    } @else if (!platz.lauf?.startMs) {
                      <button type="button" class="btn-primary klein" [disabled]="gesperrt()" (click)="start($event, platz)">
                        Start
                      </button>
                    } @else if (platz.lauf?.laufzeitMs === null) {
                      <button type="button" class="btn-primary klein" [disabled]="gesperrt()" (click)="ziel($event, platz)">
                        Ziel
                      </button>
                    } @else {
                      <span class="ok">✓</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (phase(); as aktuellePhase) {
          <app-kontrolle-panel [phase]="aktuellePhase" [regelprofil]="c.regelprofil" [starter]="plaetze()" />
        }

        @if (detail(); as d) {
          <section class="card detail">
            <h2>#{{ d.startnr }} {{ d.meldung.name }}, {{ d.meldung.vorname }}</h2>
            <p class="muted">{{ d.meldung.verein }} · {{ phaseTitel(d.phase) }}</p>

            <div class="row">
              <label>
                Fahrzeit (Sekunden, z. B. 92.45)
                <input type="text" [value]="zeitFeld(d.lauf)" [disabled]="gesperrt()" (change)="zeitSetzen($event, d)" />
              </label>
              <label>
                Kennzeichen
                <select [disabled]="gesperrt()" (change)="kennzeichenSetzen($event, d)">
                  <option value="" [selected]="!d.lauf?.irm">kein Kennzeichen</option>
                  @for (irm of irmListe; track irm) {
                    <option [value]="irm" [selected]="d.lauf?.irm === irm">{{ irmKurz(irm) }} · {{ irmTexte[irm] }}</option>
                  }
                </select>
              </label>
            </div>

            <h3>Strafen je Tor</h3>
            @if (tore() > 0) {
              @if ((d.lauf?.konflikte ?? leer2).length > 0) {
                <p class="errors" role="alert">
                  Widersprüchliche Eingaben bei Tor {{ (d.lauf?.konflikte ?? leer2).join(', ') }}. Bitte den richtigen Wert
                  antippen, dann ist der Konflikt geklärt. Vorher ist keine Kontrolle möglich.
                </p>
              }
              <app-tor-raster
                [von]="1"
                [bis]="tore()"
                [werte]="d.lauf?.strafen ?? leer"
                [richtungen]="richtungen()"
                [konflikte]="d.lauf?.konflikte ?? leer2"
                [gesperrt]="gesperrt()"
                (gewaehlt)="torSetzen($event, d)"
              />
              <div class="inline-actions">
                <button type="button" class="btn-secondary" [disabled]="gesperrt()" (click)="restNull(d)">
                  Fehlende Tore auf 0 setzen
                </button>
              </div>
            } @else {
              <p class="muted">Die Strecke hat keine Torzahl. Bitte im Wizard die Strecke ergänzen.</p>
            }
          </section>
        }
      }
    } @else {
      <p class="muted">Wettkampf wird geladen …</p>
    }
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

    .leiste {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 0.75rem;
      margin: 1rem 0;
    }

    .spacer {
      flex: 1;
    }

    .table-wrap {
      margin-bottom: 1rem;
    }

    tr.gewaehlt {
      background: #e8f0fe;
    }

    tbody tr {
      cursor: pointer;
    }

    .klein {
      padding: 0.4rem 0.9rem;
    }

    .ok {
      color: #166534;
      font-weight: 700;
    }

    .unvollstaendig {
      color: #92400e;
    }

    .detail {
      display: grid;
      gap: 1rem;
    }
  `,
})
export class RacePage {
  private readonly route = inject(ActivatedRoute);
  private readonly library = inject(CompetitionLibrary);
  protected readonly race = inject(RaceService);

  protected readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly irmListe = IRM_LISTE;
  protected readonly irmTexte = IRM_TEXTE;
  protected readonly leer: Record<string, number> = {};
  protected readonly leer2: number[] = [];
  protected readonly richtungen = computed(() => this.competition()?.strecke.richtungen ?? []);

  protected readonly competition = computed(() => this.library.find(this.id));
  protected readonly phasen = computed(() => sortierePhasen(this.competition()?.zeitplan ?? []));

  private readonly gewaehltePhase = signal('');
  protected readonly gewaehlt = signal('');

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

  protected readonly status = computed(() => {
    const aktuell = this.phase();
    return aktuell ? statusVon(this.race.stand(), aktuell.id) : 'geplant';
  });
  protected readonly statusText = computed(() => PHASEN_STATUS_LABELS[this.status()]);
  protected readonly gesperrt = computed(() => this.status() === 'offiziell');
  protected readonly tore = computed(() => this.competition()?.strecke.tore ?? 0);

  protected readonly plaetze = computed(() => {
    const wettkampf = this.competition();
    const aktuell = this.phase();
    if (!wettkampf || !aktuell) return [];
    return startplaetze(wettkampf, this.race.stand())
      .filter((platz) => platz.phase.id === aktuell.id)
      .sort((a, b) => a.position - b.position);
  });

  protected readonly detail = computed(() => this.plaetze().find((platz) => platz.meldung.id === this.gewaehlt()));

  constructor() {
    this.race.oeffnen(this.id);
    inject(DestroyRef).onDestroy(() => this.race.schliessen());
  }

  protected phaseTitel(phase: Phase): string {
    return `${phase.name} · ${klassenLabel(phase.klasse)} · ${formatDatum(phase.datum)} ${phase.startzeit}`;
  }

  protected phaseWaehlen(event: Event): void {
    this.gewaehltePhase.set((event.target as HTMLSelectElement).value);
    this.gewaehlt.set('');
  }

  protected waehlen(entryId: string): void {
    this.gewaehlt.set(this.gewaehlt() === entryId ? '' : entryId);
  }

  protected statusSetzen(status: string): void {
    const aktuell = this.phase();
    if (aktuell) this.race.phaseStatus(aktuell.id, status, '');
  }

  protected wiederOeffnen(): void {
    const aktuell = this.phase();
    if (!aktuell) return;
    const grund = window.prompt('Grund für das Wiederöffnen (wird protokolliert):');
    if (grund && grund.trim() !== '') this.race.phaseStatus(aktuell.id, 'vorlaeufig', grund.trim());
  }

  protected start(event: Event, platz: Startplatz): void {
    event.stopPropagation();
    this.race.start(platz.phase.id, platz.meldung.id);
  }

  protected ziel(event: Event, platz: Startplatz): void {
    event.stopPropagation();
    this.race.ziel(platz.phase.id, platz.meldung.id);
  }

  protected plan(platz: Startplatz): string {
    return uhrzeit(platz.geplantMs);
  }

  protected zeit(lauf: Lauf | undefined): string {
    return lauf?.laufzeitMs === null || lauf === undefined ? '–' : formatZeit(lauf.laufzeitMs);
  }

  protected zeitFeld(lauf: Lauf | undefined): string {
    return lauf?.laufzeitMs === null || lauf === undefined ? '' : formatZeit(lauf.laufzeitMs);
  }

  protected strafen(lauf: Lauf | undefined): string {
    return lauf ? String(strafSekunden(lauf)) : '–';
  }

  protected gesamt(lauf: Lauf | undefined): string {
    return formatZeit(gesamtMs(lauf));
  }

  protected toreText(lauf: Lauf | undefined): string {
    return this.tore() > 0 ? `${eingetrageneTore(lauf)}/${this.tore()}` : '–';
  }

  protected toreOffen(lauf: Lauf | undefined): boolean {
    return !!lauf && lauf.laufzeitMs !== null && eingetrageneTore(lauf) < this.tore();
  }

  protected irmKurz(irm: Irm): string {
    return irmKuerzel(irm, this.competition()?.regelprofil ?? null);
  }

  protected kennzeichen(lauf: Lauf | undefined): string {
    return lauf?.irm ? this.irmKurz(lauf.irm) : '';
  }

  protected irmText(lauf: Lauf | undefined): string {
    return lauf?.irm ? `${this.irmKurz(lauf.irm)} ${this.irmTexte[lauf.irm]}` : '';
  }

  protected zeitSetzen(event: Event, platz: Startplatz): void {
    const eingabe = (event.target as HTMLInputElement).value;
    const ms = parseZeitText(eingabe);
    if (ms === undefined) {
      this.race.fehler.set('Ungültige Zeit. Beispiele: 92.45 oder 1:32.45');
      return;
    }
    this.race.zeit(platz.phase.id, platz.meldung.id, ms);
  }

  protected kennzeichenSetzen(event: Event, platz: Startplatz): void {
    const wert = (event.target as HTMLSelectElement).value;
    this.race.kennzeichen(platz.phase.id, platz.meldung.id, wert === '' ? null : wert, null);
  }

  protected torSetzen(auswahl: TorAuswahl, platz: Startplatz): void {
    // Bei einem Konflikt legt der Wert fest, was gilt. Ein Löschen ist dort nicht möglich.
    if (platz.lauf?.konflikte.includes(auswahl.torNr) && auswahl.wert !== null) {
      this.race.konfliktLoesen(platz.phase.id, platz.meldung.id, auswahl.torNr, auswahl.wert);
      return;
    }
    this.race.strafen(platz.phase.id, platz.meldung.id, { [String(auswahl.torNr)]: auswahl.wert });
  }

  protected restNull(platz: Startplatz): void {
    const fehlend: Record<string, number | null> = {};
    for (let tor = 1; tor <= this.tore(); tor++) {
      if (platz.lauf?.strafen[String(tor)] === undefined) fehlend[String(tor)] = 0;
    }
    if (Object.keys(fehlend).length > 0) this.race.strafen(platz.phase.id, platz.meldung.id, fehlend);
  }
}
