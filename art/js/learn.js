/* Step-by-step drawing lessons. Each step adds its own lines; the new ones are shown in gold. */
(function () {
  'use strict';
  var L = {
    face: { name: 'A Kathakali face', steps: [
      ['Draw a tall egg shape for the face.', '<path d="M200 130C270 130 285 200 280 260C275 340 235 385 200 385C165 385 125 340 120 260C115 200 130 130 200 130Z"/>'],
      ['Add the white chutti frame: a wide curve around the jaw, in two layers.', '<path d="M122 240C90 250 80 300 110 350C140 400 175 420 200 420C225 420 260 400 290 350C320 300 310 250 278 240"/><path d="M121 262C105 275 102 305 125 342C150 380 178 398 200 398C222 398 250 380 275 342C298 305 295 275 279 262"/>'],
      ['Draw long eyes that sweep out to the sides, with thick brows.', '<path d="M135 238Q165 215 192 240Q164 252 135 238M265 238Q235 215 208 240Q236 252 265 238"/><circle cx="165" cy="237" r="7"/><circle cx="235" cy="237" r="7"/><path d="M128 222Q165 188 195 222M272 222Q235 188 205 222"/>'],
      ['Add the forehead mark, the nose and the mouth.', '<path d="M192 150Q200 215 208 150M200 150V190M196 240Q192 280 180 295Q200 308 220 295Q208 280 204 240M170 335Q185 322 200 332Q215 322 230 335Q200 362 170 335M170 335H230"/>'],
      ['Build the crown: a band across the forehead and a tall dome above it.', '<path d="M118 165Q200 120 282 165L286 140Q200 92 114 140Z"/><path d="M138 120Q145 55 200 40Q255 55 262 120M160 108Q170 70 200 62Q230 70 240 108"/><circle cx="200" cy="28" r="12"/>'],
      ['Finish with the round halo, big earrings and a necklace.', '<path d="M116 150C70 120 80 30 150 22M284 150C330 120 320 30 250 22M150 22Q200 -2 250 22"/><circle cx="92" cy="265" r="24"/><circle cx="92" cy="265" r="9"/><circle cx="308" cy="265" r="24"/><circle cx="308" cy="265" r="9"/><path d="M118 405Q200 480 282 405M100 420Q200 520 300 420"/>']
    ] },
    boat: { name: 'A houseboat', steps: [
      ['Draw the long hull, curled up at both ends.', '<path d="M40 300Q60 370 120 372H290Q345 368 372 280Q340 320 290 322H120Q75 325 40 300Z"/>'],
      ['Add the big curved roof.', '<path d="M95 235Q110 150 200 150Q300 150 318 235Z"/>'],
      ['Draw the walls under the roof.', '<path d="M108 235V322M305 235V322M95 235H318"/>'],
      ['Add arched windows.', '<path d="M128 310V272Q146 248 164 272V310ZM186 310V272Q204 248 222 272V310ZM244 310V272Q262 248 280 272V310Z"/>'],
      ['Weave the roof with crossing curves.', '<path d="M120 235Q150 165 230 152M165 235Q190 180 270 172M290 235Q260 165 175 153M245 235Q220 182 135 176"/>'],
      ['Finish with water, a palm tree and the sun.', '<path d="M20 385Q60 372 100 385T180 385T260 385T340 385T390 385M60 410Q95 398 130 410T200 410T270 410"/><path d="M45 285Q35 190 62 110M62 110Q30 85 8 105M62 110Q45 70 20 65M62 110Q80 70 112 70M62 110Q100 95 122 118"/><circle cx="330" cy="90" r="34"/>']
    ] },
    elephant: { name: 'An elephant face', steps: [
      ['Draw the head: two soft bumps on top, narrowing to the trunk.', '<path d="M150 260Q120 200 135 140Q155 90 200 115Q245 90 265 140Q280 200 250 260"/>'],
      ['Add two big ears.', '<path d="M137 135Q60 80 35 170Q25 270 95 300Q135 290 148 255M263 135Q340 80 365 170Q375 270 305 300Q265 290 252 255"/>'],
      ['Draw the trunk, curling at the tip.', '<path d="M150 260Q170 300 172 355Q175 430 230 430Q265 425 255 395Q248 415 225 405Q215 390 222 355Q228 300 250 260"/>'],
      ['Add the eyes and tusks.', '<path d="M145 210Q160 198 175 210Q160 220 145 210M225 210Q240 198 255 210Q240 220 225 210M165 285Q130 330 105 335Q140 355 176 315M235 285Q270 330 295 335Q260 355 224 315"/>'],
      ['Draw the nettipattam, the golden forehead ornament.', '<path d="M160 118Q200 135 240 118L225 200Q212 260 200 285Q188 260 175 200Z"/><circle cx="200" cy="155" r="13"/><circle cx="188" cy="188" r="9"/><circle cx="212" cy="188" r="9"/><circle cx="200" cy="218" r="9"/><circle cx="200" cy="245" r="7"/>'],
      ['Finish with tassels and lines on the trunk.', '<path d="M175 345H222M177 368H221M183 390H217"/><circle cx="48" cy="300" r="10"/><path d="M48 310V345M38 345H58M352 310V345M342 345H362"/><circle cx="352" cy="300" r="10"/>']
    ] }
  };
  var cur = 'face', n = 0, box = document.getElementById('lesson');
  function show() {
    var s = L[cur].steps, body = '';
    for (var i = 0; i <= n; i++) body += '<g stroke="' + (i === n && n < s.length - 1 ? '#b9770e' : '#17160f') + '">' + s[i][1] + '</g>';
    box.innerHTML = '<svg class="sheet" viewBox="0 -10 400 510" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="' + L[cur].name + ', step ' + (n + 1) + '">' + body +
      '<g fill="#17160f" stroke="none" text-anchor="middle"><text x="200" y="478" font-family="Playfair Display,Georgia,serif" font-style="italic" font-size="15">Soul Good Life</text><text x="200" y="493" font-size="10">thesoulgoodlife.in</text></g></svg>';
    document.getElementById('step').textContent = 'Step ' + (n + 1) + ' of ' + s.length + '. ' + s[n][0];
    document.getElementById('back').disabled = n === 0; document.getElementById('next').disabled = n === s.length - 1;
  }
  document.getElementById('back').onclick = function () { n--; show(); };
  document.getElementById('next').onclick = function () { n++; show(); };
  document.querySelectorAll('[data-lesson]').forEach(function (b) {
    b.onclick = function () { cur = b.dataset.lesson; n = 0; document.querySelectorAll('[data-lesson]').forEach(function (x) { x.className = 'btn ' + (x === b ? 'btn--honey' : 'btn--ghost'); }); show(); };
  });
  show();
})();
