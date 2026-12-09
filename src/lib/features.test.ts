import { describe, expect, it } from 'vitest';
import { parseOff } from './features';

describe('parseOff', () => {
  it('sin nada guardado, todo encendido', () => {
    expect(parseOff(null).size).toBe(0);
  });
  it('lee las funciones apagadas', () => {
    expect([...parseOff('["mapa","coach"]')]).toEqual(['mapa', 'coach']);
  });
  it('ignora lo que no conoce o no se entiende', () => {
    expect([...parseOff('["mapa","nada",3]')]).toEqual(['mapa']);
    expect(parseOff('{roto').size).toBe(0);
    expect(parseOff('{"a":1}').size).toBe(0);
  });
});
