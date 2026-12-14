'use strict';

const paths = {
 order:'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3 M10 2h4a1.5 1.5 0 0 1 1.5 1.5V6h-7V3.5A1.5 1.5 0 0 1 10 2Z M8 11h8M8 15h5',
 box:'m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5M12 12v10M7.5 4.5l9 5v3.2',
 ledger:'M3 5h18v15H3z M3 10h18M8 10v10M3 15h18',
 sql:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',
 db:'M4 6v12c0 5 16 5 16 0V6M4 6c0-5 16-5 16 0S4 11 4 6Zm0 6c0 5 16 5 16 0',
 ticket:'M2 5h20v5a2.5 2.5 0 0 0 0 5v4H2v-4a2.5 2.5 0 0 0 0-5z M15 5v2m0 4v2m0 4v2',
 reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
 guide:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 pane:'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM9 4v16',
 check:'m5 12 4 4L19 6',
 ok:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM8 12l3 3 5-6',
 next:'m9 6 6 6-6 6', down:'m6 9 6 6 6-6', back:'M20 12H4m7-7-7 7 7 7',
 arrow:'M4 12h16m-7-7 7 7-7 7',
 transfer:'m16 3 5 5H3m5 13-5-5h18',
 receive:'M12 3v12m-5-5 5 5 5-5M3 14v5a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-5',
 export:'M12 16V3m5 5-5-5-5 5M4 15v5h16v-5',
 alert:'m10.4 4-8.3 14.5a1.7 1.7 0 0 0 1.5 2.4h16.8a1.7 1.7 0 0 0 1.5-2.4L13.6 4a1.83 1.83 0 0 0-3.2 0ZM12 9v4m0 4v.1',
 info:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 16v-5m0-3v.05',
 close:'M6 6l12 12M6 18 18 6', play:'M6 4v16l14-8z',
 filter:'M3 6h18M6 12h12M9 18h6',
 plus:'M12 5v14M5 12h14',
 file:'M5 2h9l5 5v15H5zM13 2v6h6M9 13h6m-6 4h5',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
 factory:'M3 21V3h4l1 10 7-5v5l6-4v12H3zm5-4v.5m4-.5v.5m4-.5v.5',
 menu:'M3 6h18M3 12h18M3 18h18',
 cloud:'M6 18H5a4 4 0 0 1-1-7.8 7 7 0 0 1 13.7-1.6 4.7 4.7 0 1 1 1 9.4H18M8.5 15l2.5 2.5 5-5'
};
function icon(name, size=18) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
function brand() {
  return `<svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
    <path d="M1 29 14.3 5.5a3 3 0 0 1 2.6-1.6H23L8.7 29Z" fill="#245be3"/>
    <path d="m12.5 29 11-19.4 3.9 6.8L20.1 29Z" fill="#4885ff"/>
    <path d="m23.7 29 5.5-9.6 5.6 9.6Z" fill="#163fbb"/></svg>`;
}

