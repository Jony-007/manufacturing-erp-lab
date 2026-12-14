'use strict';
// The factory, skylights and loading bays share the same two projected axes.
function plant(){
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  return `<svg class="plant" viewBox="0 0 325 190" fill="none" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <linearGradient id="side" x2=".85" y2=".5"><stop stop-color="#95b5f2"/><stop offset="1" stop-color="#c3dafc"/></linearGradient>
      <linearGradient id="front" x2=".1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#dbe9ff"/></linearGradient>
      <linearGradient id="glass" x2="1" y2="1"><stop stop-color="#4077ce"/><stop offset="1" stop-color="#7db4fa"/></linearGradient>
    </defs>
    <g stroke="#618ad0" stroke-width=".85">
      <path d="m1 127 182 65M83 72l237 85M70 189l255-92M132 190l198-70" stroke="#adc8ef"/>
      <path d="M17 120l152-55 153 55-152 55z" stroke="none" fill="#acc8f3" opacity=".65"/>
      <path d="M42 113l123 44 118-42-123-44Z" fill="#94b3e6"/>
      ${repeat(3,i=>`<g transform="translate(${i*41} ${i*14.5})">
        <path d="M42 68 160 26 201 21 83 63Z" fill="url(#front)"/>
        <path d="M83 63 201 21v19L83 82Z" fill="#6894da"/>
        <path d="M86 66 198 26v11L86 77z" fill="url(#glass)" stroke="none"/>
        ${repeat(10,j=>`<path d="M${92+j*11} ${60-j*3.92}v18" stroke="#bdd8ff"/>`)}
        ${repeat(5,j=>`<path d="M${46+j*7} ${68-j*.84}l116-41" stroke="#c2d8fa" stroke-width=".6"/>`)}
      </g>`)}
      <path d="M42 68L83 63v19.5l41-5V97l41-5v65L42 113Z" fill="url(#front)"/>
      <path d="M165 92l118-42v65l-118 42Z" fill="url(#side)"/>
      <path d="M165 95l118-42v13l-118 42Z" fill="url(#glass)"/>
      ${repeat(11,i=>`<path d="M${170+i*10.5} ${93-i*3.74}v13" stroke="#d1e7ff"/>`)}
      ${repeat(3,i=>`<g transform="translate(${i*41} ${i*14.5})">
        <path d="M48 78l29 10v10L48 88Z" fill="url(#glass)"/>
        <path d="M55 80v11m7-9v11m7-8v11" stroke="#dbeaff"/>
        <path d="M42 105l41 14.5v8L42 113Z" fill="#c6ddff"/>
      </g>`)}
      <g transform="matrix(1 -.356 0 1 165 157)">
        ${repeat(3,i=>`<g transform="translate(${i*36+10} 0)">
          <path d="M0 0v-30h26V0Z" fill="#5680ca"/>
          <path d="M3 0v-27h21V0Z" fill="#e1eeff"/>
          <path d="M3-5h20M3-10h20M3-15h20M3-20h20" stroke="#99bcf0"/>
          <path d="M-2-31h31v-3h-31Z" fill="#446bb0"/>
        </g>`)}
      </g>
      <g transform="translate(20 10)">
        <path d="M1 114V86l37-13 54 19v29l-37 13Z" fill="#f9fcff"/>
        <path d="M1 86l54 19 37-13-54-19z" fill="#eff7ff"/>
        <path d="M55 134v-29l37-13v29Z" fill="#aacafa"/>
        <path d="M6 93l30 11v9L6 102zM42 106l9 3v23l-9-3zM60 109l26-9v10l-26 9Z" fill="url(#glass)"/>
        <path d="M16 96v10m10-7v11m43-4v10m9-13v10" stroke="#e8f3ff"/>
        <path d="M20 85l11-4 15 5v6l-11 4-15-5Z" fill="#aecbfa"/>
        <path d="M20 85l11-4 15 5-11 4z" fill="white"/>
      </g>
      <path d="M170 162l31 11m5-24 32 11m4-24 32 11m4-24 31 11" stroke="#fff" stroke-width="1.9"/>
    </g>
  </svg>`;
}
