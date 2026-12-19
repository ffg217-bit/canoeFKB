import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { klassenLabel } from '../data/class-catalog';
import { CompetitionLibrary, STATUS_LABELS, aktiveMeldungen } from '../data/competition-library';
import { PHASEN_STATUS_LABELS } from '../data/race.model';
import { RaceService } from '../data/race.service';
import { RULESETS } from '../data/rulesets';
import { istOffen, startplaetze, statusVon, uhrzeit } from '../race/zeiten';
import { formatDatum } from '../wizard/time-utils';
import { sortierePhasen } from '../wizard/zeitplan-rules';

interface PhasenZeile {
  id: string;
  titel: string;
  datum: string;
  start: string;
  boote: number;
  gestartet: number;
  fertig: number;
  status: string;
  statusText: string;
}

interface StartZeile {
  schluessel: string;
  zeit: string;
  startnr: number;
  name: string;
  phase: string;
}

@Component({
  selector: 'app-overview-page',
  imports: [RouterLink, DatePipe],
  template: `
    <p><a routerLink="/apps/kanu">← Zur Bibliothek</a></p>

    @if (competition(); as c) {
      <header>
        <span class="badge" [class]="c.status">{{ labels[c.status] }}</span>
        <h1>{{ c.titel }}</h1>
        <p class="muted">
          {{ c.ort || 'Ort offen' }} · {{ c.von | date: 'dd.MM.yyyy' }}
          @if (c.bis !== c.von) {
            bis {{ c.bis | date: 'dd.MM.yyyy' }}
          }
          @if (profil()) {
            · {{ profil() }}
          }
        </p>
        <div class="inline-actions">
          @if (c.status === 'geplant') {
            <button type="button" class="btn-primary" (click)="statusSetzen('aktiv')">Wettkampf aktivieren</button>
          }
          @if (c.status === 'aktiv') {
            <button type="button" class="btn-secondary" (click)="abschliessen()">Wettkampf abschließen</button>
          }
          <button type="button" class="btn-secondary" (click)="exportieren()">Exportieren</button>
        </div>
      </header>

      @if (c.status === 'abgeschlossen') {
        <p class="card">Dieser Wettkampf ist abgeschlossen und nur noch zum Ansehen offen.</p>
      }

      @if (c.status === 'aktiv' || c.status === 'abgeschlossen') {
        <div class="grid tiles">
          @if (c.status === 'aktiv') {
            <a class="card kachel" [routerLink]="['/apps/kanu/rennen', c.id]">
              <strong>Rennbetrieb</strong>
              <span class="muted">Start, Ziel, Strafen und Kennzeichen erfassen, Phasen freigeben.</span>
            </a>
            <a class="card kachel" [routerLink]="['/apps/kanu/startuhr', c.id]">
              <strong>Startuhr</strong>
              <span class="muted">Nächste Starter, Countdown und Startverzögerung.</span>
            </a>
          }
          <a class="card kachel" [routerLink]="['/apps/kanu/live', c.id]">
            <strong>Liveanzeige</strong>
            <span class="muted">Reine Anzeige für ein großes Display (Start, Ziel, Ergebnis).</span>
          </a>
          @if (c.status === 'aktiv') {
            <a class="card kachel" [routerLink]="['/apps/kanu/ausgabe', c.id]">
              <strong>Startnummernausgabe</strong>
              <span class="muted">Checkliste je Verein: Pass, Startgeld, Pfand, Rückgabe.</span>
            </a>
          }
          <a class="card kachel" [routerLink]="['/apps/kanu/ergebnisse', c.id]">
            <strong>Ergebnisse</strong>
            <span class="muted">Ergebnislisten je Klasse, mit Druckansicht.</span>
          </a>
          @if (c.status === 'aktiv') {
            <a class="card kachel" [routerLink]="['/apps/kanu/geraet', c.id]">
              <strong>Geräte</strong>
              <span class="muted">Tablets im WLAN für Strafen und Zeitnahme einrichten.</span>
            </a>
          }
        </div>
      }

      <div class="grid tiles">
        <div class="card">
          <strong>Strecke</strong>
          @if (c.strecke.tore !== null) {
            <p class="muted">
              {{ c.strecke.tore }} Tore, davon {{ c.strecke.aufwaerts }} aufwärts · {{ c.strecke.laenge }} m ·
              {{ c.strecke.zielabstand }} m bis zum Ziel
            </p>
          } @else {
            <p class="muted">Noch keine Strecke erfasst.</p>
          }
        </div>
        <div class="card">
          <strong>Meldungen</strong>
          <p class="muted">{{ aktiveAnzahl() }} Meldungen in {{ klassenMitMeldungen() }} Klasse(n).</p>
        </div>
        <div class="card">
          <strong>Einsprüche</strong>
          <p class="muted">{{ einsprueche().offen }} offen, {{ einsprueche().gesamt }} insgesamt.</p>
        </div>
      </div>

      <section class="block">
        <h2>Phasen</h2>
        @if (phasen().length > 0) {
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Phase</th>
                  <th>Datum</th>
                  <th>Start</th>
                  <th>Boote</th>
                  <th>Gestartet</th>
                  <th>Im Ziel</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                @for (phase of phasen(); track phase.id) {
                  <tr>
                    <td>{{ phase.titel }}</td>
                    <td>{{ phase.datum }}</td>
                    <td>{{ phase.start }}</td>
                    <td>{{ phase.boote }}</td>
                    <td>{{ phase.gestartet }}</td>
                    <td>{{ phase.fertig }}</td>
                    <td><span class="badge" [class]="phase.status">{{ phase.statusText }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="muted">Kein Zeitplan vorhanden.</p>
        }
      </section>

      <section class="block">
        <h2>Nächste Starts</h2>
        @if (naechsteStarts().length > 0) {
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Zeit</th>
                  <th>Nr.</th>
                  <th>Name</th>
                  <th>Phase</th>
                </tr>
              </thead>
              <tbody>
                @for (start of naechsteStarts(); track start.schluessel) {
                  <tr>
                    <td>{{ start.zeit }}</td>
                    <td>{{ start.startnr }}</td>
                    <td>{{ start.name }}</td>
                    <td>{{ start.phase }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="muted">Keine offenen Starts.</p>
        }
      </section>
    } @else if (library.loading()) {
      <p class="muted">Wird geladen …</p>
    } @else {
      <p>Wettkampf nicht gefunden.</p>
    }
  `,
  styles: `
    .tiles {
      margin-top: 1.5rem;
    }

    .block {
      margin-top: 1.5rem;
    }

    .kachel {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      color: inherit;
      text-decoration: none;
    }

    .kachel:hover {
      border-color: #0b57d0;
    }
  `,
})
export class OverviewPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly library = inject(CompetitionLibrary);
  private readonly race = inject(RaceService);

  protected readonly labels = STATUS_LABELS;
  private readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly competition = computed(() => this.library.find(this.id));

  protected readonly profil = computed(() => {
    const kennung = this.competition()?.regelprofil;
    return RULESETS.find((eintrag) => eintrag.id === kennung)?.label ?? '';
  });

  protected readonly klassenMitMeldungen = computed(
    () => {
      const wettkampf = this.competition();
      return new Set((wettkampf ? aktiveMeldungen(wettkampf) : []).map((meldung) => meldung.klasse)).size;
    },
  );

  protected readonly phasen = computed<PhasenZeile[]>(() => {
    const wettkampf = this.competition();
    if (!wettkampf) return [];
    const stand = this.race.stand();
    const plaetze = startplaetze(wettkampf, stand);

    return sortierePhasen(wettkampf.zeitplan).map((phase) => {
      const status = statusVon(stand, phase.id);
      const eigene = plaetze.filter((platz) => platz.phase.id === phase.id);
      return {
        id: phase.id,
        titel: `${phase.name} · ${klassenLabel(phase.klasse)}`,
        datum: formatDatum(phase.datum),
        start: phase.startzeit,
        boote: eigene.length,
        gestartet: eigene.filter((platz) => !!platz.lauf?.startMs).length,
        fertig: eigene.filter((platz) => platz.lauf?.laufzeitMs !== null && platz.lauf?.laufzeitMs !== undefined).length,
        status,
        statusText: PHASEN_STATUS_LABELS[status],
      };
    });
  });

  protected readonly naechsteStarts = computed<StartZeile[]>(() => {
    const wettkampf = this.competition();
    if (!wettkampf) return [];
    const stand = this.race.stand();

    return startplaetze(wettkampf, stand)
      .filter((platz) => istOffen(platz, stand))
      .slice(0, 5)
      .map((platz) => ({
        schluessel: `${platz.phase.id}-${platz.position}`,
        zeit: uhrzeit(platz.geplantMs),
        startnr: platz.startnr,
        name: `${platz.meldung.name}, ${platz.meldung.vorname}`,
        phase: `${platz.phase.name} · ${klassenLabel(platz.phase.klasse)}`,
      }));
  });

  protected readonly aktiveAnzahl = computed(() => {
    const wettkampf = this.competition();
    return wettkampf ? aktiveMeldungen(wettkampf).length : 0;
  });

  protected readonly einsprueche = computed(() => {
    const liste = this.race.stand().einsprueche;
    return { gesamt: liste.length, offen: liste.filter((eintrag) => eintrag.status === 'offen').length };
  });

  constructor() {
    this.race.oeffnen(this.id);
    inject(DestroyRef).onDestroy(() => this.race.schliessen());
  }

  protected statusSetzen(status: 'aktiv' | 'geplant' | 'abgeschlossen'): void {
    this.library.update(this.id, { status });
  }

  protected exportieren(): void {
    const hinweis =
      'Die Datei enthält alle Daten dieses Wettkampfs einschließlich Namen und Geburtsjahren der Athleten. ' +
      'Bitte nur an berechtigte Personen weitergeben. Jetzt exportieren?';
    if (window.confirm(hinweis)) {
      window.location.assign(`/api/competitions/${this.id}/export`);
    }
  }

  protected abschliessen(): void {
    if (window.confirm('Wettkampf abschließen? Danach ist er nur noch zum Ansehen offen.')) {
      this.statusSetzen('abgeschlossen');
    }
  }
}
