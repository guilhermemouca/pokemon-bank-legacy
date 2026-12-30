import type { ReactNode } from 'react';
import { Accordion, AccordionItem, AccordionItemPanel, AccordionItemTitle } from '@react-spectrum/s2/Accordion';
import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { ISSUES_URL, REPO_URL } from '../app/links';
import { GUIDES } from '../domain/assistant';
import { PageTitle, Portrait } from '../ui/Assistant';
import { SectionIndex } from '../ui/Toolbox';
import { BANK_DEADLINE } from '../domain/special';
import './about.css';

const deadline = new Date(BANK_DEADLINE).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

const MODULES: [title: string, href: string, text: string][] = [
  ['Origin Living Dex', '#/origin-living-dex', 'Um exemplar de cada espécie e forma, de preferência com a origem mais antiga. Mostra o jogo, o local e o caminho até o HOME.'],
  ['HOME Challenges', '#/home-challenges', 'Os desafios do Pokémon HOME, com requisitos e níveis.'],
  ['Move Dex', '#/move-dex', 'Movimentos e quais Pokémon os aprendem.'],
  ['Ability Dex', '#/ability-dex', 'Habilidades e quais Pokémon as têm.'],
  ['Special Pokémon', '#/special-pokemon', 'Exemplares especiais: eventos, Pokémon de N, Shadow Pokémon purificados e outros.'],
  ['Hall da Fama', '#/hall-of-fame', 'O time campeão de cada save, lido dos arquivos dos seus Pokémon.'],
  ['Pokémon GO Living Dex', '#/go-living-dex', 'O que você já enviou do GO ao HOME e o que está disponível agora.'],
  ['Capture Planner', '#/capture-planner', 'As próximas capturas que valem a pena e a sua lista de tarefas.'],
];

const FAQ: [question: string, answer: ReactNode][] = [
  ['Onde fica meu progresso?', <>Neste navegador, neste aparelho. Limpar os dados do site apaga tudo, então <Link href="#/settings?section=backup">exporte um backup</Link> de vez em quando.</>],
  ['Como uso em outro aparelho?', <>Exporte o backup e restaure o arquivo no outro aparelho, ou ative a sincronização com o <Link href="#/settings?section=drive">Google Drive</Link>.</>],
  ['Funciona sem internet?', <>Sim, para o que você já abriu. Para garantir, toque em “Baixar tudo” em <Link href="#/settings?section=offline">Uso offline e instalação</Link>. Capas dos jogos, Google Drive e a agenda do Pokémon GO sempre precisam de conexão.</>],
  ['O que muda quando o Pokémon Bank encerrar?', <>O encerramento está marcado para {deadline}, no horário do seu aparelho. O site continua funcionando, e o que dependia do Bank passa a constar como encerrado.</>],
  ['Marcar aqui altera meus jogos ou o HOME?', 'Não. O site é uma lista de controle: não acessa sua conta Nintendo, seus saves nem o Pokémon HOME.'],
  ['Encontrei uma informação errada. E agora?', <>Conte qual é o Pokémon, o que está errado e, se possível, a fonte, em <Link href={ISSUES_URL} target="_blank" rel="noreferrer">Relatar um problema</Link>.</>],
];

const TERMS: [term: string, text: string][] = [
  ['Origem', 'O jogo em que o Pokémon foi capturado, recebido ou chocado. Não muda com transferências.'],
  ['Origin Mark', 'O símbolo que o HOME e os jogos recentes mostram para indicar a origem.'],
  ['OT', 'Original Trainer: o treinador que obteve o Pokémon.'],
  ['Obtido', 'Você tem o exemplar.'],
  ['Registrado', 'Consta no seu Pokémon HOME.'],
  ['Pendente', 'Você conferiu e ainda não tem.'],
  ['Não avaliado', 'Você ainda não informou nada.'],
  ['Faltante', 'Tudo que conta e ainda não foi obtido ou registrado, avaliado ou não.'],
];

const SERVICES: [name: string, text: string][] = [
  ['GitHub Pages', 'hospeda o site.'],
  ['jsDelivr e GitHub', 'fornecem os sprites, os símbolos e parte dos dados do Pokémon GO.'],
  ['Adobe Fonts', 'fornece a fonte da interface.'],
  ['Nintendo e Pokémon Showdown', 'fornecem capas dos jogos, retratos de treinadores e os da Brigette e do Willow, nas telas que os mostram.'],
  ['pokemon-go-api e PoGoAPI', 'fornecem a lista de espécies, na tela do Pokémon GO.'],
  ['Google', 'só ao abrir a seção Google Drive ou se você já ativou a sincronização. O site acessa apenas a própria pasta de dados no Drive e guarda o e-mail da conta neste aparelho.'],
];

