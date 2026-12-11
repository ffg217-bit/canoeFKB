import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ADDONS } from '../addons';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  template: `
    <h1>Vereinsübersicht</h1>
    <p class="muted">
      Hier entsteht später die allgemeine Übersicht für den Verein. Funktionen kommen als
      Add-Ons dazu. Wähle ein Add-On:
    </p>

    <div class="grid">
      @for (addon of addons; track addon.id) {
        <a class="card tile" [routerLink]="['/apps', addon.path]">
          <strong>{{ addon.title }}</strong>
          <span class="muted">{{ addon.description }}</span>
        </a>
      }
    </div>
  `,
  styles: `
    .tile {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      color: inherit;
      text-decoration: none;
    }

    .tile:hover {
      border-color: #0b57d0;
    }
  `,
})
export class HomePage {
  protected readonly addons = ADDONS;
}
