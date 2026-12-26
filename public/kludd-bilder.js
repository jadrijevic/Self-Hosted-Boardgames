// Bilderna i Kludd: någon, på något, med något på huvudet, något i handen och en plats. Varje bild sätts ihop av
// delar, så att det aldrig tar slut på bilder. Används av sidorna (public/kludd.js) och av servern för namnen
// (games/kludd/game.js).
//
// Allt ritas på en yta av 400 gånger 400, med plats för höga hattar ovanför. Den som åker sitter mitt i bilden med
// huvudet kring (200, 128) och högra handen vid (292, 178). hat säger var hatten sitter när huvudet har en annan form.
// Långa namn har ett mjukt bindestreck (\\u00AD) där de får delas.

const INK = '#221E2B';
const f = (d, fill, w = 6) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const e = (cx, cy, rx, ry, fill, w = 6) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ''}/>`;
const l = (d, w = 6, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const p = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const dot = (x, y, r = 6, c = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const tube = (d, c, w = 16) => l(d, w + 12) + l(d, w, c); // en arm, ett ben eller en snabel
const eye = (x, y, r = 7) => dot(x, y, r) + dot(x + r * 0.35, y - r * 0.35, r * 0.32, '#fff');
const eyes = (y = 122, dx = 21, r = 7) => eye(200 - dx, y, r) + eye(200 + dx, y, r);
const cheeks = (y = 142, dx = 34, c = '#FF8FA3') => e(200 - dx, y, 9, 6, c, 0) + e(200 + dx, y, 9, 6, c, 0);

// Kroppen och armarna är desamma på de flesta: vänster arm vilar och den högra håller upp saken.
const BODY = 'M200 172C240 172 256 214 254 256C252 290 226 302 200 302C174 302 148 290 146 256C144 214 160 172 200 172Z';
const body = (c, belly, extra = '') => tube('M160 214Q128 224 124 252', c) + f(BODY, c) + extra + (belly ? e(200, 246, 32, 40, belly, 0) : '') + tube('M240 212Q272 214 290 184', c);
const legs = (c) => tube('M180 288Q170 306 168 326', c, 14) + tube('M220 288Q230 306 232 326', c, 14);

const WHO = [
  { id: 'ko', name: 'Ko', say: 'en ko', leg: '#FFF9EF',
    art: body('#FFF9EF', null, p('M150 236C170 226 178 250 168 268C158 280 149 270 149 256ZM222 190C242 184 250 206 246 220C232 228 216 212 222 190ZM206 268C222 262 236 276 226 294C214 300 200 292 206 268Z', '#3A3440'))
      + f('M160 100C130 84 112 92 112 104C116 122 140 124 160 118Z', '#FFF9EF') + f('M240 100C270 84 288 92 288 104C284 122 260 124 240 118Z', '#FFF9EF')
      + f('M168 86C150 80 144 60 152 48C158 64 168 70 182 74ZM232 86C250 80 256 60 248 48C242 64 232 70 218 74Z', '#F3D9A4')
      + f('M200 70C240 70 252 94 248 124C246 160 232 180 200 180C168 180 154 160 152 124C148 94 160 70 200 70Z', '#FFF9EF') + p('M206 73C240 74 249 96 245 124C240 136 214 138 210 116Z', '#3A3440')
      + e(200, 156, 40, 25, '#FFB3BF') + dot(186, 152, 5) + dot(214, 152, 5) + l('M184 167Q200 176 216 167', 5) + eye(178, 116) + dot(224, 116, 10, '#fff') + dot(224, 117, 6) },
  { id: 'gris', name: 'Gris', say: 'en gris', leg: '#FFA9BC',
    art: body('#FFA9BC', '#FFC8D4') + f('M156 92C140 60 146 52 154 54C170 58 184 70 188 82ZM244 92C260 60 254 52 246 54C230 58 216 70 212 82Z', '#FF8FA8')
      + e(200, 128, 55, 52, '#FFA9BC') + eyes(114, 24) + cheeks(138, 42, '#FF7E9B') + e(200, 142, 25, 18, '#FF8FA8') + e(192, 142, 4.5, 7, INK, 0) + e(208, 142, 4.5, 7, INK, 0) + l('M186 166Q200 175 214 166', 5) },
  { id: 'katt', name: 'Katt', say: 'en katt', leg: '#F89B3C',
    art: body('#F89B3C', '#FFE1B8', l('M151 236h16M150 256h16M249 236h-16M250 256h-16', 6, '#C96A16')) + f('M150 112L148 52L190 80ZM250 112L252 52L210 80Z', '#F89B3C') + p('M159 92L158 70L174 82ZM241 92L242 70L226 82Z', '#FFB3BF')
      + e(200, 128, 55, 50, '#F89B3C') + l('M200 82v18M184 84l4 15M216 84l-4 15', 6, '#C96A16') + eyes(122, 23, 8) + f('M193 138h14l-7 8Z', '#FF7E9B', 4) + l('M200 146Q198 158 186 156M200 146Q202 158 214 156', 5) + l('M158 138l-30-5M158 148l-29 5M242 138l30-5M242 148l29 5', 4) },
  { id: 'kanin', name: 'Kanin', say: 'en kanin', leg: '#E9E4F2', hat: [200, 88, 0.86],
    art: body('#E9E4F2', '#fff') + f('M170 92C132 62 116 12 136 6C160 2 178 50 188 82ZM230 92C268 62 284 12 264 6C240 2 222 50 212 82Z', '#E9E4F2') + p('M170 80C146 58 132 22 141 18C154 16 170 52 178 76ZM230 80C254 58 268 22 259 18C246 16 230 52 222 76Z', '#FFB3BF')
      + e(200, 130, 50, 47, '#E9E4F2') + eyes(120, 21) + cheeks(142, 34) + f('M194 136h12l-6 7Z', '#FF7E9B', 4) + l('M200 143Q198 153 188 152M200 143Q202 153 212 152', 5) + f('M193 153h14v13h-14Z', '#fff', 4) + l('M200 153v13', 3) },
  { id: 'elefant', name: 'Elefant', say: 'en elefant', leg: '#8FA9C9',
    art: body('#8FA9C9', '#A9BFDA') + f('M158 96C120 62 88 84 90 122C92 156 128 166 158 148ZM242 96C280 62 312 84 310 122C308 156 272 166 242 148Z', '#8FA9C9') + p('M148 104C124 86 104 98 106 122C108 144 128 150 148 140ZM252 104C276 86 296 98 294 122C292 144 272 150 252 140Z', '#FFB3BF')
      + e(200, 122, 50, 48, '#8FA9C9') + eyes(110, 24) + cheeks(130, 36) + tube('M200 134C200 172 196 194 172 198', '#8FA9C9', 20) + l('M190 150h20M190 164h19', 4) },
  { id: 'giraff', name: 'Giraff', say: 'en giraff', leg: '#FFCB45', hat: [200, 40, 0.72],
    art: body('#FFCB45', null, p('M158 224l20-6 8 18-14 12-16-8ZM222 232l22-8 6 20-18 10ZM186 262l22-4 8 18-20 10-14-10ZM236 268l14-6-4 20-12 4Z', '#B5702B')) + f('M182 190L184 92H216L218 190Q200 200 182 190Z', '#FFCB45') + p('M186 112l14-3 4 14-16 3ZM202 134l13-3 1 15-12 2ZM186 152l14 1-1 14-13 1Z', '#B5702B')
      + l('M186 50V32M214 50V32', 7) + dot(186, 29, 7) + dot(214, 29, 7) + f('M166 62C146 52 136 60 138 68C146 78 160 78 168 74ZM234 62C254 52 264 60 262 68C254 78 240 78 232 74Z', '#FFCB45')
      + f('M200 40C228 40 238 58 234 76C232 104 222 118 200 118C178 118 168 104 166 76C162 58 172 40 200 40Z', '#FFCB45') + e(200, 100, 24, 15, '#FFE7AE', 5) + dot(192, 97, 3.5) + dot(208, 97, 3.5) + l('M191 107Q200 112 209 107', 4) + eyes(70, 17, 6) },
  { id: 'lejon', name: 'Lejon', say: 'ett lejon', leg: '#FFC44D', hat: [200, 72, 1],
    art: body('#FFC44D', '#FFE3A3') + f('M200 58l16 12 20-6 8 19 20 4 0 20 16 13-10 17 5 19-19 7-5 19-20-1-14 14-17-9-17 9-14-14-20 1-5-19-19-7 5-19-10-17 16-13 0-20 20-4 8-19 20 6Z', '#D9722A')
      + e(200, 126, 45, 43, '#FFC44D') + eyes(116, 19) + cheeks(136, 31) + e(200, 144, 20, 14, '#FFF1CF', 0) + f('M191 132h18l-9 10Z', INK, 3) + l('M200 142Q198 154 187 152M200 142Q202 154 213 152', 5) },
  { id: 'pingvin', name: 'Pingvin', say: 'en pingvin', leg: '#FF9B2F', hat: [200, 80, 1],
    art: f('M150 200C118 222 112 258 124 270C142 268 156 246 160 228Z', '#2F3C5C') + f('M200 74C256 74 264 150 262 226C260 280 236 302 200 302C164 302 140 280 138 226C136 150 144 74 200 74Z', '#2F3C5C') + p('M200 126C214 98 246 106 244 140C252 190 250 288 200 292C150 288 148 190 156 140C154 106 186 98 200 126Z', '#FFF9EF')
      + tube('M246 214Q274 212 290 184', '#2F3C5C') + eyes(128, 21) + f('M184 146Q200 134 216 146Q200 166 184 146Z', '#FF9B2F', 5) + cheeks(152, 36) },
  { id: 'uggla', name: 'Uggla', say: 'en uggla', leg: '#F2B134', hat: [200, 78, 0.92],
    art: f('M148 106L136 58L182 80ZM252 106L264 58L218 80Z', '#9A6A43') + f('M200 72C260 72 266 150 262 226C258 280 236 302 200 302C164 302 142 280 138 226C134 150 140 72 200 72Z', '#9A6A43') + p('M200 176C234 176 238 214 234 246C230 280 216 292 200 292C184 292 170 280 166 246C162 214 166 176 200 176Z', '#EBCB9B')
      + l('M182 206q9 9 18 0q9 9 18 0M180 230q10 9 20 0q10 9 20 0M184 254q8 9 16 0q8 9 16 0', 5, '#9A6A43') + f('M142 188C116 206 116 254 132 274C148 262 156 230 152 200Z', '#7C5232') + tube('M250 208Q276 210 290 184', '#7C5232')
      + e(174, 122, 29, 30, '#FFF9EF') + e(226, 122, 29, 30, '#FFF9EF') + dot(178, 124, 14) + dot(222, 124, 14) + dot(183, 118, 5, '#fff') + dot(227, 118, 5, '#fff') + f('M190 142L200 164L210 142Z', '#F2B134', 5) },
  { id: 'groda', name: 'Groda', say: 'en groda', leg: '#6CC04A', hat: [200, 84, 0.9],
    art: body('#6CC04A', '#D8F0B4') + e(164, 82, 24, 24, '#6CC04A') + e(236, 82, 24, 24, '#6CC04A') + f('M200 84C252 84 264 112 260 136C254 166 228 178 200 178C172 178 146 166 140 136C136 112 148 84 200 84Z', '#6CC04A')
      + e(164, 82, 15, 15, '#fff', 4) + e(236, 82, 15, 15, '#fff', 4) + dot(166, 84, 7) + dot(234, 84, 7) + l('M156 136Q200 172 244 136', 6) + dot(192, 120, 3) + dot(208, 120, 3) + cheeks(130, 48) },
  { id: 'alg', name: 'Älg', say: 'en älg', leg: '#8B5A34', hat: [200, 74, 0.82],
    art: body('#8B5A34', '#A9754A') + f('M176 84C150 82 130 74 120 52C108 60 94 52 96 34C108 40 112 38 110 22C122 24 128 32 130 42C136 34 146 34 150 42C150 58 166 66 184 68ZM224 84C250 82 270 74 280 52C292 60 306 52 304 34C292 40 288 38 290 22C278 24 272 32 270 42C264 34 254 34 250 42C250 58 234 66 216 68Z', '#E3C08D')
      + f('M160 100C138 92 128 98 128 108C136 120 152 120 162 114ZM240 100C262 92 272 98 272 108C264 120 248 120 238 114Z', '#8B5A34')
      + f('M200 72C232 72 240 92 236 116C240 156 232 190 200 190C168 190 160 156 164 116C160 92 168 72 200 72Z', '#8B5A34') + e(200, 164, 34, 25, '#C99A6B') + e(188, 158, 5, 7, INK, 0) + e(212, 158, 5, 7, INK, 0) + l('M186 176Q200 184 214 176', 5) + eyes(110, 19) },
  { id: 'far', name: 'Får', say: 'ett får', leg: '#4A4452', hat: [200, 70, 0.92],
    art: tube('M156 222Q130 230 124 252', '#4A4452') + f('M200 168c14-10 34-2 36 14c18 2 24 22 14 34c14 12 8 34-8 38c0 18-18 28-32 20c-8 14-32 14-40 0c-16 6-34-4-32-20c-16-6-20-28-6-38c-8-14 0-32 16-34c4-16 24-24 52-14Z', '#FFF9EF') + tube('M244 214Q274 214 290 184', '#4A4452')
      + f('M160 118C138 112 126 120 126 130C136 144 152 142 162 134ZM240 118C262 112 274 120 274 130C264 144 248 142 238 134Z', '#4A4452') + f('M200 86C234 86 242 108 238 132C234 162 222 178 200 178C178 178 166 162 162 132C158 108 166 86 200 86Z', '#4A4452')
      + f('M160 108c-14-6-14-26 2-30c0-14 20-20 30-10c8-8 26-6 30 6c16 0 24 18 16 28c-2 12-18 16-26 8c-8 8-22 6-26-2c-8 8-22 8-26 0Z', '#FFF9EF') + dot(183, 126, 11, '#fff') + dot(217, 126, 11, '#fff') + dot(185, 128, 6) + dot(215, 128, 6) + e(193, 153, 3, 4, '#fff', 0) + e(207, 153, 3, 4, '#fff', 0) + l('M190 164Q200 170 210 164', 4, '#fff') },
  { id: 'blackfisk', name: 'Bläck\u00ADfisk', say: 'en bläckfisk', leg: '#B065D6', hat: [200, 62, 1.05],
    art: tube('M150 216C112 220 100 252 122 262', '#B065D6', 18) + tube('M160 236C140 262 128 284 142 298', '#B065D6', 18) + tube('M240 236C262 262 272 284 258 298', '#B065D6', 18) + tube('M182 244C176 268 170 286 176 302', '#B065D6', 18) + tube('M218 244C224 268 230 286 224 302', '#B065D6', 18) + tube('M246 212C276 220 290 206 292 184', '#B065D6', 18)
      + f('M200 54C262 54 272 112 260 162C254 196 256 240 200 240C144 240 146 196 140 162C128 112 138 54 200 54Z', '#B065D6') + e(158, 92, 9, 7, '#C98BE6', 0) + e(246, 108, 7, 6, '#C98BE6', 0) + e(236, 84, 6, 5, '#C98BE6', 0) + eyes(138, 24, 10) + cheeks(162, 44, '#FF8FC2') + e(200, 172, 10, 11, '#6D2F8F', 5) },
  { id: 'snogubbe', name: 'Snö\u00ADgubbe', say: 'en snögubbe', leg: '#FFFFFF', hat: [200, 82, 1],
    art: l('M150 214L112 236M126 228l-12-10M124 230l-4 14', 7) + e(200, 238, 62, 62, '#fff') + l('M250 214L292 182M282 190l2-16', 7) + e(200, 128, 50, 48, '#fff') + dot(200, 208, 6) + dot(200, 232, 6) + dot(200, 256, 6)
      + eye(182, 116) + eye(218, 116) + f('M200 126L246 138L200 144Z', '#FF8A2B', 5) + dot(178, 150, 3.5) + dot(188, 157, 3.5) + dot(200, 160, 3.5) + dot(212, 157, 3.5) + dot(222, 150, 3.5) + tube('M158 170Q200 190 242 170', '#E5483B', 13) + tube('M228 178L236 214', '#E5483B', 13) },
  { id: 'robot', name: 'Robot', say: 'en robot', leg: '#9FB4C7', hat: [200, 80, 1.04],
    art: tube('M158 220H124V250', '#9FB4C7', 13) + f('M150 184Q150 178 156 178H244Q250 178 250 184V292Q250 300 242 300H158Q150 300 150 292Z', '#9FB4C7') + f('M170 206H230V246H170Z', '#2F3C5C', 5) + l('M178 230l10-12 10 16 10-20 14 16', 4, '#7CF29A') + dot(178, 268, 7, '#F0503C') + dot(200, 268, 7, '#FFC531') + dot(222, 268, 7, '#57B26A') + tube('M244 212H290V184', '#9FB4C7', 13)
      + f('M188 164h24v16h-24Z', '#7D92A6') + f('M146 90Q146 80 156 80H244Q254 80 254 90V156Q254 166 244 166H156Q146 166 146 156Z', '#C5D5E2') + f('M136 108h12v28h-12ZM252 108h12v28h-12Z', '#F0503C', 5) + e(178, 114, 16, 16, '#fff', 5) + e(222, 114, 16, 16, '#fff', 5) + dot(180, 115, 7) + dot(224, 115, 7) + f('M172 140H228V154H172Z', '#fff', 5) + l('M186 140v14M200 140v14M214 140v14', 4) },
  { id: 'spoke', name: 'Spöke', say: 'ett spöke', leg: '#FFFFFF', hat: [200, 76, 1],
    art: f('M200 70C250 70 260 116 260 160L268 292L246 278L224 298L200 280L176 298L154 278L132 292L140 160C140 116 150 70 200 70Z', '#fff') + p('M242 110C254 140 252 200 258 268L246 262C246 210 246 150 232 100Z', '#DCE3F0') + tube('M146 208Q122 214 116 236', '#fff', 18) + tube('M252 206Q276 206 290 184', '#fff', 18) + e(180, 128, 10, 14, INK, 0) + e(220, 128, 10, 14, INK, 0) + e(200, 164, 11, 15, INK, 0) + cheeks(150, 38) },
];

// Det de åker på. back: ritas bakom figuren, som då får ben. Det andra ritas framför och döljer den nedre delen.
const wheel = (x, y, r, c = '#fff', hub = 5) => e(x, y, r, r, INK, 0) + e(x, y, r * 0.66, r * 0.66, c, 0) + dot(x, y, hub);
const spokes = (x, y, r) => e(x, y, r, r, 'none', 8) + l(`M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}M${x - r * 0.7} ${y - r * 0.7}L${x + r * 0.7} ${y + r * 0.7}M${x + r * 0.7} ${y - r * 0.7}L${x - r * 0.7} ${y + r * 0.7}`, 2.5) + dot(x, y, 6);
const RIDE = [
  { id: 'cykel', name: 'Cykel', say: 'på cykel', back: true,
    art: spokes(112, 330, 44) + spokes(288, 330, 44) + l('M112 330L160 262H258L200 330Z', 18) + l('M112 330L160 262H258L200 330Z', 7, '#E5483B') + l('M200 330L152 250M288 330L254 236', 18) + l('M200 330L152 250M288 330L254 236', 7, '#E5483B') + l('M254 236L276 224', 12) + f('M132 250Q152 238 176 248Q168 258 146 258Z', '#6B4A34', 5) + dot(200, 330, 13) },
  { id: 'vespa', name: 'Vespa', say: 'på vespa', back: true,
    art: wheel(118, 344, 34, '#E8E8EE') + wheel(292, 344, 34, '#E8E8EE') + f('M76 330C70 282 100 266 150 270L176 276L186 326H236L262 232L286 240L272 318Q268 348 244 348H160C158 320 130 308 104 318Z', '#4FC3B5') + f('M254 212Q276 202 288 216L284 242L254 236Z', '#4FC3B5', 5) + e(286, 226, 10, 12, '#FFF3B0', 5) + l('M258 214L236 200', 8) + f('M108 262Q138 246 178 260L176 276H112Z', '#6B4A34', 5) },
  { id: 'badkar', name: 'Badkar', say: 'i ett badkar',
    art: f('M96 344l-8 22h22l6-18ZM304 344l8 22h-22l-6-18Z', '#F2B134', 5) + f('M70 262H330Q328 352 256 352H144Q72 352 70 262Z', '#fff') + p('M296 276Q296 334 246 340Q312 344 318 276Z', '#DCE3F0') + f('M58 250H342Q350 250 350 260T342 270H58Q50 270 50 260T58 250Z', '#fff')
      + e(116, 244, 20, 18, '#DFF4FF', 5) + e(146, 250, 16, 14, '#DFF4FF', 5) + e(262, 248, 18, 16, '#DFF4FF', 5) + e(290, 242, 14, 13, '#DFF4FF', 5) + e(98, 214, 9, 9, '#DFF4FF', 4) + e(312, 214, 7, 7, '#DFF4FF', 4) + tube('M330 250V224Q330 212 318 212H310', '#F2B134', 9) },
  { id: 'bat', name: 'Båt', say: 'i en båt',
    art: l('M92 262V128', 9) + f('M88 130L88 236L34 236Z', '#fff') + f('M96 126L118 136L96 146Z', '#E5483B', 4) + f('M48 262H352Q338 338 282 338H116Q62 338 48 262Z', '#E5483B') + l('M60 290H340', 8, '#fff') + e(140, 312, 9, 9, '#BFE9FF', 4) + e(200, 312, 9, 9, '#BFE9FF', 4) + e(260, 312, 9, 9, '#BFE9FF', 4)
      + f('M16 334q23-18 46 0t46 0t46 0t46 0t46 0t46 0t46 0t46 0V372H16Z', '#59B6EC') },
  { id: 'skateboard', name: 'Skate\u00ADboard', say: 'på skateboard', back: true,
    art: wheel(130, 354, 16, '#FFC531', 4) + wheel(270, 354, 16, '#FFC531', 4) + f('M62 312Q74 334 104 334H296Q326 334 338 312L350 320Q336 348 300 348H100Q64 348 50 320Z', '#B065D6') + l('M30 330H8M34 348H14M40 312H20', 5) },
  { id: 'traktor', name: 'Traktor', say: 'på en traktor',
    art: l('M282 236V186', 14) + l('M282 236V188', 5, '#9AA3B5') + f('M150 254H330Q338 254 338 264V326H132V286Z', '#E5483B') + l('M292 270H326M292 284H326M292 298H326', 5) + f('M178 254L186 232H238L246 254Z', '#E5483B') + wheel(112, 302, 64, '#FFC531', 12) + l('M112 260V274M112 330V344M70 302H84M140 302H154', 5) + wheel(304, 334, 34, '#FFC531', 7) + e(334, 262, 8, 8, '#FFF3B0', 5) },
  { id: 'raket', name: 'Raket', say: 'på en raket',
    art: p('M84 268L22 250L48 282L8 300L48 318L22 350L84 332Z', '#FF8A2B') + l('M84 268L22 250L48 282L8 300L48 318L22 350L84 332', 6) + p('M84 280L48 284L62 300L48 316L84 320Z', '#FFE15A') + f('M112 262L84 226H142L172 258ZM112 338L84 372H142L172 342Z', '#E5483B') + f('M84 262H262C318 262 356 284 376 300C356 316 318 338 262 338H84Z', '#F4F6FB') + f('M300 268C332 276 360 290 376 300C360 310 332 324 300 332Q312 300 300 268Z', '#E5483B') + e(242, 300, 20, 20, '#59B6EC') + l('M112 262V338', 6) + l('M150 300H206', 5) },
  { id: 'kundvagn', name: 'Kundvagn', say: 'i en kundvagn',
    art: l('M54 226H88L118 336H306', 14) + l('M54 226H88L118 336H306', 4, '#9AA3B5') + f('M92 244H342L314 318H112Z', '#DCE3F0') + l('M104 268H334M108 294H324M140 246L150 316M182 246V316M224 246V316M268 246L262 316M306 246L292 316', 5) + l('M54 226H76', 16) + l('M56 226H74', 7, '#E5483B') + wheel(142, 354, 16) + wheel(290, 354, 16) },
  { id: 'kvast', name: 'Kvast', say: 'på en kvast', back: true,
    art: l('M96 306L372 252', 18) + l('M96 306L370 252', 7, '#C98A4B') + f('M110 280C70 270 34 276 14 300C26 306 20 316 10 322C24 326 24 338 18 348C50 352 90 344 118 324Z', '#F2B134') + l('M104 292L44 298M106 304L38 318M110 314L50 334', 4) + f('M104 276L122 272L130 322L112 328Z', '#E5483B', 5) },
  { id: 'skidor', name: 'Skidor', say: 'på skidor', back: true,
    art: l('M40 366H310Q350 366 358 336', 18) + l('M40 366H310Q350 366 357 338', 7, '#59B6EC') + l('M24 344H290Q330 344 338 314', 18) + l('M24 344H290Q330 344 337 316', 7, '#E5483B') + l('M124 246L92 352M80 338l24 8', 7) },
  { id: 'badanka', name: 'Badanka', say: 'på en badanka',
    art: f('M66 246C62 204 126 194 142 232C146 246 144 258 150 266H300C330 266 348 250 366 232C378 300 344 350 262 350H140C76 350 48 312 76 280C68 272 66 258 66 246Z', '#FFD83D') + f('M70 232C44 228 26 238 28 248C38 262 58 264 74 258Z', '#FF8A2B', 5) + eye(98, 230, 8) + f('M196 290Q250 268 296 292Q276 328 226 322Q200 316 196 290Z', '#FFC21A', 5) + f('M16 344q23-16 46 0t46 0t46 0t46 0t46 0t46 0t46 0t46 0V374H16Z', '#59B6EC') },
  { id: 'snigel', name: 'Snigel', say: 'på en snigel',
    art: l('M66 268L50 224M88 262L92 218', 7) + dot(48, 220, 9) + dot(92, 214, 9) + f('M44 292C40 258 104 252 112 292C116 312 128 316 150 318H330Q366 336 372 358H96C60 358 46 332 44 292Z', '#9ED36A') + eye(66, 290, 6) + l('M58 310Q70 318 84 310', 5) + f('M126 322C112 250 160 240 214 240C284 240 316 276 308 324Z', '#E58B4A') + l('M160 318C152 272 208 262 238 272C272 286 264 318 232 314C208 310 212 292 228 294', 6) },
];

// Det på huvudet: nederkanten ligger i (0, 0).
const HAT = [
  { id: 'krona', name: 'Krona', say: 'med krona', art: f('M-46 6L-54 -50L-26 -26L0 -62L26 -26L54 -50L46 6Q0 18 -46 6Z', '#FFC531') + dot(-54, -52, 7, '#E5483B') + dot(0, -64, 7, '#59B6EC') + dot(54, -52, 7, '#E5483B') + l('M-46 -6Q0 6 46 -6', 4) },
  { id: 'kock', name: 'Kock\u00ADmössa', say: 'med kockmössa', art: f('M-40 -24C-74 -30 -70 -72 -40 -70C-34 -94 34 -94 40 -70C70 -72 74 -30 40 -24Z', '#fff') + f('M-42 -30Q0 -18 42 -30V6Q0 18 -42 6Z', '#fff') + l('M-16 -52V-30M16 -52V-30', 4, '#B9C2D4') },
  { id: 'cowboy', name: 'Cowboy\u00ADhatt', say: 'med cowboyhatt', art: f('M-84 -16C-60 20 60 20 84 -16C60 -6 44 -6 40 -8C44 -60 28 -76 14 -70Q0 -62 -14 -70C-28 -76 -44 -60 -40 -8C-44 -6 -60 -6 -84 -16Z', '#B5702B') + l('M-40 -18Q0 -6 40 -18', 9, '#6B3F14') },
  { id: 'tomte', name: 'Tomte\u00ADluva', say: 'med tomteluva', art: f('M-46 0C-44 -50 -6 -84 40 -76C66 -72 78 -52 76 -34C58 -54 44 -44 46 0Z', '#E5483B') + e(76, -30, 13, 13, '#fff') + f('M-50 -12Q-56 12 -44 14Q0 26 44 14Q56 12 50 -12Q0 2 -50 -12Z', '#fff') },
  { id: 'cylinder', name: 'Hög hatt', say: 'med hög hatt', art: f('M-36 -4L-40 -86Q0 -96 40 -86L36 -4Z', '#3A3440') + l('M-37 -22Q0 -12 37 -22', 12, '#E5483B') + f('M-70 -8Q0 -22 70 -8Q74 8 0 14Q-74 8 -70 -8Z', '#3A3440') + l('M-36 -9Q0 -2 36 -9', 4) },
  { id: 'party', name: 'Party\u00ADhatt', say: 'med partyhatt', art: f('M-36 6L0 -88L36 6Q0 18 -36 6Z', '#59B6EC') + l('M-28 -14Q-4 -6 20 -34M-18 -42Q0 -38 10 -58', 7, '#FFC531') + e(0, -90, 13, 13, '#FF7EB6') },
  { id: 'propeller', name: 'Propeller\u00ADmössa', say: 'med propellermössa', art: l('M0 -56V-78', 7) + f('M0 -78C-20 -96 -62 -94 -64 -82C-60 -70 -22 -68 0 -78C22 -88 60 -90 64 -78C60 -66 20 -62 0 -78Z', '#57B26A', 5) + f('M-48 6C-48 -78 48 -78 48 6Q0 18 -48 6Z', '#FFC531') + p('M0 -54C22 -54 42 -34 45 3Q22 9 14 10C18 -20 12 -46 0 -54Z', '#E5483B') + l('M0 -56C-14 -40 -18 -14 -14 10M0 -56C14 -40 18 -14 14 10', 4) + e(0, -58, 7, 7, '#57B26A', 5) },
  { id: 'viking', name: 'Vikinga\u00ADhjälm', say: 'med vikingahjälm', art: f('M-42 -20C-76 -22 -90 -52 -76 -80C-68 -58 -56 -52 -38 -48ZM42 -20C76 -22 90 -52 76 -80C68 -58 56 -52 38 -48Z', '#FFF1CF') + f('M-48 6C-48 -72 48 -72 48 6Q0 18 -48 6Z', '#AEB9CB') + f('M-50 -8Q0 4 50 -8V8Q0 22 -50 8Z', '#F2B134', 5) + l('M0 -54V0', 8, '#F2B134') },
  { id: 'kruka', name: 'Blom\u00ADkruka', say: 'med en blomkruka på huvudet', art: l('M0 -44V-82', 7, '#3F9A4B') + f('M0 -58C-20 -76 -34 -68 -32 -58C-22 -48 -8 -50 0 -58Z', '#57B26A', 4) + e(-12, -92, 10, 10, '#FF7EB6', 4) + e(12, -92, 10, 10, '#FF7EB6', 4) + e(-8, -108, 10, 10, '#FF7EB6', 4) + e(10, -106, 10, 10, '#FF7EB6', 4) + dot(1, -98, 7, '#FFC531') + f('M-34 -34H34L26 8Q0 16 -26 8Z', '#D9722A') + f('M-42 -48H42V-30H-42Z', '#D9722A') },
  { id: 'kastrull', name: 'Kastrull', say: 'med en kastrull på huvudet', art: l('M44 -38H112', 17) + l('M46 -38H110', 6, '#6B4A34') + f('M-48 6V-58Q0 -70 48 -58V6Q0 18 -48 6Z', '#AEB9CB') + e(0, -58, 48, 10, '#C9D3E2') + p('M-36 -38Q-34 -8 -26 4L-38 2Q-42 -20 -36 -38Z', '#E4EBF5') },
];

// Det i handen: handen är i (0, 0).
const THING = [
  { id: 'korv', name: 'Varmkorv', say: 'en varmkorv', art: f('M-34 -10C-40 -34 30 -72 48 -56C60 -42 -18 6 -34 -10Z', '#F2B868') + f('M-46 -20C-52 -36 42 -88 58 -72C68 -58 -34 -4 -46 -20Z', '#D9532C') + f('M-30 8C-46 0 -34 -14 -20 -20C10 -34 34 -44 54 -50C66 -40 52 -22 24 -8C2 4 -16 12 -30 8Z', '#F7CE8A') + l('M-28 -26q8-14 14-10t14-8t14-7t14-7t14-6', 5, '#FFD83D') },
  { id: 'glass', name: 'Glass', say: 'en glass', art: f('M-20 -26L4 38L28 -26Z', '#E9A95B') + l('M-12 -8L14 12M20 -8L-6 12', 3) + e(4, -76, 25, 23, '#8B5A3C') + e(-12, -46, 25, 22, '#FF9DB5') + e(22, -44, 25, 22, '#FFF3D6') + dot(6, -102, 8, '#E5483B') + l('M8 -108q6-10 14-10', 4) },
  { id: 'gitarr', name: 'Gitarr', say: 'en gitarr', art: `<g transform="rotate(24)">${l('M0 -14V-112', 18)}${l('M0 -14V-110', 7, '#6B3F14')}${f('M-13 -132H13V-106H-13Z', '#6B3F14', 5)}${f('M0 -40C26 -42 30 -20 22 -6C40 6 38 48 0 50C-38 48 -40 6 -22 -6C-30 -20 -26 -42 0 -40Z', '#E58B2A')}${dot(0, 4, 11)}${l('M-14 30H14', 6)}${l('M0 -104V28', 2.5, '#FFF3D6')}</g>` },
  { id: 'ballong', name: 'Ballong', say: 'en ballong', art: l('M0 6C-14 -20 24 -30 14 -62', 4) + f('M14 -150C50 -150 56 -104 40 -84C32 -72 22 -66 14 -66C6 -66 -4 -72 -12 -84C-28 -104 -22 -150 14 -150Z', '#E5483B') + f('M8 -66L14 -72L20 -66L22 -56H6Z', '#E5483B', 4) + l('M-2 -124Q2 -136 12 -138', 6, '#FFC2B8') },
  { id: 'paraply', name: 'Paraply', say: 'ett paraply', art: l('M0 -122V20Q0 34 12 34T24 22', 8) + f('M-78 -72C-74 -128 -34 -146 0 -146C34 -146 74 -128 78 -72Q65 -86 52 -72Q39 -86 26 -72Q13 -86 0 -72Q-13 -86 -26 -72Q-39 -86 -52 -72Q-65 -86 -78 -72Z', '#B065D6') + l('M-26 -72C-24 -110 -10 -138 0 -146M26 -72C24 -110 10 -138 0 -146', 4) + l('M0 -146V-158', 6) },
  { id: 'spo', name: 'Metspö', say: 'ett metspö', art: l('M-10 26L46 -128', 9) + l('M-10 26L46 -128', 3, '#C98A4B') + l('M46 -128V-34', 3) + f('M46 -40C60 -28 60 -8 46 4L34 16H60L46 4C32 -8 32 -28 46 -40Z', '#59B6EC', 5) + dot(43, -22, 3.5) + e(0, -4, 9, 9, '#9AA3B5', 4) },
  { id: 'trumpet', name: 'Trumpet', say: 'en trumpet', art: `<g transform="rotate(-24)">${f('M-22 -10H46L74 -34V30L46 8H-22Z', '#FFC531')}${f('M6 8H34V26Q34 32 28 32H12Q6 32 6 26Z', '#FFC531', 5)}${l('M8 -10V-24M20 -10V-24M32 -10V-24', 7)}${f('M-32 -10H-20V8H-32Z', '#FFE9A8', 4)}</g>` + l('M84 -58l14-10M88 -36h18M78 -78l6-16', 5) },
  { id: 'pizza', name: 'Pizza', say: 'en pizzabit', art: f('M0 24L-42 -72Q0 -98 44 -70Z', '#FFD257') + f('M-50 -74Q0 -112 52 -72Q56 -54 42 -58Q0 -84 -40 -60Q-56 -58 -50 -74Z', '#D98E3F') + e(-10, -48, 11, 11, '#E5483B', 4) + e(18, -42, 11, 11, '#E5483B', 4) + e(2, -16, 9, 9, '#E5483B', 4) + l('M-24 -34v18M16 -14v18', 6, '#FFD257') },
  { id: 'blomma', name: 'Blomma', say: 'en blomma', art: l('M0 26C-6 -20 8 -50 6 -84', 7, '#3F9A4B') + f('M2 -14C22 -38 40 -34 42 -26C38 -8 18 -4 2 -14Z', '#57B26A', 4) + [0, 60, 120, 180, 240, 300].map((a) => `<g transform="translate(6 -102) rotate(${a})">${e(0, -24, 12, 17, '#fff', 5)}</g>`).join('') + e(6, -102, 13, 13, '#FFC531', 5) },
  { id: 'borste', name: 'Tand\u00ADborste', say: 'en tandborste', art: `<g transform="rotate(14)">${f('M-8 34L-6 -84Q-6 -128 6 -128Q14 -128 14 -116L8 34Q0 42 -8 34Z', '#4FC3B5')}${f('M12 -122H36V-80H12Z', '#fff', 5)}${l('M14 -108H34M14 -94H34', 3)}</g>` + e(56, -120, 9, 9, '#DFF4FF', 4) + e(70, -98, 6, 6, '#DFF4FF', 4) },
];

// Platsen: det bakom figuren, uppe till vänster eller över hela bilden.
const PLACE = [
  { id: 'sol', name: 'Sol', say: 'i solsken', art: [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => `<g transform="translate(66 72) rotate(${a})">${l('M0 -48V-64', 8)}</g>`).join('') + e(66, 72, 36, 36, '#FFD83D') + eye(55, 68, 4.5) + eye(77, 68, 4.5) + l('M52 82Q66 94 80 82', 4) },
  { id: 'regn', name: 'Regn', say: 'i ösregn', art: f('M30 88C2 86 8 52 34 54C36 28 76 22 86 44C110 34 132 56 120 74C128 90 112 92 104 90Z', '#AEB9CB') + [[34, 112], [66, 122], [98, 112], [20, 160], [50, 172], [84, 164], [114, 158], [340, 60], [372, 90], [348, 120], [378, 170]].map(([x, y]) => l(`M${x} ${y}l-8 24`, 7, '#59B6EC')).join('') },
  { id: 'mane', name: 'Måne', say: 'i månsken', art: f('M86 26C44 22 18 54 24 90C30 126 70 140 98 122C68 118 52 96 54 72C56 50 70 34 86 26Z', '#FFE15A') + [[126, 44, 11], [30, 168, 9], [356, 40, 12], [376, 118, 9]].map(([x, y, r]) => f(`M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3}L${x + r} ${y}L${x + r * 0.3} ${y + r * 0.3}L${x} ${y + r}L${x - r * 0.3} ${y + r * 0.3}L${x - r} ${y}L${x - r * 0.3} ${y - r * 0.3}Z`, '#FFE15A', 4)).join('') },
  { id: 'vulkan', name: 'Vulkan', say: 'vid en vulkan', art: f('M44 66C24 62 26 34 48 34C50 12 86 8 92 28C116 22 122 54 100 60Z', '#AEB9CB') + f('M4 330L50 92Q74 104 98 92L160 330Z', '#8B5A44') + f('M50 92Q74 104 98 92L112 146Q100 160 94 140Q86 170 76 138Q66 156 58 132Q48 150 40 140Z', '#FF7A2B', 5) },
  { id: 'palm', name: 'Palm', say: 'under en palm', art: tube('M52 346C44 270 50 190 84 112', '#B98146', 13) + l('M42 300l18 4M42 262l18 3M46 224l18 4M54 188l17 6M66 150l16 8', 4) + [['M84 108C50 82 18 92 6 122C34 112 60 112 84 108Z'], ['M84 108C60 66 30 48 8 54C36 72 58 92 84 108Z'], ['M84 108C94 64 124 42 150 48C124 66 104 88 84 108Z'], ['M84 108C118 86 146 96 156 124C130 114 106 114 84 108Z']].map(([d]) => f(d, '#57B26A', 5)).join('') + dot(76, 118, 9, '#6B3F14') + dot(94, 120, 9, '#6B3F14') },
  { id: 'regnbage', name: 'Regnbåge', say: 'under en regnbåge', art: [['#E5483B', 184], ['#FF9B2F', 168], ['#FFD83D', 152], ['#57B26A', 136], ['#59B6EC', 120]].map(([c, r]) => `<path d="M${200 - r} 236A${r} ${r} 0 0 1 ${200 + r} 236" fill="none" stroke="${c}" stroke-width="17"/>`).join('') + l('M7 236A193 193 0 0 1 393 236M89 236A111 111 0 0 1 311 236', 5) + f('M6 262C-8 242 12 226 28 236C40 218 70 222 74 240C98 240 100 264 82 266H22Z', '#fff') + f('M318 266C300 262 306 240 326 240C330 222 360 218 372 236C388 226 408 242 394 262L378 266Z', '#fff') },
  { id: 'sno', name: 'Snö', say: 'i snöfall', art: [[46, 60, 26], [112, 28, 15], [24, 146, 17], [92, 118, 13], [348, 44, 22], [380, 132, 15], [318, 22, 11], [36, 226, 14]].map(([x, y, r]) => `<g transform="translate(${x} ${y})">${[0, 60, 120].map((a) => `<g transform="rotate(${a})">${l(`M0 ${-r}V${r}M${-r * 0.3} ${-r * 0.72}L0 ${-r * 0.42}L${r * 0.3} ${-r * 0.72}M${-r * 0.3} ${r * 0.72}L0 ${r * 0.42}L${r * 0.3} ${r * 0.72}`, r > 18 ? 6 : 4.5, '#4E9BD8')}</g>`).join('')}</g>`).join('') },
  { id: 'ufo', name: 'Ufo', say: 'under ett ufo', art: p('M46 92L6 214H142L102 92Z', '#FFF3B0') + l('M46 100L10 206M102 100L138 206', 4, '#E3C94F') + f('M44 66C44 30 104 30 104 66Z', '#BFE9FF') + e(74, 78, 64, 21, '#AEB9CB') + dot(38, 82, 6, '#E5483B') + dot(62, 88, 6, '#FFD83D') + dot(86, 88, 6, '#57B26A') + dot(110, 82, 6, '#E5483B') },
];

export const SAKER = { who: WHO, ride: RIDE, hat: HAT, thing: THING, place: PLACE };
export const CATS = ['who', 'ride', 'hat', 'thing', 'place'];
// Frågan om varje del när laget ska säga vad de ser.
export const ASK = { who: 'Vem är det?', ride: 'Vad åker den på?', hat: 'Vad har den på huvudet?', thing: 'Vad har den i handen?', place: 'Vad finns runt omkring?' };

const find = (cat, id) => SAKER[cat].find((x) => x.id === id);
export const nameOf = (cat, id) => find(cat, id)?.name ?? '';
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// Bilden i ord: "En ko på vespa med krona och en varmkorv, i solsken". Det som saknas hoppas över.
export function describe(pic) {
  const say = (cat) => (pic[cat] ? find(cat, pic[cat])?.say ?? '' : '');
  const thing = say('thing') ? (say('hat') ? `och ${say('thing')}` : `med ${say('thing')}`) : '';
  const text = [say('who') || 'någon', say('ride'), say('hat'), thing].filter(Boolean).join(' ');
  return cap(say('place') ? `${text}, ${say('place')}` : text);
}

const svg = (box, html, cls = '') => `<svg class="kb ${cls}" viewBox="${box}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${html}</svg>`;
const put = (x, y, s, html) => `<g transform="translate(${x} ${y}) scale(${s})">${html}</g>`;

