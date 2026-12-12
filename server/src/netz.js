import { networkInterfaces } from 'node:os';

/** IPv4-Adressen dieses Rechners im lokalen Netz (ohne 127.0.0.1). */
export function netzAdressen() {
  const liste = [];
  for (const [name, infos] of Object.entries(networkInterfaces())) {
    for (const info of infos ?? []) {
      if ((info.family === 'IPv4' || info.family === 4) && !info.internal) {
        liste.push({ name, adresse: info.address });
      }
    }
  }
  return liste;
}
