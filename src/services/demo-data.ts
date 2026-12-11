import type { ChannelId, Status } from '../domain/rules';

/** Dados de demonstração, todos fictícios. `d` é o deslocamento em dias a partir de hoje. */
export interface DemoPost {
  d: number | null;
  hora: string;
  status: Status;
  titulo: string;
  texto: string;
  tags: string[];
  canal?: ChannelId;
  imagem?: string;
  erro?: string;
}
export interface DemoClient {
  nome: string;
  tags: string[];
  relogio: string;
  geracoes: number;
  geracoesHoje: number;
  atividade: Array<{ hora: string; texto: string }>;
  posts: DemoPost[];
}

const FALHA = 'Canal sem resposta em 10 s. Nada foi publicado nem cobrado.';

export const DEMO_CLIENTS: DemoClient[] = [
  {
    nome: 'Padaria Trigo & Brasa',
    tags: ['padaria', 'grajaú'],
    relogio: '14:20',
    geracoes: 15,
    geracoesHoje: 4,
    atividade: [
      { hora: '13:00', texto: 'Falha ao publicar: Pão de queijo recheado' },
      { hora: '11:00', texto: 'Publicado na demo: Marmita de sexta: feijoada leve' },
      { hora: '09:00', texto: 'Publicado na demo: Bolo de fubá, fatia a R$ 6' },
      { hora: '07:30', texto: 'Publicado na demo: Pão francês saindo agora' },
    ],
    posts: [
      { d: -1, hora: '08:30', status: 'no-ar', titulo: 'Quinta de pão integral', texto: 'Quinta é dia de pão integral de fermentação longa. Sai às 8h, e o cheiro chega antes de você abrir a porta.', tags: ['padaria', 'grajaú', 'pãointegral'] },
      { d: -1, hora: '17:30', status: 'no-ar', titulo: 'Lanche da tarde', texto: 'Pão na chapa com manteiga e um café coado na hora. Das 17h30 às 19h, no balcão da Trigo & Brasa.', tags: ['lanchedatarde', 'padaria', 'grajaú'] },
      { d: 0, hora: '07:30', status: 'no-ar', titulo: 'Pão francês saindo agora', texto: 'A fornada das 7h20 está saindo. Passe antes do trabalho e leve o pão ainda quente para o café da manhã.', tags: ['pãofrancês', 'padaria', 'grajaú'], canal: 'ig-stories' },
      { d: 0, hora: '09:00', status: 'no-ar', titulo: 'Bolo de fubá, fatia a R$ 6', texto: 'Bolo de fubá da receita da casa, fatia a R$ 6. Combina com café coado, e a primeira forma acaba cedo.', tags: ['bolodefubá', 'cafédamanhã', 'grajaú'], imagem: 'bolo' },
      { d: 0, hora: '11:00', status: 'no-ar', titulo: 'Marmita de sexta: feijoada leve', texto: 'Sexta tem feijoada leve na marmita, com arroz, couve e laranja. Encomendas até as 11h30 pelo balcão.', tags: ['marmita', 'feijoada', 'almoço'], canal: 'fb' },
      { d: 0, hora: '13:00', status: 'falha', titulo: 'Pão de queijo recheado', texto: 'Pão de queijo recheado com goiabada, saindo do forno às 13h. Dá para levar uma dúzia ou só dois, para o lanche.', tags: ['pãodequeijo', 'padaria'], erro: FALHA },
      { d: 0, hora: '15:30', status: 'grade', titulo: '10 pães por R$ 12 até as 18h', texto: 'Hoje, das 15h30 às 18h: 10 pães franceses por R$ 12. A oferta vale só no balcão e enquanto durar a fornada.', tags: ['promoção', 'padaria', 'grajaú'], imagem: 'promo' },
      { d: 0, hora: '17:00', status: 'grade', titulo: 'Fornada das 17h: pão de queijo', texto: 'Saiu pão de queijo novo às 17h. Se quiser a fornada inteira para o jantar, avise no balcão.', tags: ['pãodequeijo', 'fornada', 'grajaú'], canal: 'ig-stories' },
      { d: 0, hora: '19:30', status: 'grade', titulo: 'Encomendas de panetone abertas', texto: 'Panetone de frutas cristalizadas ou chocolate, sob encomenda no balcão. Retirada combinada na hora do pedido.', tags: ['panetone', 'natal', 'encomenda'], imagem: 'panetone' },
      { d: 1, hora: '08:00', status: 'grade', titulo: 'Sábado de combo de café', texto: 'Sábado tem combo de café da manhã: pão na chapa, queijo, café e suco por R$ 14. Das 8h às 11h.', tags: ['combodecafé', 'sábado', 'padaria'] },
      { d: 1, hora: '16:00', status: 'grade', titulo: 'Torta de limão por fatia', texto: 'Torta de limão com merengue, vendida por fatia a partir das 16h. A forma inteira sob encomenda.', tags: ['tortadelimão', 'sobremesa', 'grajaú'], imagem: 'torta' },
      { d: null, hora: '', status: 'rascunho', titulo: 'Horário no feriado', texto: 'No feriado abrimos das 7h às 13h. Pão, café e bolo normal; marmita só na véspera.', tags: ['feriado', 'horário', 'padaria'] },
      { d: null, hora: '', status: 'rascunho', titulo: 'Novo pão de azeitona', texto: 'Pão de azeitona com alecrim entrou no cardápio da semana. Dá para pedir fatiado.', tags: ['pãodeazeitona', 'novidade'] },
    ],
  },
  {
    nome: 'Studio Lume Pilates',
    tags: ['pilates', 'lume'],
    relogio: '14:20',
    geracoes: 8,
    geracoesHoje: 2,
    atividade: [
      { hora: '12:00', texto: 'Falha ao publicar: Aula experimental gratuita' },
      { hora: '09:00', texto: 'Publicado na demo: Turma das 18h com vagas' },
      { hora: '06:30', texto: 'Publicado na demo: Bom dia, aula das 7h' },
    ],
    posts: [
      { d: -1, hora: '18:00', status: 'no-ar', titulo: 'Alongamento de quinta', texto: 'Quinta tem alongamento guiado às 18h. Traga uma garrafa de água e meia antiderrapante.', tags: ['pilates', 'alongamento', 'lume'] },
      { d: 0, hora: '06:30', status: 'no-ar', titulo: 'Bom dia, aula das 7h', texto: 'A turma das 7h começa em meia hora, ainda com duas vagas. Chegue cinco minutos antes.', tags: ['pilates', 'bomdia', 'lume'], canal: 'ig-stories' },
      { d: 0, hora: '09:00', status: 'no-ar', titulo: 'Turma das 18h com vagas', texto: 'A turma das 18h de terça e quinta abriu três vagas. Reserve pelo WhatsApp do estúdio.', tags: ['vagas', 'pilates', 'lume'], imagem: 'turma' },
      { d: 0, hora: '12:00', status: 'falha', titulo: 'Aula experimental gratuita', texto: 'Aula experimental gratuita neste sábado, às 10h. Vagas limitadas, confirmação pelo WhatsApp.', tags: ['aulaexperimental', 'pilates'], canal: 'fb', erro: FALHA },
      { d: 0, hora: '15:30', status: 'grade', titulo: 'Dicas de postura para o home office', texto: 'Duas dicas de postura para quem trabalha sentado: apoie os pés no chão e levante a cada 50 minutos.', tags: ['postura', 'homeoffice', 'lume'] },
      { d: 0, hora: '18:30', status: 'grade', titulo: 'Horário de fim de ano', texto: 'No fim de ano o estúdio fecha alguns dias. Avisamos aqui e no WhatsApp quando as aulas voltarem ao horário normal.', tags: ['fimdeano', 'horário', 'lume'], canal: 'fb' },
      { d: 1, hora: '09:30', status: 'grade', titulo: 'Aula experimental: confirme sua vaga', texto: 'Sábado às 10h tem aula experimental gratuita. Confirme sua vaga pelo WhatsApp do estúdio.', tags: ['aulaexperimental', 'sábado'], imagem: 'experimental' },
      { d: null, hora: '', status: 'rascunho', titulo: 'Pacote de aulas de janeiro', texto: 'Pacotes de janeiro com 8 ou 12 aulas, e quem renova antes do fim do mês ganha uma aula extra.', tags: ['janeiro', 'pacote', 'pilates'] },
      { d: null, hora: '', status: 'rascunho', titulo: 'Quem é a professora Marina', texto: 'A Marina dá aula há dez anos e atende alunos de todas as idades. Conheça o jeito dela em uma aula.', tags: ['professora', 'pilates'] },
    ],
  },
  {
    nome: 'Brechó Fio & Linha',
    tags: ['brechó', 'moda'],
    relogio: '11:10',
    geracoes: 11,
    geracoesHoje: 3,
    atividade: [
      { hora: '10:00', texto: 'Publicado na demo: Jaqueta jeans oversized, tam. M' },
      { hora: '08:30', texto: 'Publicado na demo: Chegou lote de camisas de linho' },
    ],
    posts: [
      { d: -1, hora: '17:00', status: 'no-ar', titulo: 'Vestido midi estampado', texto: 'Vestido midi estampado, tamanho 40, em ótimo estado. R$ 79 na loja ou pelo direct.', tags: ['brechó', 'vestido', 'moda'], imagem: 'vestido' },
      { d: 0, hora: '08:30', status: 'no-ar', titulo: 'Chegou lote de camisas de linho', texto: 'Chegou um lote de camisas de linho, de P a GG. Cada peça é única e sai por R$ 45.', tags: ['camisadelinho', 'brechó'] },
      { d: 0, hora: '10:00', status: 'no-ar', titulo: 'Jaqueta jeans oversized, tam. M', texto: 'Jaqueta jeans oversized, tamanho M, lavagem clara. R$ 89, pronta para usar hoje.', tags: ['jaquetajeans', 'brechó', 'moda'], canal: 'ig-stories', imagem: 'jaqueta' },
      { d: 0, hora: '12:30', status: 'grade', titulo: 'Bolsas de couro a partir de R$ 60', texto: 'Bolsas de couro usadas, revisadas e higienizadas. A partir de R$ 60, pagamento no Pix ou cartão.', tags: ['bolsadecouro', 'brechó'] },
      { d: 0, hora: '15:00', status: 'grade', titulo: 'Troca de peças neste sábado', texto: 'Neste sábado, das 14h às 17h, tem troca de peças na loja. Traga até cinco itens limpos.', tags: ['trocadepeças', 'sábado', 'brechó'], canal: 'fb' },
      { d: 0, hora: '18:00', status: 'grade', titulo: 'Última chamada: tudo a R$ 25', texto: 'Última chamada: araras de R$ 25 só até domingo, enquanto houver peça.', tags: ['promoção', 'brechó', 'moda'], imagem: 'arara' },
      { d: 1, hora: '11:00', status: 'grade', titulo: 'Novidades da semana', texto: 'As novidades da semana já estão na arara: camisas, saias e dois casacos de lã.', tags: ['novidades', 'brechó'] },
      { d: null, hora: '', status: 'rascunho', titulo: 'Como cuidamos das peças', texto: 'Toda peça passa por revisão, lavagem e reparo antes de ir para a arara. Conheça o processo.', tags: ['curadoria', 'brechó'] },
      { d: null, hora: '', status: 'rascunho', titulo: 'Embalagem sem plástico', texto: 'As compras saem em sacola de papel kraft reaproveitada.', tags: ['sustentável', 'brechó'] },
    ],
  },
];
