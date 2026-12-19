import { Component, computed, inject, input } from '@angular/core';
import { abschnitteDerStrecke } from '../../data/abschnitte';
import { CompetitionLibrary, Strecke, TorRichtung } from '../../data/competition-library';
import { validateStrecke } from '../strecke-rules';

@Component({
  selector: 'app-strecke-step',
  template: `
    <div class="row">
      <label>
        Anzahl Tore
        <input type="number" min="1" step="1" [value]="zeige(strecke()?.tore)" (input)="toreSetzen($event)" />
      </label>
      <label>
        davon Aufwärtstore
        <input
          type="number"
          min="0"
          step="1"
          [disabled]="mitTorliste()"
          [value]="zeige(strecke()?.aufwaerts)"
          (input)="setze('aufwaerts', $event)"
        />
        @if (mitTorliste()) {
          <span class="muted small">Ergibt sich aus der Torliste.</span>
        }
      </label>
    </div>

    <div class="row">
      <label>
        Länge der Strecke (m)
        <input type="number" min="1" step="1" [value]="zeige(strecke()?.laenge)" (input)="setze('laenge', $event)" />
      </label>
      <label>
        Abstand letztes Tor zum Ziel (m)
        <input
          type="number"
          min="0"
          step="1"
          [value]="zeige(strecke()?.zielabstand)"
          (input)="setze('zielabstand', $event)"
        />
      </label>
    </div>

    @if (toreAnzahl() > 0) {
      <section class="card torliste">
        <h3>Tore und Abschnitte</h3>
        <p class="muted small">
          Grün = abwärts, rot = aufwärts. Ein Abschnitt endet an einer Sektor-Hütte (Haken unter dem Tor). Torrichter-Geräte
          bekommen später genau die Tore ihres Abschnitts angezeigt.
        </p>
        <div class="inline-actions">
          @if (!mitTorliste()) {
            <button type="button" class="btn-primary" (click)="torlisteAnlegen()">Torliste anlegen</button>
          } @else {
            <button type="button" class="btn-secondary" (click)="richtungenVerteilen()">Aufwärtstore gleichmäßig verteilen</button>
            <button type="button" class="btn-secondary" (click)="torlisteLeeren()">Torliste verwerfen</button>
          }
          <label class="abschnitte">
            Abschnitte
            <select (change)="abschnitteTeilen($event)">
              <option value="" selected>gleichmäßig teilen …</option>
              @for (anzahl of teilungen; track anzahl) {
                <option [value]="anzahl">{{ anzahl }} Abschnitte</option>
              }
            </select>
          </label>
        </div>

        @if (mitTorliste()) {
          <div class="tore">
            @for (richtung of strecke()?.richtungen ?? []; track $index; let i = $index) {
              <div class="tor" [class.auf]="richtung === 'auf'" [class.ab]="richtung === 'ab'">
                <button type="button" class="richtung" (click)="richtungWechseln(i)" [title]="richtung === 'auf' ? 'aufwärts' : 'abwärts'">
                  {{ i + 1 }} {{ richtung === 'auf' ? '↑' : '↓' }}
                </button>
                <label class="ende">
                  <input
                    type="checkbox"
                    [checked]="istAbschnittsende(i + 1)"
                    [disabled]="i + 1 === toreAnzahl()"
                    (change)="abschnittWechseln(i + 1)"
                  />
                  Ende
                </label>
              </div>
            }
          </div>
        }

        @if (abschnitte().length > 0) {
          <p class="muted small">
            @for (abschnitt of abschnitte(); track abschnitt.nr) {
              Abschnitt {{ abschnitt.nr }}: Tor {{ abschnitt.von }} bis {{ abschnitt.bis }}@if (!$last) {
                ·
              }
            }
          </p>
        }
      </section>
    }

    @if (ergebnis().errors.length > 0) {
      <ul class="errors" role="alert">
        @for (error of ergebnis().errors; track error) {
          <li>{{ error }}</li>
        }
      </ul>
    }

    @if (ergebnis().hints.length > 0) {
      <div class="hints">
        <strong>Hinweise zum Regelprofil</strong>
        <ul>
          @for (hint of ergebnis().hints; track hint) {
            <li>{{ hint }}</li>
          }
        </ul>
        <p class="muted small">Hinweise sperren nichts. Gespeichert wird trotzdem.</p>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }

    .torliste {
      display: grid;
      gap: 0.75rem;
    }

    .abschnitte {
      min-width: 12rem;
    }

    .tore {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
      gap: 0.4rem;
    }

    .tor {
      display: grid;
      gap: 0.2rem;
      padding: 0.3rem;
      border-radius: 10px;
      border: 1px solid #e5e7eb;
    }

    .tor.ab {
      background: #ecfdf5;
      border-color: #a7f3d0;
    }

    .tor.auf {
      background: #fef2f2;
      border-color: #fecaca;
    }

    .richtung {
      min-height: 2.2rem;
      background: #fff;
      border: 1px solid #d1d5db;
      border-radius: 8px;
    }

    .ende {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.8rem;
    }
  `,
})
export class StreckeStep {
  readonly competitionId = input.required<string>();

  private readonly library = inject(CompetitionLibrary);

