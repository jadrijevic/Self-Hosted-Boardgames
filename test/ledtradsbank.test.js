// Kodens kontroller i ledtrådsbanken (tools/ledtradsbank/bank.mjs). Modellen och Kiwix provas inte här.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paragraphs, population, chunks, support, alike, banned, flags, candidates, parse, norm, prompt } from '../tools/ledtradsbank/bank.mjs';

const d = { id: 'bergen', namn: 'Bergen', wiki: 'Bergen', land: 'Norge', former: ['bergensare'] };
const source = norm('Bryggen i Bergen är sedan 1979 uppsatt på Unescos världsarvslista. Staden anses vara Norges regnigaste stad. Fisketorget har funnits sedan 1200-talet.');

test('styckena läses ur artikeln utan navigeringsrutor och korta rader', () => {
  const html = '<p>Kort.</p><table class="navbox"><tr><td><p>Navigering som inte ska med i texten alls, den är lång nog men ska bort.</p></td></tr></table>'
    + '<p>Bryggen är en rad <a href="x">hanseatiska</a> handelshus längs hamnen.<sup>[1]</sup> Den brann flera gånger.</p>';
  assert.deepEqual(paragraphs(html), ['Bryggen är en rad hanseatiska handelshus längs hamnen. Den brann flera gånger.']);
});

test('texten delas utan att ett stycke delas', () => {
  const p = ['a'.repeat(50), 'b'.repeat(50), 'c'.repeat(50)];
  assert.deepEqual(chunks(p, 110).map((c) => c.length), [102, 51]);
  assert.equal(chunks([], 100).length, 0);
});

test('stödet är ordagrant, nära eller saknas', () => {
  assert.equal(support('Staden anses vara Norges regnigaste stad.', source), 'ordagrant');
  assert.equal(support('Bryggen i Bergen är sedan 1979 uppsatt på Unescos lista', source), 'nära');
  assert.equal(support('Här finns världens största fiskmarknad med mycket fisk.', source), 'saknas');
  assert.equal(support('kort', source), 'saknas');
});

test('namnet, landet för tidigt, långa meningar och tal utan stöd flaggas', () => {
  const stod = 'Staden anses vara Norges regnigaste stad.';
  assert.deepEqual(flags({ niva: '1', text: 'Här regnar det mycket enligt många.', stod }, d, source), []);
  assert.ok(flags({ niva: '1', text: 'Bergensare säger att det regnar mycket.', stod }, d, source).includes('namnet'));
  assert.ok(flags({ niva: '2', text: 'Staden anses vara Norges regnigaste.', stod }, d, source).includes('landet'));
  assert.ok(!flags({ niva: '4', text: 'Staden anses vara Norges regnigaste.', stod }, d, source).includes('landet'));
  assert.ok(flags({ niva: '1', text: 'Här har man regnat i 365 dagar om året sedan länge.', stod }, d, source).some((f) => f.startsWith('tal')));
  assert.ok(flags({ niva: '1', text: 'Ett två tre fyra fem sex sju åtta nio tio elva tolv tretton fjorton femton.', stod }, d, source).includes('15 ord'));
});

test('upprepningar och likheter med befintliga fakta flaggas', () => {
  const stod = 'Fisketorget har funnits sedan 1200-talet.';
  const c = { niva: '2', text: 'Fisketorget här har funnits sedan 1200-talet.', stod };
  assert.ok(flags(c, d, source, [{ text: 'Här har fisketorget funnits sedan 1200-talet.' }]).includes('upprepning'));
  assert.ok(flags(c, d, source, [], ['Fisketorget har funnits sedan 1200-talet.']).includes('lik befintlig'));
  assert.ok(alike('Fisketorget har funnits länge', 'Universitetet grundades sent') < 0.5);
});

test('förbjudna ord gäller namnets delar om minst fyra bokstäver', () => {
  assert.deepEqual(banned({ namn: 'Sankt Petersburg', wiki: 'Sankt Petersburg', former: [] }), ['sankt petersburg', 'sankt petersburg', 'sankt', 'petersburg']);
  assert.deepEqual(banned({ namn: 'Rom', wiki: 'Rom', former: ['romare'] }), ['romare']);
});

test('modellens svar läses som JSON också inom kodstaket, och trasiga svar ger null', () => {
  assert.deepEqual(parse('```json\n{"1":[]}\n```'), { 1: [] });
  assert.equal(parse('inte json'), null);
});

test('utkasten ur ett svar får nivå och flaggor, och tomma rader hoppas över', () => {
  const data = { 1: [{ text: 'Här regnar det mycket enligt många.', stod: 'Staden anses vara Norges regnigaste stad.' }, { text: '' }, null], 4: [{ text: 'Bergen har Bryggen.', stod: 'x' }] };
  const out = candidates(data, d, source);
  assert.equal(out.length, 2);
  assert.deepEqual(out[0].flags, []);
  assert.equal(out[1].niva, '4');
  assert.ok(out[1].flags.includes('namnet') && out[1].flags.includes('stöd saknas'));
});

test('uppmaningen till modellen tar med texten och befintliga fakta', () => {
  const p = prompt(d, 'TEXTEN', ['En gammal uppgift.']);
  assert.ok(p.includes('RESMÅL: Bergen') && p.includes('TEXTEN') && p.includes('- En gammal uppgift.'));
  assert.ok(!prompt(d, 'T', []).includes('REDAN FINNS'));
});

test('folkmängden läses ur faktarutan', () => {
  const html = '<table class="infobox"><tr><th>Folkmängd</th><td>291 940 (2024)<sup>[2]</sup></td></tr><tr><th>Yta</th><td>465 km²</td></tr></table>';
  assert.deepEqual(population(html), { Folkmängd: '291 940 (2024)' });
});
