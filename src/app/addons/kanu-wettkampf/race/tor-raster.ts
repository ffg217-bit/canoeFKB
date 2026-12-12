import { Component, computed, input, output } from '@angular/core';

export interface TorAuswahl {
  torNr: number;
  /** null = Eintrag wieder löschen */
  wert: number | null;
}

/** Raster mit einem Feld je Tor und den drei Strafwerten 0, 2 und 50. */
@Component({
  selector: 'app-tor-raster',
  template: `
    <div class="raster">
      @for (tor of tore(); track tor) {
        <div class="tor" [class.fehlt]="wertFuer(tor) === undefined">
          <span class="nr">{{ tor }}</span>
          @for (wert of optionen; track wert) {
            <button
              type="button"
              class="wert"
              [class.aktiv]="wertFuer(tor) === wert"
              [class.fuenfzig]="wert === 50"
              [disabled]="gesperrt()"
              (click)="waehlen(tor, wert)"
            >
              {{ wert }}
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .raster {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
      gap: 0.5rem;
    }

    .tor {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.35rem 0.5rem;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
    }

    .tor.fehlt {
      border-color: #fcd34d;
      background: #fffbeb;
    }

    .nr {
      min-width: 1.8rem;
      font-weight: 600;
    }

    .wert {
      flex: 1;
      min-height: 2.6rem;
      color: #374151;
      background: #fff;
      border: 1px solid #d1d5db;
      border-radius: 8px;
    }

    .wert.aktiv {
      color: #fff;
      background: #166534;
      border-color: #166534;
    }

    .wert.aktiv.fuenfzig {
      background: #b91c1c;
      border-color: #b91c1c;
    }
  `,
})
export class TorRaster {
  readonly von = input.required<number>();
  readonly bis = input.required<number>();
  readonly werte = input.required<Record<string, number>>();
  readonly gesperrt = input(false);
  readonly gewaehlt = output<TorAuswahl>();

  protected readonly optionen = [0, 2, 50];
  protected readonly tore = computed(() => {
    const liste: number[] = [];
    for (let tor = this.von(); tor <= this.bis(); tor++) liste.push(tor);
    return liste;
  });

  protected wertFuer(tor: number): number | undefined {
    return this.werte()[String(tor)];
  }

  protected waehlen(tor: number, wert: number): void {
    // Ein zweiter Klick auf den gewählten Wert nimmt den Eintrag zurück.
    this.gewaehlt.emit({ torNr: tor, wert: this.wertFuer(tor) === wert ? null : wert });
  }
}
