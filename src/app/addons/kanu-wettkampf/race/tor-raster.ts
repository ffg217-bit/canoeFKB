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
        <div
          class="tor"
          [class.fehlt]="wertFuer(tor) === undefined"
          [class.konflikt]="istKonflikt(tor)"
          [title]="istKonflikt(tor) ? 'Zwei Geräte widersprechen sich, bitte einen Wert festlegen' : ''"
        >
          <span class="nr" [class.ab]="richtungFuer(tor) === 'ab'" [class.auf]="richtungFuer(tor) === 'auf'">
            {{ tor }}{{ richtungFuer(tor) === 'auf' ? '↑' : richtungFuer(tor) === 'ab' ? '↓' : '' }}
          </span>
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

    .tor.konflikt {
      border-color: #dc2626;
      background: #fef2f2;
    }

    .nr {
      min-width: 2.6rem;
      padding: 0.15rem 0.3rem;
      font-weight: 600;
      text-align: center;
      border-radius: 6px;
    }

    .nr.ab {
      color: #166534;
      background: #dcfce7;
    }

    .nr.auf {
      color: #991b1b;
      background: #fee2e2;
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
  /** Richtung je Tor ('ab' oder 'auf'), Index 0 gehört zu Tor 1. Leer = unbekannt. */
  readonly richtungen = input<readonly string[]>([]);
  /** Tore mit widersprüchlichen Eingaben. */
  readonly konflikte = input<readonly number[]>([]);
  readonly gewaehlt = output<TorAuswahl>();

  protected readonly optionen = [0, 2, 50];
  protected readonly tore = computed(() => {
    const liste: number[] = [];
    for (let tor = this.von(); tor <= this.bis(); tor++) liste.push(tor);
    return liste;
  });

  protected richtungFuer(tor: number): string | undefined {
    return this.richtungen()[tor - 1];
  }

  protected istKonflikt(tor: number): boolean {
    return this.konflikte().includes(tor);
  }

  protected wertFuer(tor: number): number | undefined {
    return this.werte()[String(tor)];
  }

  protected waehlen(tor: number, wert: number): void {
    // Ein zweiter Klick auf den gewählten Wert nimmt den Eintrag zurück.
    // Bei einem Konflikt gilt der angetippte Wert, auch wenn er schon der aktuelle ist.
    this.gewaehlt.emit({ torNr: tor, wert: !this.istKonflikt(tor) && this.wertFuer(tor) === wert ? null : wert });
  }
}
