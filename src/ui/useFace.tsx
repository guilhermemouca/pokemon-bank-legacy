import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import Target from '@react-spectrum/s2/icons/Target';
import { loadPokemonTable, type Bootstrap } from '../data/catalog';
import type { SpriteSize } from '../modules/origin-dex/Sprite';
import { Faces } from './Faces';
import { Tile } from './Tile';

export type FaceOf = (species: string | null, form?: string | null, size?: SpriteSize) => ReactNode;

/** Desenha um Pokémon pelo identificador da espécie e, se houver, da forma ("espécie/forma"). Sem espécie definida, um símbolo. */
export function useFace(data: Bootstrap | null): FaceOf {
  const [varieties, setVarieties] = useState<ReadonlyMap<string, number>>(new Map());
  useEffect(() => {
    let alive = true;
    loadPokemonTable().then((t) => { if (alive) setVarieties(new Map(t.rows.map(([id, , ident]) => [ident, id]))); }, () => undefined);
    return () => { alive = false; };
  }, []);
  const species = useMemo(() => new Map(data?.species.map((s) => [s.identifier, s.id])), [data]);
  return useCallback((ident, form, size = 48) => {
    const key = ident?.split('/')[0];
    const id = key ? species.get(key) : undefined;
    if (!data || id === undefined) return <Tile tone="gray" size="L"><Target /></Tile>;
    const formKey = (form ?? ident)?.split('/')[1];
    const own = formKey ? varieties.get(`${key}-${formKey}`) : undefined;
    return <Faces sprites={data.sprites} size={size} faces={[{ id: own ?? id, species: id, ...(formKey && !own ? { formKey } : {}) }]} />;
  }, [data, species, varieties]);
}
