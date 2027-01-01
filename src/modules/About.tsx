import type { ReactNode } from 'react';
import { Accordion, AccordionItem, AccordionItemPanel, AccordionItemTitle } from '@react-spectrum/s2/Accordion';
import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { ISSUES_URL, REPO_URL } from '../app/links';
import { GUIDES } from '../domain/assistant';
import { PageTitle, Portrait } from '../ui/Assistant';
import { SectionIndex } from '../ui/Toolbox';
import { BANK_DEADLINE } from '../domain/special';
import Apps from '@react-spectrum/s2/icons/Apps';
import CheckmarkCircle from '@react-spectrum/s2/icons/CheckmarkCircle';
import Clock from '@react-spectrum/s2/icons/Clock';
import Cloud from '@react-spectrum/s2/icons/Cloud';
import Data from '@react-spectrum/s2/icons/Data';
import DeviceMobile from '@react-spectrum/s2/icons/DeviceMobile';
import Download from '@react-spectrum/s2/icons/Download';
import Feedback from '@react-spectrum/s2/icons/Feedback';
import GlobeGrid from '@react-spectrum/s2/icons/GlobeGrid';
import HelpCircle from '@react-spectrum/s2/icons/HelpCircle';
import Image from '@react-spectrum/s2/icons/Image';
import InfoCircle from '@react-spectrum/s2/icons/InfoCircle';
import Lock from '@react-spectrum/s2/icons/Lock';
import Location from '@react-spectrum/s2/icons/Location';
import Home from '@react-spectrum/s2/icons/Home';
import People from '@react-spectrum/s2/icons/People';
import RadioButton from '@react-spectrum/s2/icons/RadioButton';
import Search from '@react-spectrum/s2/icons/Search';
import SaveFloppy from '@react-spectrum/s2/icons/SaveFloppy';
import Target from '@react-spectrum/s2/icons/Target';
import Tag from '@react-spectrum/s2/icons/Tag';
import Text from '@react-spectrum/s2/icons/Text';
import User from '@react-spectrum/s2/icons/User';
import AlertTriangle from '@react-spectrum/s2/icons/AlertTriangle';
import Heart from '@react-spectrum/s2/icons/Heart';
import MediaOffline from '@react-spectrum/s2/icons/MediaOffline';
import CloseCircle from '@react-spectrum/s2/icons/CloseCircle';
import { RouteTile, Tile } from '../ui/Tile';
import type { Tone } from '../app/icons';
import type { RouteId } from '../app/routes';
import './about.css';

type Art = [tone: Tone, icon: typeof Apps];
const Mark = ({ art: [tone, Icon], size = 'S' }: { art: Art; size?: 'S' | 'M' }) => <Tile tone={tone} size={size}><Icon /></Tile>;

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

const FAQ: [art: Art, question: string, answer: ReactNode][] = [
  [['blue', SaveFloppy], 'Onde fica meu progresso?', <>Neste navegador, neste aparelho. Limpar os dados do site apaga tudo, então <Link href="#/settings?section=backup">exporte um backup</Link> de vez em quando.</>],
  [['indigo', DeviceMobile], 'Como uso em outro aparelho?', <>Exporte o backup e restaure o arquivo no outro aparelho, ou ative a sincronização com o <Link href="#/settings?section=drive">Google Drive</Link>.</>],
  [['turquoise', Download], 'Funciona sem internet?', <>Sim, para o que você já abriu. Para garantir, toque em “Baixar tudo” em <Link href="#/settings?section=offline">Uso offline e instalação</Link>. Capas dos jogos, Google Drive e a agenda do Pokémon GO sempre precisam de conexão.</>],
  [['red', Clock], 'O que muda quando o Pokémon Bank encerrar?', <>O encerramento está marcado para {deadline}, no horário do seu aparelho. O site continua funcionando, e o que dependia do Bank passa a constar como encerrado.</>],
  [['green', Lock], 'Marcar aqui altera meus jogos ou o HOME?', 'Não. O site é uma lista de controle: não acessa sua conta Nintendo, seus saves nem o Pokémon HOME.'],
  [['orange', Feedback], 'Encontrei uma informação errada. E agora?', <>Conte qual é o Pokémon, o que está errado e, se possível, a fonte, em <Link href={ISSUES_URL} target="_blank" rel="noreferrer">Relatar um problema</Link>.</>],
];

const TERMS: [art: Art, term: string, text: string][] = [
  [['green', Location], 'Origem', 'O jogo em que o Pokémon foi capturado, recebido ou chocado. Não muda com transferências.'],
  [['purple', Tag], 'Origin Mark', 'O símbolo que o HOME e os jogos recentes mostram para indicar a origem.'],
  [['indigo', User], 'OT', 'Original Trainer: o treinador que obteve o Pokémon.'],
  [['red', CheckmarkCircle], 'Obtido', 'Você tem o exemplar.'],
  [['turquoise', Home], 'Registrado', 'Consta no seu Pokémon HOME.'],
  [['orange', CloseCircle], 'Pendente', 'Você conferiu e ainda não tem.'],
  [['gray', RadioButton], 'Não avaliado', 'Você ainda não informou nada.'],
  [['pink', Target], 'Faltante', 'Tudo que conta e ainda não foi obtido ou registrado, avaliado ou não.'],
];