// Hela bilden, sedd bakifrån och fram: platsen, det de åker på (eller efter figuren), figuren, hatten och saken.
export function picture(pic, cls = '') {
  const who = find('who', pic.who);
  const ride = pic.ride ? find('ride', pic.ride) : null;
  const [hx, hy, hs] = who.hat ?? [200, 82, 1];
  return svg('-20 -50 440 440', [
    pic.place ? find('place', pic.place).art : '',
    ride?.back ? ride.art + legs(who.leg) : '',
    pic.thing ? put(292, 178, 0.94, find('thing', pic.thing).art) : '',
    who.art,
    ride && !ride.back ? ride.art : '',
    pic.hat ? put(hx, hy, hs, find('hat', pic.hat).art) : '',
  ].join(''), cls);
}

// En enda del, till svarsknapparna.
const BOX = { who: '92 -4 216 216', ride: '0 186 380 200', hat: '-104 -124 224 150', thing: '-90 -164 200 212', place: '0 0 164 216' };
const TIGHT = { regnbage: '0 24 400 260', cykel: '40 200 320 186' };
export const piece = (cat, id, cls = '') => svg(TIGHT[id] ?? BOX[cat], find(cat, id)?.art ?? '', cls);

// ---------------- plumparna, konstnärerna och det som står på bordet ----------------
const SKINN = '#FFD3AE';
const BLOT_ART = {
  nose: f('M52 8C50 34 24 46 24 64C24 78 40 82 50 75C60 82 76 78 76 64C76 46 56 34 52 8Z', SKINN, 5) + e(38, 66, 5, 4, INK, 0) + e(62, 66, 5, 4, INK, 0) + l('M50 82C40 92 60 96 50 104M22 98q10-8 18 0t18 0t18-2', 5, '#E5483B'),
  hand: tube('M34 56V22', SKINN, 9) + tube('M48 54V14', SKINN, 9) + tube('M62 54V18', SKINN, 9) + tube('M76 58V30', SKINN, 9) + tube('M36 74L16 56', SKINN, 9) + f('M28 52H82V78Q82 98 56 98T28 78Z', SKINN, 5) + p('M29 44H81V60H29Z', SKINN) + l('M38 78L72 78M44 70l-8 8 8 8', 6, '#E5483B'),
  voice: f('M10 14H90Q98 14 98 22V62Q98 70 90 70H50L30 92V70H10Q2 70 2 62V22Q2 14 10 14Z', '#FFE15A', 5) + l('M20 34h30M58 34h22M20 50h18M46 50h34', 6),
  blind: e(50, 56, 38, 40, SKINN, 5) + f('M10 40Q50 28 90 40V60Q50 50 10 60Z', '#2F86D6', 5) + f('M88 46L104 34L100 52L108 64L88 56Z', '#2F86D6', 5) + l('M36 78Q50 88 64 76', 5) + p('M18 34Q50 2 82 34Q50 24 18 34Z', '#6B3F14'),
  thick: `<g transform="rotate(38 50 50)">${f('M38 -8H62L58 44H42Z', '#C98A4B', 5)}${f('M36 42H64V60H36Z', '#AEB9CB', 5)}${f('M34 60H66C70 84 58 104 50 112C42 104 30 84 34 60Z', '#E5483B', 5)}</g>`,
  ghost: `<g opacity=".9">${`<path d="M36 34V20H64V34L78 52V92Q78 100 70 100H30Q22 100 22 92V52Z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-dasharray="1 10"/>`}</g>` + f('M34 6H66V20H34Z', '#9AA3B5', 5) + l('M34 70q8-8 16 0t16 0', 5, '#C9D3E2') + eye(42, 58, 4) + eye(58, 58, 4),
  mirror: `<path d="M50 4V104" stroke="${INK}" stroke-width="5" stroke-dasharray="7 9" fill="none"/>` + f('M40 22V86L6 86Z', '#59B6EC', 5) + f('M60 22V86L94 86Z', '#fff', 5),
  slip: f('M44 12C38 32 40 44 50 52C60 44 62 32 56 12Q50 6 44 12Z', '#FFD83D', 5) + f('M50 50C34 52 14 62 6 84C24 84 40 80 50 66C60 80 76 84 94 84C86 62 66 52 50 50Z', '#FFD83D', 5) + f('M50 50C42 64 42 84 50 98C58 84 58 64 50 50Z', '#FFE98A', 5) + l('M4 98H26M74 98H96', 5),
  line: l('M14 88C2 60 22 20 50 22C84 24 92 66 62 76C38 84 26 58 46 48C62 42 68 56 58 62', 13) + l('M14 88C2 60 22 20 50 22C84 24 92 66 62 76C38 84 26 58 46 48C62 42 68 56 58 62', 4, '#fff') + dot(14, 90, 9, '#E5483B'),
  stamp: `<path d="M14 14H86V92H14Z" fill="#fff" stroke="${INK}" stroke-width="13" stroke-dasharray="1 10.6"/>` + p('M12 12H88V94H12Z', '#fff') + f('M22 22H78V84H22Z', '#BFE9FF', 4) + e(50, 54, 18, 17, '#FFA9BC', 4) + eye(44, 50, 3) + eye(56, 50, 3) + e(50, 59, 7, 5, '#FF8FA8', 3),
};
export const blotIcon = (id, cls = '') => svg('-6 -8 116 122', BLOT_ART[id] ?? '', cls);

