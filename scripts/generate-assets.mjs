import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Original vector artwork. All themes obey the same 160×160 transparent safe area.
const neon = {
  gem: '<path d="M80 18 126 53 111 113 80 143 49 113 34 53Z" fill="url(#g)"/><path d="M80 18 64 64 80 143 96 64Z" fill="#b3fff2" opacity=".65"/><path d="m34 53 30 11 32 0 30-11M49 113l15-49 16-46 16 46 15 49" fill="none" stroke="#d4fff9" stroke-width="2"/>',
  orb: '<ellipse cx="80" cy="83" rx="64" ry="20" transform="rotate(-30 80 83)" fill="none" stroke="#a287ff" stroke-width="9"/><circle cx="80" cy="80" r="40" fill="url(#g)"/><circle cx="69" cy="66" r="14" fill="#fff" opacity=".3"/><path d="M22 115c31 3 90-32 115-63" fill="none" stroke="#e3c8ff" stroke-width="6" stroke-linecap="round"/>',
  bolt: '<path d="M91 15 35 87h38l-9 60 62-82H88Z" fill="url(#g)" stroke="#ffefc1" stroke-width="3"/><path d="m91 15-28 63 22-1-21 70 42-75H83Z" fill="#fff9d0" opacity=".65"/>',
  prism: '<path d="m80 16 61 115-61 27-61-27Z" fill="url(#g)" stroke="#ddbaff" stroke-width="2"/><path d="m80 16 0 142 30-45Z" fill="#f8dbff" opacity=".55"/><path d="m19 131 61-30 61 30M80 16v85" fill="none" stroke="#fff" stroke-width="2" opacity=".65"/><circle cx="80" cy="90" r="14" fill="#fff" opacity=".8"/>',
  crown: '<path d="m24 48 27 18 29-43 29 43 27-18-15 67H39Z" fill="url(#g)" stroke="#fff1b7" stroke-width="3"/><path d="M40 123h80v13H40Z" fill="#ffc767"/><path d="m80 61 12 20-12 20-12-20Z" fill="#7f4ef4" stroke="#ffe4a0" stroke-width="2"/><circle cx="24" cy="42" r="7" fill="#fff4c1"/><circle cx="136" cy="42" r="7" fill="#fff4c1"/><circle cx="80" cy="20" r="7" fill="#fff4c1"/>',
  scatter: '<path d="m80 13 56 32v67l-56 33-56-33V45Z" fill="#1c3056" stroke="url(#g)" stroke-width="6"/><path d="m80 29 42 24v51l-42 25-42-25V53Z" fill="url(#g)" opacity=".7"/><circle cx="80" cy="78" r="26" fill="#101e3e" stroke="#cffff5" stroke-width="3"/><path d="M80 60v36M62 78h36" stroke="#e6fff8" stroke-width="5"/><text x="80" y="128" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-size="15" font-weight="900" letter-spacing="2">BONUS</text>',
  capsule: '<path d="m80 12 56 32v70l-56 33-56-33V44Z" fill="#142841" stroke="url(#g)" stroke-width="3"/><path d="m80 27 43 25v53l-43 25-43-25V52Z" fill="url(#g)" opacity=".18"/><circle cx="80" cy="79" r="28" fill="#102537" stroke="url(#g)" stroke-width="2"/><path d="M68 75v-8a12 12 0 0 1 24 0v8m-27 0h30v25H65Z" fill="none" stroke="#a0ffec" stroke-width="4"/><circle cx="80" cy="86" r="3" fill="#bffff0"/>',
};
const solar = {
  gem: '<path d="m80 20 48 28 0 65-48 28-48-28V48Z" fill="url(#g)" stroke="#c4ffe3" stroke-width="3"/><path d="m80 20-22 44 22 77 22-77Z" fill="#c5ffdd" opacity=".5"/><path d="m32 48 26 16h44l26-16M32 113l26-49m70 49-26-49" fill="none" stroke="#e5fff2" stroke-width="2"/>',
  orb: '<g stroke="#ffcf78" stroke-width="6" stroke-linecap="round"><path d="M80 14v15m0 102v15M14 80h15m102 0h15M33 33l11 11m72 72 11 11M33 127l11-11m72-72 11-11"/></g><circle cx="80" cy="80" r="43" fill="url(#g)" stroke="#ffecc0" stroke-width="3"/><circle cx="80" cy="80" r="30" fill="none" stroke="#ffeac1" stroke-width="2"/><path d="m80 53 12 27-12 27-12-27Z" fill="#fff3be"/>',
  bolt: '<path d="M85 13c11 40 49 55 42 93-5 26-25 39-49 38-33-1-49-20-46-48 2-21 19-37 23-55 4 18 7 25 13 29 16-19 20-35 17-57Z" fill="url(#g)" stroke="#ffd2a1" stroke-width="2"/><path d="M80 76c18 24 32 39 16 54-13 13-34 4-34-12 0-15 13-26 18-42Z" fill="#fff0a8"/>',
  prism: '<path d="m80 13 23 30 19 95-42 13-42-13 19-95Z" fill="url(#g)" stroke="#ffe9b6" stroke-width="2"/><path d="m80 13 0 138 22-9-14-99Z" fill="#ffdcaa" opacity=".6"/><path d="M58 62h44M52 91h56M47 120h66" stroke="#672d48" stroke-width="4"/><path d="m80 64 10 13-10 12-10-12Z" fill="#ffeac0"/>',
  crown: '<path d="m26 55 24 17 30-44 30 44 24-17-16 69H42Z" fill="url(#g)" stroke="#ffedb5" stroke-width="3"/><path d="M39 126h82v13H39Z" fill="#ffd67a"/><circle cx="80" cy="85" r="16" fill="#e1496f" stroke="#fff1bb" stroke-width="3"/><path d="M80 8v12m-28 6 8 10m48-10-8 10" stroke="#ffc469" stroke-width="4"/>',
  scatter: '<path d="M24 132h112v11H24Zm8-21h96v16H32Zm15-20h66v16H47Zm10-20h46v16H57ZM67 49h26v18H67Z" fill="url(#g)" stroke="#ffe5ad" stroke-width="2"/><circle cx="80" cy="29" r="16" fill="#ffd27b"/><path d="M80 4v7M56 12l7 6m41-6-7 6" stroke="#ffbb76" stroke-width="3"/><text x="80" y="134" text-anchor="middle" fill="#3f2133" font-family="Arial,sans-serif" font-size="14" font-weight="900" letter-spacing="2">BONUS</text>',
  capsule: '<path d="M46 31h68l13 94-47 22-47-22Z" fill="#4c2535" stroke="url(#g)" stroke-width="3"/><path d="M45 31 80 13l35 18-35 20Z" fill="url(#g)"/><circle cx="80" cy="88" r="26" fill="#321a2c" stroke="#ffc476" stroke-width="2"/><path d="m80 66 8 14 16 8-16 8-8 14-8-14-16-8 16-8Z" fill="url(#g)"/>',
};
const palette = {
  'neon-vault': { gem: ['#b1fff0','#18b6ac'], orb: ['#c2b4ff','#6631db'], bolt: ['#fff4ac','#ff9b35'], prism: ['#f2aaff','#9b36db'], crown: ['#fff1b3','#d78b28'], scatter: ['#b0fff3','#17bca6'], capsule: ['#a0ffeb','#27acbb'] },
  'solar-temple': { gem: ['#96ffc3','#239a83'], orb: ['#fff2ad','#eb9535'], bolt: ['#ffc36a','#ed4560'], prism: ['#ffd89a','#c07949'], crown: ['#fff0af','#db963e'], scatter: ['#ffdda0','#e89542'], capsule: ['#ffe8b2','#ce823c'] },
};
for (const [id, shapes] of Object.entries({ 'neon-vault': neon, 'solar-temple': solar })) {
  const directory = resolve('public/themes', id);
  await mkdir(directory, { recursive: true });
  for (const [name, shape] of Object.entries(shapes)) {
    const [light, dark] = palette[id][name];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><defs><linearGradient id="g" x1=".15" y1="0" x2=".85" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient><radialGradient id="a"><stop stop-color="${dark}" stop-opacity=".25"/><stop offset="1" stop-color="${dark}" stop-opacity="0"/></radialGradient></defs><circle cx="80" cy="84" r="76" fill="url(#a)"/>${shape}<path d="m25 22 2 6 6 2-6 2-2 6-2-6-6-2 6-2Zm111 103 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="${light}" opacity=".7"/></svg>`;
    await writeFile(resolve(directory, `${name}.svg`), svg);
  }
  const warm = id === 'solar-temple';
  const accent = warm ? '#faac64' : '#56e8e1';
  const background = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000"><defs><radialGradient id="sky"><stop stop-color="${warm ? '#71384a' : '#283a71'}"/><stop offset="1" stop-color="${warm ? '#160f20' : '#070b21'}"/></radialGradient><linearGradient id="fade" x2="0" y2="1"><stop stop-color="${accent}" stop-opacity=".22"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></linearGradient></defs><rect width="1600" height="1000" fill="url(#sky)"/><circle cx="800" cy="380" r="310" fill="none" stroke="${accent}" stroke-opacity=".12" stroke-width="2"/><circle cx="800" cy="380" r="350" fill="none" stroke="${accent}" stroke-opacity=".06" stroke-width="30"/><path d="M0 850 800 420 1600 850M0 950 800 420 1600 950M0 1050 800 420 1600 1050" stroke="${accent}" stroke-opacity=".08" fill="none"/>${Array.from({length:35},(_,i)=>`<circle cx="${(i*137+31)%1600}" cy="${(i*79+37)%800}" r="${i%3+1}" fill="${accent}" opacity="${.12+(i%4)*.06}"/>`).join('')}<path d="M80 650V310l130-80 95 70v350m990 0V300l95-70 130 80v340" fill="url(#fade)" stroke="${accent}" stroke-opacity=".12"/><path d="M0 780 210 700 305 730 435 690 580 770 780 720 980 790 1170 700 1300 740 1430 690 1600 760v240H0Z" fill="${warm ? '#160e1d' : '#050a1b'}"/></svg>`;
  await writeFile(resolve(directory, 'background.svg'), background);
}
console.log('Generated 16 original SVG assets for two themes.');