const SERVICES: [art: Art, name: string, text: string][] = [
  [['gray', GlobeGrid], 'GitHub Pages', 'hospeda o site.'],
  [['orange', Image], 'jsDelivr e GitHub', 'fornecem os sprites, os símbolos e parte dos dados do Pokémon GO.'],
  [['red', Text], 'Adobe Fonts', 'fornece a fonte da interface.'],
  [['magenta', People], 'Nintendo e Pokémon Showdown', 'fornecem capas dos jogos, retratos de treinadores e os da Brigette e do Willow, nas telas que os mostram.'],
  [['green', Data], 'pokemon-go-api e PoGoAPI', 'fornecem a lista de espécies, na tela do Pokémon GO.'],
  [['blue', Cloud], 'Google', 'só ao abrir a seção Google Drive ou se você já ativou a sincronização. O site acessa apenas a própria pasta de dados no Drive e guarda o e-mail da conta neste aparelho e a autorização, por até 1 hora, só na aba aberta.'],
];

const SECTION_ART: Record<string, Art> = {
  'ab-modules': ['red', Apps], 'ab-guides': ['magenta', People], 'ab-faq': ['cyan', HelpCircle], 'ab-terms': ['purple', Tag], 'ab-privacy': ['green', Lock], 'ab-limits': ['orange', AlertTriangle], 'ab-credits': ['pink', Heart],
};

const SECTIONS = [
  { id: 'ab-modules', label: 'O que há em cada tela' }, { id: 'ab-guides', label: 'Quem ajuda você' }, { id: 'ab-faq', label: 'Perguntas frequentes' }, { id: 'ab-terms', label: 'Termos usados' },
  { id: 'ab-privacy', label: 'Privacidade' }, { id: 'ab-limits', label: 'O que ainda falta' }, { id: 'ab-credits', label: 'Fontes e créditos' },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section aria-labelledby={id} className={'page-card about-section ' + style({ font: 'body' })}>
    <h2 id={id} tabIndex={-1} className={'about-title ' + style({ font: 'heading', margin: 0 })}><Mark art={SECTION_ART[id]!} size="M" />{title}</h2>
    {children}
  </section>;
}

export default function About() {
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 960 })}>
      <PageTitle>Ajuda e sobre</PageTitle>
      <SectionIndex items={SECTIONS} onSelect={(id) => { const h = document.getElementById(id); h?.focus({ preventScroll: true }); h?.scrollIntoView({ block: 'start' }); }} />
      <p className={style({ font: 'body', margin: 0 })}>
        O PokéBridge ajuda a completar coleções do Pokémon HOME, com prioridade para o que depende do Pokémon Bank. É gratuito e não oficial.
      </p>
      <Section id="ab-modules" title="O que há em cada tela">
        <ul className="about-modules">{MODULES.map(([title, href, text]) => <li key={href}><RouteTile id={href.slice(2) as RouteId} size="L" /><Link href={href}>{title}</Link><span>{text}</span></li>)}</ul>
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
          {FAQ.map(([art, question, answer]) => <AccordionItem key={question} id={question}>
            <AccordionItemTitle><span className="about-title"><Mark art={art} />{question}</span></AccordionItemTitle>
            <AccordionItemPanel><p className={style({ font: 'body', margin: 0 })}>{answer}</p></AccordionItemPanel>
          </AccordionItem>)}
        </Accordion>
      </Section>
      <Section id="ab-terms" title="Termos usados">
        <dl className="about-list">{TERMS.map(([art, term, text]) => <div key={term}><dt className="about-title"><Mark art={art} />{term}</dt><dd>{text}</dd></div>)}</dl>
      </Section>
      <Section id="ab-privacy" title="Privacidade">
        <p>Não há conta, anúncios nem ferramentas de análise de uso. Seu progresso, perfis e arquivos não são enviados a nenhum servidor do projeto: ele não tem um.</p>
        <p>Para funcionar, o navegador se conecta aos serviços abaixo, que recebem dados técnicos de acesso, como o endereço IP:</p>
        <ul className="about-icons">{SERVICES.map(([art, name, text]) => <li key={name}><Mark art={art} /><span><strong>{name}</strong>: {text}</span></li>)}</ul>
      </Section>
      <Section id="ab-limits" title="O que ainda falta">
        <ul className="about-icons">
          <li><Mark art={['green', Search]} /><span>Locais de captura de Scarlet, Violet e Legends: Z-A ainda não estão no catálogo de encontros.</span></li>
          <li><Mark art={['purple', MediaOffline]} /><span>Nem todo movimento e habilidade da lista tem o registro no HOME confirmado por uma fonte.</span></li>
          <li><Mark art={['orange', InfoCircle]} /><span>Informações sem confirmação aparecem identificadas como hipótese, ausentes ou conflitantes.</span></li>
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
