import { Routes } from '@angular/router';

/**
 * Vertrag zwischen der Vereins-Hülle und einem Add-On.
 * Ein Add-On liefert nur Beschreibung und Routen. Die Hülle lädt es erst bei Bedarf.
 */
export interface AddOn {
  /** Eindeutige technische Kennung, z. B. 'kanu-wettkampf'. */
  readonly id: string;
  /** Anzeigename in Navigation und Kacheln. */
  readonly title: string;
  /** Ein Satz für die Kachel auf der Startseite. */
  readonly description: string;
  /** URL-Teil: das Add-On liegt unter /apps/<path>. */
  readonly path: string;
  /** Lädt die Routen des Add-Ons (lazy). */
  readonly loadRoutes: () => Promise<Routes>;
}