// En konstnär som tittar fram över staffliet. mode är steget: wait, look, draw eller done.
const HY = ['#FFD3AE', '#F2B98A', '#C98650', '#8D5A35', '#FFE3C7', '#E8A97A'];
const HAR = ['#6B3F14', '#2B1B12', '#E8B23A', '#C2461F', '#D9D4CC', '#111'];
const FRISYR = [
  (c) => p('M54 92C44 40 156 40 146 92C150 70 140 58 100 58C60 58 50 70 54 92Z', c),
  (c) => f('M56 70C40 84 40 120 52 132C62 134 66 120 62 96ZM144 70C160 84 160 120 148 132C138 134 134 120 138 96Z', c, 5),
  (c) => e(48, 82, 14, 14, c, 5) + e(152, 82, 14, 14, c, 5),
  (c) => f('M54 78l-12 8 12 6-10 10 14 4 4-26ZM146 78l12 8-12 6 10 10-14 4-4-26Z', c, 5),
];
const SKAGG = (c) => f('M62 102C64 142 136 142 138 102C126 116 112 112 100 112C88 112 74 116 62 102Z', c, 5);
export function artist(i, mode, color) {
  const [hy, har] = [HY[(i * 5 + 1) % HY.length], HAR[(i * 7 + 2) % HAR.length]];
  const glas = i % 3 === 1;
  const y = 92;
  const see = {
    wait: eye(82, y, 5.5) + eye(118, y, 5.5) + l('M74 78q8-6 15-2M126 78q-8-6-15-2', 5),
    look: e(78, y - 2, 20, 23, '#fff', 5) + e(122, y - 2, 20, 23, '#fff', 5) + `<g class="kl-pupill">${dot(78, y, 9)}${dot(122, y, 9)}${dot(81, y - 4, 3, '#fff')}${dot(125, y - 4, 3, '#fff')}</g>`,
    draw: l('M73 94q9 7 18 0M109 94q9 7 18 0', 5.5) + l('M72 80q9-4 17 2M128 80q-9-4-17 2', 5),
    done: l('M72 96q10-14 20 0M108 96q10-14 20 0', 6),
  }[mode];
  const mun = {
    wait: l('M90 120h20', 5),
    look: e(100, 124, 7, 8, INK, 0),
    draw: l('M84 118Q100 128 116 118', 5) + f('M104 122C104 138 120 138 120 120Z', '#FF7E9B', 4),
    done: f('M80 114Q100 142 120 114Z', '#fff', 5),
  }[mode];
  return svg('20 0 160 146', `<g class="kl-huvud">${i % 4 === 1 ? FRISYR[1](har) : ''}${e(100, 96, 46, 46, hy)}${i % 4 === 1 ? FRISYR[0](har) : FRISYR[i % 4](har)}${i % 5 === 3 ? SKAGG(har) : ''}${e(66, 110, 8, 5, '#FF8FA3', 0)}${e(134, 110, 8, 5, '#FF8FA3', 0)}${see}${glas && mode !== 'look' ? l('M98 92h4', 4) + `<circle cx="82" cy="92" r="16" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="118" cy="92" r="16" fill="none" stroke="${INK}" stroke-width="4"/>` : ''}${mun}${l('M112 22l8-14', 9)}${f('M50 64C28 40 78 8 122 18C166 26 172 58 150 66C120 54 82 54 50 64Z', color)}</g>`, `kl-artist m-${mode}`);
}

