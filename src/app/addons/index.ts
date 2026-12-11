import { AddOn } from '../core/addons/addon.model';
import { kanuWettkampfAddOn } from './kanu-wettkampf/kanu.addon';

/**
 * Register aller Add-Ons. Ein neues Add-On wird hier eingetragen, sonst nirgends.
 */
export const ADDONS: readonly AddOn[] = [kanuWettkampfAddOn];
