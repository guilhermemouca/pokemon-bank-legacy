import { describe,expect,it } from 'vitest';
import { rankSpots, type Spot } from '../src/domain/rank-spots';
function spot(game:string, chance:number|null, steps:number, method='Walk'):Spot {
  return {entry:{start:game,steps,acquisition:'encounter',best:{verdict:'allowed'}},line:{chance,location:'Route 5',method,conditions:['Time Night']}} as unknown as Spot;
}
describe('Locais de captura por origem resultante',()=>{
  const direct=spot('red',20,2), indirect=spot('crystal',40,3), tie=spot('yellow',40,2);
  const items=[direct,indirect,tie,spot('gold',null,3),spot('red',100,2,'Gift')];
  it('mistura rotas, desempata por etapas e mantém taxas separadas',()=>{
    expect(rankSpots(items,new Set(),'').map(x=>x.entry.start)).toEqual(['yellow','crystal','red','gold']);
  });
  it('permite desligar vários jogos e pesquisar condições',()=>{
    expect(rankSpots(items,new Set(['yellow','gold']),'night')).toEqual([indirect,direct]);
    expect(rankSpots(items,new Set(),'route 1')).toEqual([]);
  });
  it('exclui bloqueios e não recomenda uma evolução como captura da espécie',()=>{
    const unavailable=spot('blue',100,1);
    unavailable.entry.routeStatus='blocked';
    const evo=spot('gold',90,3);
    evo.entry.acquisition='evolution';
    expect(rankSpots([unavailable,evo],new Set(),'')).toEqual([]);
  });
});
