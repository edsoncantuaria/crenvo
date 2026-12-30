import { describe, expect, it } from 'vitest';
import { channelProblem, checkSchedule, cleanTags, deadlineOf, conflict, nextFree, normalizeTag, titleOf, type Slot } from '../../src/domain/rules';
import { addDays, hhmmOf, instantOf, localParts, minutesOf } from '../../src/lib/time';
import { csvCell, postsToCsv } from '../../src/services/export';
import { parseImage } from '../../src/services/images';

const slot = (id: string, hora: string, status: Slot['status'] = 'agendado', dia = '2026-12-11'): Slot => ({ id, dia, hora, status });
const NOW = { dia: '2026-12-11', hora: '14:20' };
const MAX = '2027-02-09';

describe('tempo local', () => {
  it('converte instante e relógio de São Paulo nos dois sentidos', () => {
    const at = instantOf('2026-12-11', '14:20');
    expect(localParts(at)).toEqual({ dia: '2026-12-11', hora: '14:20' });
    expect(localParts(Date.parse('2026-12-12T01:30:00Z'))).toEqual({ dia: '2026-12-11', hora: '22:30' });
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(hhmmOf(minutesOf('07:30'))).toBe('07:30');
  });
});

describe('título e hashtags', () => {
  it('título curto, completo e sem reticências', () => {
    expect(titleOf('Pão quente saindo. Venha.')).toBe('Pão quente saindo');
    const longo = titleOf('Promoção de pão de queijo, 6 por R$ 9, só hoje até as 18h, no balcão da padaria.');
    expect(longo.length).toBeLessThanOrEqual(48);
    expect(longo).not.toMatch(/…|\.\.\.|\s(de|até|só)$/);
  });
  it('normaliza e limita hashtags', () => {
    expect(normalizeTag(' #Pão-de Queijo! ')).toBe('pãodequeijo');
    expect(cleanTags(['#a', 'A', 'b', '', ...Array.from({ length: 20 }, (_, i) => `t${i}`)])).toHaveLength(12);
  });
});

describe('grade e intervalo', () => {
  const posts = [slot('1', '15:30'), slot('2', '08:00', 'rascunho'), slot('3', '13:00', 'publicado')];
  it('exige 60 min entre posts e ignora rascunho e o próprio post', () => {
    expect(conflict(posts, '2026-12-11', '16:00')?.id).toBe('1');
    expect(conflict(posts, '2026-12-11', '16:30')).toBeNull();
    expect(conflict(posts, '2026-12-11', '08:00')).toBeNull();
    expect(conflict(posts, '2026-12-11', '15:30', '1')).toBeNull();
    expect(conflict(posts, '2026-12-12', '15:30')).toBeNull();
  });
  it('acha o próximo horário livre depois do relógio', () => {
    expect(nextFree(posts, '2026-12-11', minutesOf('14:20'))).toBe('14:30');
    expect(nextFree([slot('1', '14:30'), slot('2', '16:30')], '2026-12-11', minutesOf('14:20'))).toBe('15:30');
    expect(nextFree([], '2026-12-11', minutesOf('20:30'))).toBe('');
  });
  it('valida horário, dia, passado e conflito', () => {
    expect(checkSchedule({ dia: '2026-12-11', hora: '15:10' }, NOW, [], MAX)?.error).toBe('horario_invalido');
    expect(checkSchedule({ dia: '2026-12-10', hora: '15:30' }, NOW, [], MAX)?.error).toBe('dia_invalido');
    expect(checkSchedule({ dia: '2027-03-01', hora: '15:30' }, NOW, [], MAX)?.error).toBe('dia_invalido');
    expect(checkSchedule({ dia: '2026-12-11', hora: '14:00' }, NOW, [], MAX)?.error).toBe('horario_passado');
    expect(checkSchedule({ dia: '2026-12-11', hora: '16:00' }, NOW, posts, MAX)).toEqual({ error: 'conflito_de_horario', conflictHora: '15:30' });
    expect(checkSchedule({ dia: '2026-12-12', hora: '16:00' }, NOW, posts, MAX)).toBeNull();
  });
});

describe('prazo do brief e regras do canal', () => {
  it('lê o prazo do brief', () => {
    expect(deadlineOf('só hoje até as 18h')).toBe(18 * 60);
    expect(deadlineOf('pedidos até às 11h30')).toBe(11 * 60 + 30);
    expect(deadlineOf('sem prazo')).toBe(0);
  });
  it('só deixa agendar o que a rede aceita', () => {
    const comIg = { igUserId: '1' };
    expect(channelProblem('fb', null, '')).toBe('canal_nao_conectado');
    expect(channelProblem('fb', { igUserId: '' }, '')).toBeNull();
    expect(channelProblem('ig-feed', { igUserId: '' }, 'image/jpeg')).toBe('instagram_nao_vinculado');
    expect(channelProblem('ig-feed', comIg, '')).toBe('imagem_obrigatoria');
    expect(channelProblem('ig-stories', comIg, 'image/png')).toBe('imagem_nao_jpeg');
    expect(channelProblem('ig-feed', comIg, 'image/jpeg')).toBeNull();
  });
});

describe('exportação CSV', () => {
  it('neutraliza fórmula de planilha', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('+1')).toBe('"\'+1"');
    expect(csvCell('normal')).toBe('"normal"');
    const posts: Parameters<typeof postsToCsv>[0] = [{ id: '1', status: 'agendado', dia: '2026-12-11', hora: '15:30', titulo: '@x', texto: 'a, b', tags: ['p'], canal: 'fb', erro: '', link: '', imagem: null }];
    const csv = postsToCsv(posts, 'pt');
    expect(csv).toContain('"Agendado","Facebook","\'@x","a, b","p"');
    expect(csv).toContain('"dia","hora","status"');
    expect(postsToCsv(posts)).toContain('"date","time","status","channel","title","text","hashtags"');
    expect(postsToCsv(posts)).toContain('"Scheduled","Facebook"');
    expect(postsToCsv(posts, 'es')).toContain('"Programado","Facebook"');
  });
});

describe('imagem', () => {
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  it('aceita imagem pela assinatura e recusa o que não é imagem', () => {
    expect(parseImage({ nome: 'a.png', dataUrl: `data:image/png;base64,${PNG}` }).mime).toBe('image/png');
    const texto = btoa('<script>alert(1)</script>');
    expect(() => parseImage({ nome: 'x.png', dataUrl: `data:image/png;base64,${texto}` })).toThrow();
    expect(() => parseImage({ nome: 'x.svg', dataUrl: `data:image/svg+xml;base64,${PNG}` })).toThrow();
  });
  it('recusa acima do limite', () => {
    const grande = btoa(`\x89PNG${'a'.repeat(700 * 1024)}`);
    expect(() => parseImage({ nome: 'g.png', dataUrl: `data:image/png;base64,${grande}` })).toThrow();
  });
});