// Den som ritar är någon i sällskapet: ansiktet (ett foto eller en figur) i en basker, med stora glasögon medan
// den tittar på bilden. who är { url, tint, photo }.
export function artistFace(who, mode, color) {
  const [x, y, w] = who.photo ? [54, 46, 92] : [50, 38, 100]; // ögonen ska synas mellan baskern och staffliet
  const glas = mode === 'look' ? `<g>${e(80, 90, 21, 21, 'rgba(255,255,255,.55)', 6) + e(122, 90, 21, 21, 'rgba(255,255,255,.55)', 6) + l('M101 87h1', 6)}<g class="kl-pupill">${dot(80, 91, 9)}${dot(122, 91, 9)}${dot(83, 87, 3, '#fff')}${dot(125, 87, 3, '#fff')}</g></g>` : '';
  return svg('20 0 160 146', `<g class="kl-huvud"><circle cx="100" cy="96" r="46" fill="${who.tint}"/><clipPath id="kl-ansikte"><circle cx="100" cy="96" r="46"/></clipPath><image href="${who.url}" x="${x}" y="${y}" width="${w}" height="${w}" preserveAspectRatio="xMidYMid slice" clip-path="url(#kl-ansikte)"/><circle cx="100" cy="96" r="46" fill="none" stroke="${INK}" stroke-width="6"/>${glas}${l('M112 22l8-14', 9)}${f('M50 64C28 40 78 8 122 18C166 26 172 58 150 66C120 54 82 54 50 64Z', color)}</g>`, `kl-artist m-${mode}`);
}

