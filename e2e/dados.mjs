// Conteúdo fictício que os testes e as capturas colocam na conta. Não faz parte do produto.
const post = (d, hora, titulo, texto, tags, extra = {}) => ({ d, hora, titulo, texto, tags, canal: 'ig-feed', ...extra });

export const NEGOCIO = 'Padaria Trigo & Brasa';
export const SEGUNDO_CLIENTE = 'Studio Lume Pilates';

/** Passado: já publicado (ou falhou). Entra direto no banco. */
export const HISTORICO = [
  post(-1, '08:30', 'Quinta de pão integral', 'Quinta é dia de pão integral de fermentação longa. Sai às 8h, e o cheiro chega antes de você abrir a porta.', ['padaria', 'grajaú', 'pãointegral'], { canal: 'fb' }),
  post(-1, '17:30', 'Lanche da tarde', 'Pão na chapa com manteiga e um café coado na hora. Das 17h30 às 19h, no balcão da Trigo & Brasa.', ['lanchedatarde', 'padaria'], { canal: 'fb' }),
  post(0, '07:30', 'Pão francês saindo agora', 'A fornada das 7h20 está saindo. Passe antes do trabalho e leve o pão ainda quente para o café da manhã.', ['pãofrancês', 'padaria', 'grajaú'], { canal: 'fb' }),
  post(0, '09:00', 'Bolo de fubá, fatia a R$ 6', 'Bolo de fubá da receita da casa, fatia a R$ 6. Combina com café coado, e a primeira forma acaba cedo.', ['bolodefubá', 'cafédamanhã'], { imagem: 'bolo' }),
  post(0, '11:00', 'Marmita de sexta: feijoada leve', 'Sexta tem feijoada leve na marmita, com arroz, couve e laranja. Encomendas até as 11h30 pelo balcão.', ['marmita', 'feijoada'], { canal: 'fb' }),
  post(0, '13:00', 'Pão de queijo recheado', 'Pão de queijo recheado com goiabada, saindo do forno às 13h. Dá para levar uma dúzia ou só dois, para o lanche.', ['pãodequeijo', 'padaria'], { canal: 'fb', falha: 'A Meta recusou o envio: Serviço indisponível no momento' }),
];

/** Futuro e rascunhos: entram pela API, com as mesmas regras de qualquer usuário. `d: null` é rascunho. */
export const AGENDA = [
  post(0, '15:30', '10 pães por R$ 12 até as 18h', 'Hoje, das 15h30 às 18h: 10 pães franceses por R$ 12. A oferta vale só no balcão e enquanto durar a fornada.', ['promoção', 'padaria', 'grajaú'], { imagem: 'promo' }),
  post(0, '17:00', 'Fornada das 17h: pão de queijo', 'Saiu pão de queijo novo às 17h. Se quiser a fornada inteira para o jantar, avise no balcão.', ['pãodequeijo', 'fornada', 'grajaú'], { canal: 'fb' }),
  post(0, '19:30', 'Encomendas de panetone abertas', 'Panetone de frutas cristalizadas ou chocolate, sob encomenda no balcão. Retirada combinada na hora do pedido.', ['panetone', 'natal', 'encomendas'], { imagem: 'panetone' }),
  post(1, '09:00', 'Sábado de torta de frango', 'Sábado tem torta de frango inteira ou em fatia. Reserve a sua pelo balcão.', ['torta', 'sábado'], { imagem: 'torta' }),
  post(null, '', 'Horário no feriado', 'No feriado a padaria abre das 7h às 13h.', ['feriado'], { canal: 'fb' }),
  post(null, '', 'Novo pão de azeitona', 'Chegou o pão de azeitona com alecrim. Prove no balcão.', ['novidade', 'padaria'], { canal: 'fb' }),
];