const SECTIONS = [
  { id: 'ab-modules', label: 'O que há em cada tela' }, { id: 'ab-guides', label: 'Quem ajuda você' }, { id: 'ab-faq', label: 'Perguntas frequentes' }, { id: 'ab-terms', label: 'Termos usados' },
  { id: 'ab-privacy', label: 'Privacidade' }, { id: 'ab-limits', label: 'O que ainda falta' }, { id: 'ab-credits', label: 'Fontes e créditos' },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section aria-labelledby={id} className={'page-card about-section ' + style({ font: 'body' })}>
    <h2 id={id} tabIndex={-1} className={style({ font: 'heading', margin: 0 })}>{title}</h2>
    {children}
  </section>;
}

export default function About() {
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 720 })}>
      <PageTitle>Ajuda e sobre</PageTitle>
      <SectionIndex items={SECTIONS} onSelect={(id) => { const h = document.getElementById(id); h?.focus({ preventScroll: true }); h?.scrollIntoView({ block: 'start' }); }} />
      <p className={style({ font: 'body', margin: 0 })}>
        O PokéBridge ajuda a completar coleções do Pokémon HOME, com prioridade para o que depende do Pokémon Bank. É gratuito e não oficial.
      </p>
      <Section id="ab-modules" title="O que há em cada tela">
        <dl className="about-list">{MODULES.map(([title, href, text]) => <div key={href}><dt><Link href={href}>{title}</Link></dt><dd>{text}</dd></div>)}</dl>
      </Section>
      <Section id="ab-guides" title="Quem ajuda você">
        <ul className="about-guides">
          <li><Portrait guide={GUIDES.brigette} size={64} zoom={2} /><p><strong>Brigette</strong> é a anfitriã do Pokémon Bank nos jogos. Aqui, ela resume o que é mais urgente e dá dicas em cada tela.</p></li>
          <li><Portrait guide={GUIDES.willow} size={64} zoom={2} /><p><strong>Professor Willow</strong> é o professor do Pokémon GO. Ele cuida da tela do GO e avisa o que está disponível agora.</p></li>
        </ul>
        <p>Os recados são textos deste site, não falas dos jogos. Você pode escondê-los em <Link href="#/settings?section=navigation">Interface e navegação</Link>.</p>
      </Section>
      <Section id="ab-faq" title="Perguntas frequentes">
        <Accordion allowsMultipleExpanded>
          {FAQ.map(([question, answer]) => <AccordionItem key={question} id={question}>
            <AccordionItemTitle>{question}</AccordionItemTitle>
            <AccordionItemPanel><p className={style({ font: 'body', margin: 0 })}>{answer}</p></AccordionItemPanel>
          </AccordionItem>)}
        </Accordion>
      </Section>
      <Section id="ab-terms" title="Termos usados">
        <dl className="about-list">{TERMS.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}</dl>
      </Section>
      <Section id="ab-privacy" title="Privacidade">
        <p>Não há conta, anúncios nem ferramentas de análise de uso. Seu progresso, perfis e arquivos não são enviados a nenhum servidor do projeto: ele não tem um.</p>
        <p>Para funcionar, o navegador se conecta aos serviços abaixo, que recebem dados técnicos de acesso, como o endereço IP:</p>
        <ul>{SERVICES.map(([name, text]) => <li key={name}><strong>{name}</strong>: {text}</li>)}</ul>
      </Section>
      <Section id="ab-limits" title="O que ainda falta">
        <ul>
          <li>Locais de captura de Scarlet, Violet e Legends: Z-A ainda não estão no catálogo de encontros.</li>
          <li>Nem todo movimento e habilidade da lista tem o registro no HOME confirmado por uma fonte.</li>
          <li>Informações sem confirmação aparecem identificadas como hipótese, ausentes ou conflitantes.</li>
        </ul>
      </Section>
      <Section id="ab-credits" title="Fontes e créditos">
        <p>Os dados de espécies, encontros e movimentos derivam da <Link href="https://pokeapi.co/" target="_blank" rel="noreferrer">PokéAPI</Link> (licença BSD-3-Clause). Sprites, símbolos e capas vêm de PokeAPI/sprites, pokesprite, PKHeX, Pokémon Showdown, Libretro Thumbnails e Nintendo. São exibidos por referência, sem cópia neste site.</p>
        <p>A lista completa, com datas de consulta e divergências, está em <Link href={`${REPO_URL}/blob/main/docs/DATA_SOURCES.md`} target="_blank" rel="noreferrer">Fontes de dados</Link>.</p>
        <p>Pokémon e os nomes relacionados são marcas dos respectivos titulares. Este projeto não tem fins comerciais nem afiliação com Nintendo, Game Freak, Creatures ou The Pokémon Company.</p>
      </Section>
      <p className={style({ font: 'body-sm', margin: 0 })}>
        {`Versão ${__APP_VERSION__} · `}<Link href="#/changelog">Histórico de versões</Link> · <Link href={REPO_URL} target="_blank" rel="noreferrer">Código no GitHub</Link> · <Link href={ISSUES_URL} target="_blank" rel="noreferrer">Relatar um problema</Link>
      </p>
    </div>
  );
}