// Project the square frame and each stepped louvre into the same isometric view.
function diffuser() {
  const grad = (id, a, b, c, x=1, y=1) =>
    `<linearGradient id="${id}" x2="${x}" y2="${y}"><stop stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  const pts = (r, z) => [[128-0.095*r,72-.495*r-z],[128+r,72-.045*r-z],
                           [128+.095*r,72+.495*r-z],[128-r,72+.045*r-z]];
  const poly = (p,fill,stroke='none',width=.5) =>
    `<polygon points="${p.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;
  function band(r,z,inner,h,colors) {
    const a=pts(r,z), b=pts(inner,h);
    return colors.map((color,i)=>poly([a[i],a[(i+1)%4],b[(i+1)%4],b[i]],color,color,.27)).join('');
  }
  const bevels = ['url(#light)','url(#east)','url(#south)','url(#white)'];
  const inset = ['url(#deep)','url(#shadow)','url(#well)','url(#deep)'];
  return `<svg class="diffuser" viewBox="0 0 256 146" role="img" aria-label="Square four-way ceiling diffuser with stepped metal vanes">
    <defs>
    ${grad('light','#e2e8ef','#fff','#e7edf3')}
    ${grad('east','#a9b6c7','#e4ebf2','#f8fafb',.8,.45)}
    ${grad('south','#f1f5f9','#c4cfda','#d7e0e9',.2,1)}
    ${grad('white','#fff','#f6f9ff','#ced9e5')}
    ${grad('deep','#566878','#8a9bac','#364858',0,1)}
    ${grad('well','#2c3848','#637483','#273844')}
    ${grad('shadow','#4d5b68','#2f3a49','#677b91',1,0)}
    <filter id="soft" x="-40%" y="-50%" width="190%" height="210%"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>
    <g filter="url(#soft)" opacity=".34">${poly(pts(103,-10),'#4b617c')}</g>
    ${poly(pts(110,-4),'#8e9fb1','#8091a2',1.2)}
    ${band(110,-4,110,1,['#aebcca','#8da1b4','#b1c0d1','#899bac'])}
    ${poly(pts(110,1),'url(#light)','#aebdcc',.9)}
    ${band(109,1,104,2,bevels)}
    ${poly(pts(104,2),'url(#white)','#fff',.8)}
    ${band(95,2,88,5,bevels)}
    ${poly(pts(88,5),'#344253','#f9fcff',1)}
    ${[88,68,48,28].map((r,i)=>{
      const z = 5+i*2;
      return band(r,z,r-10,z+1,inset)+band(r-10,z+1,r-10,z+2,['#cfd9e2','#fff','#fff','#d4dde5'])+
       (r>28?band(r-10,z+2,r-20,z+2,bevels)+poly(pts(r-20,z+2),'#4e6075','#f9fcff',.65):
       poly(pts(r-10,z+2),'url(#white)','#fff',.85));
    }).join('')}
    ${pts(100,2).map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="1.5" ry=".95" fill="#8392a4" stroke="#fff" stroke-width=".5"/>`).join('')}
    </svg>`;
}

function part(iconName) {
  const drawings = {
    steel:[9,3,-3].map(y=>`<g transform="translate(0 ${y})">
      <path d="M4 20 25 10l19 8v3L23 32 4 23Z" fill="#708398" stroke="#637488" stroke-width=".7"/>
      <path d="m4 20 21-10 19 8-21 11Z" fill="url(#metal)"/><path d="M4 20v3l19 9v-3z" fill="#a7b4c2"/>
      <path d="m4 20 19 9 21-11" stroke="#f3f6fb" fill="none"/></g>`).join(''),
    brackets:`<path d="M8 10 24 4l4 2v19l13 6v4l-16 8-17-9Z" fill="#6a7a8a"/>
      <path d="m8 10 4 2v20l13 7v4L8 34Z" fill="#9ba9b9"/>
      <path d="m12 12 16-6v19l-16 7Z" fill="url(#metal)"/><path d="m12 32 16-7 13 6-16 8Z" fill="url(#metal)"/>
      <path d="m8 10 4 2 16-6-4-2Z" fill="#c4cfda"/>
      <g fill="#465567"><ellipse cx="20" cy="15.3" rx="2.6" ry="3.2"/><ellipse cx="20" cy="23.5" rx="2.6" ry="3.2"/><ellipse cx="26" cy="32" rx="3.5" ry="1.9"/></g>`,
    screws:`<g transform="rotate(44 24 24)">
      <path d="m19 10 10 0-1 24-4 14-4-14Z" fill="url(#metal)" stroke="#526276"/>
      ${Array.from({length:10},(_,i)=>`<path d="m${i>7?20:18} ${14+3*i} ${i>7?'8':'12'} -2 -2 2 -8 1Z" fill="#617185" stroke="#45576c" stroke-width=".65"/>`).join('')}
      <path d="M14 6q10-7 20 0v4q-10 7-20 0Z" fill="url(#metal)" stroke="#60748a"/>
      <ellipse cx="24" cy="6" rx="10" ry="4.5" fill="#c3cedb" stroke="#8b9daf"/>
      <path d="M19 6h10m-5-2.6v5.2" stroke="#415264" stroke-width="2"/></g>`,
    paint:`<path d="M10 11v26a14 6 0 0 0 28 0V11" fill="url(#metal)" stroke="#8598af"/>
      <path d="M10 17v17a14 5 0 0 0 28 0V17a14 5 0 0 1-28 0" fill="url(#label)"/>
      <ellipse cx="24" cy="11" rx="14" ry="6" fill="url(#metal)" stroke="#7c8c9f"/>
      <ellipse cx="24" cy="11" rx="11" ry="4" fill="#cad5e1" stroke="#879bb0"/>
      <path d="M24 23q-8 10 0 11 8-1 0-11Z" fill="#fff"/>
      <path d="M10 17q-11 16 9 20" fill="none" stroke="#8194a7" stroke-width="1.5"/>`
  };
  return `<span class="part"><svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">${drawings[iconName]}</svg></span>`;
}
