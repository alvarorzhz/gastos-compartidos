import { useEffect, useState } from 'react';

/*
 * «Lo que usáis» (Ajustes): funciones que cada uno puede apagar en su móvil para tener la app
 * más limpia. Apagar solo las esconde; no borra nada y se vuelven a encender cuando se quiera.
 * Se guarda en el móvil (localStorage), así que cada uno decide lo suyo.
 */
export type Feature = 'retos' | 'deseos' | 'mapa' | 'historias' | 'coach';

export const FEATURES: { id: Feature; title: string; meta: string }[] = [
  { id: 'retos', title: 'Retos de pareja', meta: 'Proponer retos y verlos en Presupuesto' },
  { id: 'deseos', title: 'Deseos y caprichos', meta: 'La pestaña Deseos de Presupuesto' },
  { id: 'mapa', title: 'Mapa', meta: 'La pestaña Mapa de Gastos y guardar dónde pagasteis' },
  { id: 'historias', title: 'Historias del mes y del año', meta: 'Las tarjetas de Inicio y los resúmenes en historia' },
  { id: 'coach', title: 'Coach de Personal', meta: 'La nota del mes y los consejos de Personal' },
];

const KEY = 'gastos.funcionesApagadas';
const EVENT = 'gastos:funciones';

/** Las funciones apagadas, leídas de lo guardado (lo que no se entienda se ignora). */
export function parseOff(raw: string | null): Set<Feature> {
  if (!raw) return new Set();
  try {
    const list = JSON.parse(raw) as unknown;
    if (!Array.isArray(list)) return new Set();
    const known = new Set<string>(FEATURES.map((f) => f.id));
    return new Set(list.filter((x): x is Feature => typeof x === 'string' && known.has(x)));
  } catch {
    return new Set();
  }
}

/** Lo apagado en este móvil (para que los avisos al móvil también se lo salten). */
export function readOff(): Set<Feature> {
  try {
    return parseOff(localStorage.getItem(KEY));
  } catch {
    return new Set();
  }
}

/** ¿Está encendida? Sin nada guardado, todas lo están. */
export function isOn(feature: Feature): boolean {
  return !readOff().has(feature);
}

export function setFeature(feature: Feature, on: boolean) {
  const off = readOff();
  if (on) off.delete(feature);
  else off.add(feature);
  try {
    localStorage.setItem(KEY, JSON.stringify([...off]));
  } catch {
    // Sin almacenamiento: dura hasta cerrar la app.
  }
  window.dispatchEvent(new Event(EVENT));
  // Los avisos al móvil de lo apagado tampoco deben llegar: se apunta en el servidor.
  void import('./push').then((m) => m.syncMutedFeatures());
}

/** Devuelve una función para saber si algo está encendido, y vuelve a pintar al cambiarlo. */
export function useFeatures(): (feature: Feature) => boolean {
  const [off, setOff] = useState(readOff);
  useEffect(() => {
    const update = () => setOff(readOff());
    window.addEventListener(EVENT, update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener(EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return (feature) => !off.has(feature);
}
