// A single 24-unit line grid for workbench controls.
const icons={
 box:'M12 2 3 7v10l9 5 9-5V7L12 2Zm0 10L3 7m9 5 9-5m-9 5v10M7.5 4.5l9 5',
 layers:'m12 3 10 5-10 5L2 8l10-5Zm-10 9 10 5 10-5m-20 4 10 5 10-5',
 support:'M3 20h18M5 20V10l4-3m8 13v-8l3-3m-8 11V7m-7 5 7 4 5-4M3 4h18v3H3z',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 upload:'M12 16V4M7 9l5-5 5 5M4 15v5h16v-5',
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',
 folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10H3ZM3 10h18',
 grid:'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
 play:'m8 5 11 7-11 7z',pause:'M8 5v14M16 5v14',next:'M5 12h14m-6-6 6 6-6 6',
 back:'M18 12H6m5-5-5 5 5 5',right:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',
 close:'m6 6 12 12M18 6 6 18',check:'m4 12 5 5L20 6',
 settings:'M3 6h3m5 0h10M3 12h10m5 0h3M3 18h5m5 0h8M6 4h5v4H6zm7 6h5v4h-5zm-5 6h5v4H8z',
 goal:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
 shrink:'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
 reset:'M4 4v6h6M4.4 10a8 8 0 1 1 1 6',
 ruler:'M3 15 15 3l6 6L9 21zM12 6l3 3m-6 0 2 2m-5 1 3 3',
 measure:'M3 6v12m18-12v12M3 12h18M7 9l-3 3 3 3m10-6 3 3-3 3',
 info:'M2.5 12a9.5 9.5 0 1 0 19 0 9.5 9.5 0 1 0-19 0M12 11v5m0-9v.4',
 help:'M2.5 12a9.5 9.5 0 1 0 19 0 9.5 9.5 0 1 0-19 0M9.2 9a2.9 2.9 0 1 1 4 2.7c-1 .5-1.2 1-1.2 2M12 17v.1',
 warning:'M10.3 4.5a2 2 0 0 1 3.4 0l8 14A1.6 1.6 0 0 1 20 21H4a1.6 1.6 0 0 1-1.7-2.5ZM12 10v4m0 3v.1',
 ai:'m10 3 2.1 6.4L19 12l-6.9 2.3L10 21l-2.3-6.7L1 12l6.7-2.6zm9-2v6m-3-3h6m-3 12v5m-2.5-2.5h5',
 external:'M14 4h6v6M20 4 10 14M9 5H4v15h15v-5',
 cube:'M3 6.8 12 2l9 4.8V17L12 22l-9-5ZM3 7l9 5 9-5m-9 5v10',
 views:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7zm0 0 7 7m-7 0 7-7',
 print:'M5 18H3V9h18v9h-2M7 9V3h10v6m-10 5h10v7H7zm10-2h1',
 heat:'M10 13.2V5a2 2 0 0 1 4 0v8.2a4.5 4.5 0 1 1-4 0M12 17v-6m5-5h2m-2 3h1',
 bed:'M3 17h18v3H3zM7 3c-4 5 4 6 0 10m5-10c-4 5 4 6 0 10m5-10c-4 5 4 6 0 10',
 time:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M12 7v5l4 2',
 weight:'M6 8h12l3 13H3L6 8Zm3-3a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
 compare:'M3 4h7v16H3zm11 0h7v16h-7zM6 9h1m10 6h1',
 copy:'M8 8h12v13H8zM4 16V4h11',
 save:'M5 3h11l4 4v14H4V3zm3 0v6h8V3m-8 18v-7h8v7',
 brush:'M10 13 19 3l2 2-9 10M4 17c0-4 6-5 8-2-1 5-5 6-10 5 1-1 2-2 2-3',
 eraser:'m3 14 11-11 7 7-10 10H9zm5-5 7 7m-4 4h10',
 isom:'M3 15 12 10l9 5-9 5zM3 10l9-5 9 5',
 angle:'M3 20h18M3 20 16 4m-6 8a10 10 0 0 1 4 8',
 zoomIn:'M3 10a7 7 0 1 1 14 0 7 7 0 1 1-14 0m12 5 6 6M7 10h6m-3-3v6',
 zoomOut:'M3 10a7 7 0 1 1 14 0 7 7 0 1 1-14 0m12 5 6 6M7 10h6',
 rotate:'m14 4 5 1-1 5M19 5 13 11M3 14c0-6 7-7 7-7M3 14c0 4 4 6 9 6s9-3 9-6l-1-2',
 home:'m3 11 9-8 9 8M6 9v11h12V9M10 20v-6h4v6',
 steps:'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h4',
 nozzle:'M7 3h10v4H7zM5 7h14v5H5zm2 5 4 6h2l4-6M12 20v1',
 eye:'M2 12c5-10 15-10 20 0-5 10-15 10-20 0m7 0a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
 pin:'m14 3 7 7-4 1-5 6-5-5 6-5zM9 15l-6 6',
 prev:'m17 5-9 7 9 7zM5 5v14',skip:'m7 5 9 7-9 7zM19 5v14'
};
export function icon(id,size=18){
 return `<svg class="pi" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${id==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[id]||icons.box}"/></svg>`;
}
export const logo=`<svg width="34" height="36" viewBox="0 0 36 38" fill="none" aria-hidden="true"><path fill="#235ee7" d="M18 0 35 9.5 18 19 1 9.5Z"/><path fill="#80afff" d="m18 6 6.3 3.5L18 13l-6.3-3.5Z"/><path fill="#1949b3" d="M1 12.5 16.6 21v16L1 28.3Z"/><path fill="#397dff" d="M34.9 12.5 19.4 21v16L35 28.3v-5.4L24 29v-4.8l10.9-6Z"/></svg>`;