// Konstkritikern: en katt med monokel som har sett allt förut.
export const critic = (cls = '') => svg('6 4 188 190', [
  f('M42 82L32 16L88 48ZM158 82L168 16L112 48Z', '#8B84A6'), p('M50 68L44 36L74 50ZM150 68L156 36L126 50Z', '#FFB3BF'),
  f('M100 40C150 40 172 72 170 106C168 144 138 162 100 162C62 162 32 144 30 106C28 72 50 40 100 40Z', '#A7A0C0'),
  p('M100 112C126 102 146 118 142 136C136 154 116 158 100 158C84 158 64 154 58 136C54 118 74 102 100 112Z', '#fff'),
  e(68, 100, 19, 16, '#fff', 5) + dot(72, 105, 7.5) + f('M48 101C48 78 88 78 88 101Q68 94 48 101Z', '#8B84A6', 5),
  e(132, 100, 19, 18, '#fff', 5) + dot(129, 104, 8) + f('M112 98C112 78 152 78 152 98Q132 88 112 98Z', '#8B84A6', 5),
  `<circle cx="132" cy="100" r="30" fill="#BFE9FF" fill-opacity=".3" stroke="#D9A520" stroke-width="8"/>` + l('M160 112Q176 142 158 176', 4, '#D9A520'),
  l('M50 68Q66 62 80 70', 7) + `<g class="kl-bryn">${l('M112 58Q132 44 154 58', 8)}</g>`,
  f('M91 120h18l-9 11Z', '#FF7E9B', 4) + l('M100 131v7M100 138Q88 150 76 142M100 138Q112 146 124 138', 5),
  l('M50 126L18 119M50 136L18 141M150 128L184 121M150 138L182 144', 4),
  f('M100 172L62 154V192L100 178L138 192V154Z', '#E5342B', 5) + e(100, 173, 9, 10, '#B7221C', 5),
].join(''), cls);
