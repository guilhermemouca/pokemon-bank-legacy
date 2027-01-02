import type { ReactNode } from 'react';
import type { MvEntry } from '../../catalog/mv';
import { loadLearnGeneration, type Bootstrap } from '../../data/catalog';
import { generationOf } from '../../data/ease';
import { baseVg, hopsToHome, rankLearners, wildKey, type Pick } from '../../domain/easiest';
import { SWITCH_VGS, hasBit, type LearnOption, type MoveView } from '../../domain/movedex';
import type { MethodPrefs } from '../../progress/method-prefs';
import type { ProgressStore } from '../../progress/store';
import type { RegistryStore } from '../../progress/registry-store';
import { Easiest, PickCard } from '../../ui/Easiest';
import { TypeTag } from '../../ui/TypeTag';
import { learnText } from './labels';

const SOURCE = { 'frlg-switch': { id: 'fireredswitch', name: 'FireRed / LeafGreen (Switch)' }, go: { id: 'go', name: 'Pokémon GO' } } as const;
const SHOWN = 4;

/** Quem ensina este movimento com menos trabalho, e que outros faltantes o mesmo Pokémon aprende no mesmo jogo. */
export function MoveEase({ view, views, entry, options, data, store, prefs, moveDex }: {
  view: MoveView; views: readonly MoveView[]; entry: MvEntry | undefined; options: readonly LearnOption[]; data: Bootstrap; store: ProgressStore; prefs: MethodPrefs; moveDex: RegistryStore;
}) {
  const bases = [...new Set(options.map((o) => baseVg(o.vg)))].filter((b) => hopsToHome(b) !== null);
  const also = async (picks: readonly Pick[]) => {
    const missing = new Map(views.filter((v) => v.key !== view.key && v.eligibility === 'eligible' && moveDex.statusOf(v.key) !== 'registered').map((v) => [v.row.id, v]));
    const wanted = new Map(picks.map((p) => [wildKey(p.pokemonId, p.base), p]));
    const out = new Map<string, ReactNode>();
    for (const gen of new Set(picks.map((p) => generationOf(p.base, data)))) {
      const learn = await loadLearnGeneration(gen);
      for (const [key, p] of wanted) {
        if (generationOf(p.base, data) !== gen) continue;
        const ids = new Set<number>();
        for (const [vg, methods] of Object.entries(learn[p.pokemonId] ?? {})) if (baseVg(Number(vg)) === p.base) for (const list of Object.values(methods)) for (const e of list) ids.add(Array.isArray(e) ? e[0] : e);
        // em jogo antigo só conta o que não dá para conseguir em jogo de Switch
        const found = [...ids].flatMap((id) => missing.get(id) ?? []).filter((v) => p.hops === 0 || !SWITCH_VGS.some((g) => hasBit(v.row.vgMask, g - 1))).sort((a, b) => a.row.id - b.row.id);
        if (found.length) out.set(key, <span className="ease-chips">Também falta e ele aprende: {found.slice(0, SHOWN).map((v) => <TypeTag key={v.key} typeId={v.row.typeId} label={v.row.name} />)}{found.length > SHOWN && `+${found.length - SHOWN}`}</span>);
      }
    }
    return out;
  };
  const routes = entry?.routes ?? [];
  const lead = routes.length > 0 && <ul className="ease-list" aria-label="Sem o Bank, documentado pela comunidade">
    {routes.map((r) => {
      const sp = data.species.find((s) => s.identifier === r.species);
      return sp && <PickCard key={`${r.source}-${r.species}`} data={data} id={sp.id} species={sp.id} name={r.formNote ? `${sp.name} (${r.formNote})` : sp.name} game={SOURCE[r.source]}
        facts={[`transfira no nível ${r.minLevel}${r.maxLevel ? `–${r.maxLevel}` : ' ou mais'}`, 'sem o Bank', 'documentado pela comunidade']} />;
    })}
  </ul>;
  return <Easiest data={data} store={store} prefs={prefs} bases={bases} lead={lead || undefined} also={also}
    rank={(env, storable) => rankLearners(options, storable, env)} how={(p) => learnText(p.method, p.level)} />;
}