// Original schematic illustrations of open gantries and enclosures.
export function machineIcon(id,closed){
 const accent=['core','mk4s'].includes(id)?'#ed7838':id==='ke'?'#3484f4':'#29a27c';
 const gantry=closed?
    '<path fill="#2d3d4b" d="M13 9 50 9 59 14 59 54 50 59 13 59Z"/><path fill="#5d6979" d="M13 9h37v50H13z"/><path fill="#1d2d3c" d="M16 17h31v37H16Z"/><path fill="#394c5e" d="m17 53 29-35v35Z"/><path fill="#b1c5d1" d="M18 11h11v3H18z"/><path fill="'+accent+'" d="M44 11h3v2h-3z"/>':
    `<path stroke="#536578" stroke-width="4" fill="none" d="M15 54V9h${id==='mini'?4:34}v${id==='mini'?0:45}"/><path stroke="#c1ccd5" stroke-width="2.1" fill="none" d="M13 54V8h${id==='mini'?6:38}"/><path fill="#36485e" d="M29 32h6v23h-6z"/><path fill="#99a9b7" d="M8 53h46v7H8z"/><path fill="#526478" d="M7 56h48v3H7z"/><path fill="${accent}" d="M42 56h7v2h-7z"/>`;
 return `<svg viewBox="0 0 70 68" width="56" height="54" aria-hidden="true"><ellipse cx="33" cy="60" rx="26" ry="3" fill="#1b3952" opacity=".10"/>${gantry}<path fill="#7b899a" d="M${closed?'17 21h30':'10 21h45'}v5H${closed?17:10}Z"/><path fill="#344457" d="M15 24h32v2H15Z"/><path fill="#d3dbe3" d="M25 19h15v13H25Z"/><circle fill="#415164" r="4.7" cx="32.5" cy="25.5"/><circle fill="${accent}" r="2.4" cx="32.5" cy="25.5"/><path fill="#4b657e" d="M30 32h5l-2.5 4Z"/><path fill="#334354" d="m13 48 4-6h29l4 6v2H13Z"/><path fill="#9aabba" d="m13 47 4-6h29l4 6Z"/><path fill="${accent}" d="M27 39h11v6H27zM30 36h5v5h-5z"/></svg>`;
}
