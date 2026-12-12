import { Component, computed, inject, input } from '@angular/core';
import { ALTERSKLASSEN, BOOTSKLASSEN, klassenListe, saisonjahr } from '../../data/class-catalog';
import { CompetitionLibrary, KlassenAuswahl } from '../../data/competition-library';
import { validateKlassen } from '../klassen-rules';

@Component({
  selector: 'app-klassen-step',
  template: `
    <section>
      <h3>Bootsklassen</h3>
      <div class="checks">
        @for (boot of boote; track boot.id) {
          <label class="check">
            <input type="checkbox" [checked]="gewaehlt('boote', boot.id)" (change)="umschalten('boote', boot.id, $event)" />
            {{ boot.label }}
          </label>
        }
      </div>
    </section>

    <section>
      <h3>Altersklassen</h3>
      <div class="checks">
        @for (altersklasse of altersklassen; track altersklasse.id) {
          <label class="check">
            <input type="checkbox" [checked]="gewaehlt('alter', altersklasse.id)" (change)="umschalten('alter', altersklasse.id, $event)" />
            {{ altersklasse.label }}
          </label>
        }
      </div>
      <p class="muted small">
        Die Altersklasse ergibt sich aus dem Alter im Kalenderjahr (Saison {{ saison() }}) und nicht aus dem
        Geburtstag am Wettkampftag.
      </p>
    </section>

    <div>
      <button type="button" class="btn-secondary" (click)="vorschlag()">
        Vorschlag: alle Bootsklassen, U12 bis Leistungsklasse
      </button>
    </div>

    @if (klassen().length > 0) {
      <section>
        <p><strong>{{ klassen().length }} Klassen</strong> werden angelegt:</p>
        <div class="tags">
          @for (klasse of klassen(); track klasse.key) {
            <span class="tag">{{ klasse.label }}</span>
          }
        </div>
      </section>
    }

    @if (ergebnis().errors.length > 0) {
      <ul class="errors" role="alert">
        @for (error of ergebnis().errors; track error) {
          <li>{{ error }}</li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
  `,
})
export class KlassenStep {
  readonly competitionId = input.required<string>();

  private readonly library = inject(CompetitionLibrary);

  protected readonly boote = BOOTSKLASSEN;
  protected readonly altersklassen = ALTERSKLASSEN;

  protected readonly competition = computed(() => this.library.find(this.competitionId()));
  protected readonly klassen = computed(() => {
    const wettkampf = this.competition();
    return wettkampf ? klassenListe(wettkampf.klassen) : [];
  });
  protected readonly saison = computed(() => saisonjahr(this.competition()?.von ?? ''));
  protected readonly ergebnis = computed(() => validateKlassen(this.competition()));

  protected gewaehlt(feld: 'boote' | 'alter', id: string): boolean {
    return this.competition()?.klassen[feld].includes(id) ?? false;
  }

  protected umschalten(feld: 'boote' | 'alter', id: string, event: Event): void {
    const wettkampf = this.competition();
    if (!wettkampf) return;

    const angehakt = (event.target as HTMLInputElement).checked;
    const aktuell = wettkampf.klassen[feld];
    const neu = angehakt ? [...aktuell, id] : aktuell.filter((eintrag) => eintrag !== id);
    const auswahl: KlassenAuswahl = { ...wettkampf.klassen };
    auswahl[feld] = neu;
    this.library.update(wettkampf.id, { klassen: auswahl });
  }

  protected vorschlag(): void {
    this.library.update(this.competitionId(), {
      klassen: {
        boote: BOOTSKLASSEN.map((boot) => boot.id),
        alter: ['U12', 'U14', 'U16', 'U18', 'LK'],
      },
    });
  }
}