  protected readonly teilungen = [2, 3, 4, 5, 6];
  protected readonly competition = computed(() => this.library.find(this.competitionId()));
  protected readonly strecke = computed(() => this.competition()?.strecke);
  protected readonly ergebnis = computed(() => validateStrecke(this.competition()));
  protected readonly toreAnzahl = computed(() => this.strecke()?.tore ?? 0);
  protected readonly mitTorliste = computed(() => (this.strecke()?.richtungen.length ?? 0) > 0);
  protected readonly abschnitte = computed(() => {
    const aktuell = this.strecke();
    return aktuell && this.mitTorliste() ? abschnitteDerStrecke(aktuell) : [];
  });

  protected zeige(wert: number | null | undefined): string {
    return wert === null || wert === undefined ? '' : String(wert);
  }

  private speichern(strecke: Strecke): void {
    this.library.update(this.competitionId(), { strecke });
  }

  protected setze(feld: 'aufwaerts' | 'laenge' | 'zielabstand', event: Event): void {
    const aktuell = this.strecke();
    if (!aktuell) return;

    const roh = (event.target as HTMLInputElement).value;
    const neu: Strecke = { ...aktuell };
    neu[feld] = roh === '' ? null : Number(roh);
    this.speichern(neu);
  }

  protected toreSetzen(event: Event): void {
    const aktuell = this.strecke();
    if (!aktuell) return;

    const roh = (event.target as HTMLInputElement).value;
    const tore = roh === '' ? null : Number(roh);
    const neu: Strecke = { ...aktuell, tore };

    // Eine vorhandene Torliste wächst oder schrumpft mit der Torzahl.
    if (aktuell.richtungen.length > 0 && tore !== null && Number.isInteger(tore) && tore >= 1) {
      const richtungen: TorRichtung[] = Array.from({ length: tore }, (_, index) => aktuell.richtungen[index] ?? 'ab');
      neu.richtungen = richtungen;
      neu.sektoren = aktuell.sektoren.filter((ende) => ende < tore);
      neu.aufwaerts = richtungen.filter((richtung) => richtung === 'auf').length;
    }
    this.speichern(neu);
  }

  protected torlisteAnlegen(): void {
    const aktuell = this.strecke();
    const tore = aktuell?.tore ?? 0;
    if (!aktuell || !Number.isInteger(tore) || tore < 1) return;

    const aufwaerts = Math.min(aktuell.aufwaerts ?? 0, tore);
    const richtungen = this.verteilen(tore, aufwaerts);
    this.speichern({ ...aktuell, richtungen, aufwaerts });
  }

  protected richtungenVerteilen(): void {
    const aktuell = this.strecke();
    const tore = aktuell?.tore ?? 0;
    if (!aktuell || tore < 1) return;

    const aufwaerts = aktuell.richtungen.filter((richtung) => richtung === 'auf').length;
    this.speichern({ ...aktuell, richtungen: this.verteilen(tore, aufwaerts) });
  }

  /** Verteilt die Aufwärtstore gleichmäßig über die Strecke. */
  private verteilen(tore: number, aufwaerts: number): TorRichtung[] {
    const richtungen: TorRichtung[] = Array.from({ length: tore }, () => 'ab');
    for (let k = 0; k < aufwaerts; k++) {
      const index = Math.min(tore - 1, Math.floor(((k + 0.5) * tore) / aufwaerts));
      richtungen[index] = 'auf';
    }
    return richtungen;
  }

  protected torlisteLeeren(): void {
    const aktuell = this.strecke();
    if (aktuell) this.speichern({ ...aktuell, richtungen: [], sektoren: [] });
  }

  protected richtungWechseln(index: number): void {
    const aktuell = this.strecke();
    if (!aktuell) return;

    const richtungen: TorRichtung[] = aktuell.richtungen.map((richtung, i) =>
      i === index ? (richtung === 'auf' ? 'ab' : 'auf') : richtung,
    );
    this.speichern({ ...aktuell, richtungen, aufwaerts: richtungen.filter((richtung) => richtung === 'auf').length });
  }

  protected istAbschnittsende(tor: number): boolean {
    return tor === this.toreAnzahl() || (this.strecke()?.sektoren.includes(tor) ?? false);
  }

  protected abschnittWechseln(tor: number): void {
    const aktuell = this.strecke();
    if (!aktuell || tor >= this.toreAnzahl()) return;

    const sektoren = aktuell.sektoren.includes(tor)
      ? aktuell.sektoren.filter((ende) => ende !== tor)
      : [...aktuell.sektoren, tor].sort((a, b) => a - b);
    this.speichern({ ...aktuell, sektoren });
  }

  protected abschnitteTeilen(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const anzahl = Number(select.value);
    select.value = '';

    const aktuell = this.strecke();
    const tore = this.toreAnzahl();
    if (!aktuell || !Number.isInteger(anzahl) || anzahl < 2 || tore < anzahl) return;

    const sektoren = Array.from({ length: anzahl - 1 }, (_, index) => Math.round(((index + 1) * tore) / anzahl));
    this.speichern({ ...aktuell, sektoren: [...new Set(sektoren)].filter((ende) => ende >= 1 && ende < tore) });
  }
}
