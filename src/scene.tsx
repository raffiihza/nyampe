import { useState } from "react";

import { Icon } from "./icons";

/** The picture on the front page: money leaves a wallet, loses a little on the water and reaches the shore. */
export function Crossing() {
  const [paused, setPaused] = useState(false);
  return (
    <div className="crossing" data-paused={paused || undefined}>
      <div className="sea" aria-hidden="true">
        <svg className="far" viewBox="0 0 1200 160" preserveAspectRatio="xMidYMax slice">
          <circle cx="600" cy="92" r="46" fill="#fffaf3" />
          <path d="M0 160v-46c90-40 170-52 262-30s150 44 240 38 128-54 232-62 150 34 238 30 150-40 228-46v116z" fill="#cfe1d6" />
          <path d="M0 160v-20c130-28 240-30 356-10s210 22 330 4 220-34 514-12v38z" fill="#b5d2c5" />
        </svg>
        <div className="water" />
        <svg className="swell back" viewBox="0 0 1200 40" preserveAspectRatio="none"><path d="M0 14c50-12 100-12 150 0s100 12 150 0 100-12 150 0 100 12 150 0 100-12 150 0 100 12 150 0 100-12 150 0 100 12 150 0v26H0z" fill="#a8cfca" /></svg>
        <svg className="start" viewBox="0 0 220 170">
          <path d="M0 170V104c34-18 78-20 112 2 22 16 34 38 44 64z" fill="#8fbcab" />
          <path d="M0 170v-34c40-10 82 2 108 34z" fill="#7bac9b" />
          <path d="M78 112h122v10H78z" fill="#d9b99d" /><path d="M78 122h122v4H78z" fill="#bf9a7d" />
          <path d="M120 126h8v40h-8zM178 126h8v40h-8z" fill="#bf9a7d" />
          <rect x="66" y="56" width="84" height="56" rx="12" fill="#2b6b6e" /><path d="M138 56a12 12 0 0 1 12 12v32a12 12 0 0 1-12 12h-22c12-14 18-32 16-56z" fill="#235a5d" />
          <path d="M66 74h84" stroke="#4d8b8c" strokeWidth="3" /><rect x="122" y="78" width="34" height="20" rx="10" fill="#fdeadd" /><circle cx="133" cy="88" r="4.5" fill="#e08f63" />
          <g className="leaving"><circle cx="96" cy="46" r="13" fill="#f3b48c" /><circle cx="96" cy="46" r="8" fill="none" stroke="#fdeadd" strokeWidth="2.5" /></g>
        </svg>
        <svg className="shore" viewBox="0 0 320 220">
          <path d="M320 220V96c-54-12-104-4-146 26-38 26-66 58-108 98z" fill="#8fbcab" />
          <path d="M320 220v-66c-62 0-116 26-158 66z" fill="#7bac9b" />
          <path d="M44 172h132v10H44z" fill="#d9b99d" /><path d="M44 182h132v4H44z" fill="#bf9a7d" /><path d="M62 186h8v34h-8zM122 186h8v34h-8z" fill="#bf9a7d" />
          <path d="M196 88h84v46h-84z" fill="#fff6ee" /><path d="M250 88h30v46h-30z" fill="#f6e3d4" />
          <path d="M176 92c22-8 32-20 38-38h48c6 18 16 30 38 38z" fill="#e3a07c" /><path d="M252 54h10c6 18 16 30 38 38h-32c-10-10-15-22-16-38z" fill="#cd8762" />
          <path d="M218 54l6-14h28l6 14z" fill="#cd8762" /><rect x="228" y="104" width="20" height="30" rx="3" fill="#2b6b6e" /><rect x="206" y="102" width="12" height="14" rx="2" fill="#a8cfca" /><rect x="260" y="102" width="12" height="14" rx="2" fill="#a8cfca" />
          <path d="M168 132c4-30 2-52-8-76" stroke="#b28a6c" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M160 56c-16-14-34-12-44 2 16-4 28-4 44-2zM160 56c-6-20-22-28-38-22 16 4 28 10 38 22zM160 56c4-20 20-28 36-20-16 2-26 8-36 20zM160 56c16-10 32-6 40 8-14-6-26-8-40-8zM160 56c-14 0-24 10-26 24 8-12 16-18 26-24z" fill="#5f9a86" />
          <g className="landed"><circle cx="110" cy="142" r="19" fill="#fff" /><path d="m101 142 6.5 6.5 13-13" fill="none" stroke="#2f7a5b" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /></g>
        </svg>
        <div className="lane"><div className="boat"><Boat /></div><i className="drop one" /><i className="drop two" /></div>
        <svg className="swell front" viewBox="0 0 1200 40" preserveAspectRatio="none"><path d="M0 16c50 12 100 12 150 0s100-12 150 0 100 12 150 0 100-12 150 0 100 12 150 0 100-12 150 0 100 12 150 0 100-12 150 0v24H0z" fill="#8bbdb9" /></svg>
      </div>
      <dl className="journey">
        <div><dt>Somebody sends</dt><dd>100 USDC</dd></div>
        <div><dt>Lost on the way</dt><dd>2.5%</dd></div>
        <div><dt>It arrives</dt><dd>the same day</dd></div>
      </dl>
      <button type="button" className="round pause" aria-label={paused ? "Play the picture" : "Pause the picture"} onClick={() => setPaused(!paused)}><Icon name={paused ? "play" : "pause"} size={20} /></button>
    </div>
  );
}

function Boat() {
  return (
    <svg viewBox="0 0 140 130">
      <path d="M68 8c30 20 44 48 42 80H68z" fill="#fff4ea" /><path d="M88 26c16 18 24 38 22 62H92c4-22 2-42-4-62z" fill="#f8d9c3" />
      <path d="M62 24 28 88h34z" fill="#f3b48c" />
      <path d="M65 6v86" stroke="#8f6a50" strokeWidth="4" strokeLinecap="round" />
      <path d="M8 88c40 8 86 8 126-4-6 22-26 34-62 34S16 108 8 88z" fill="#2b6b6e" /><path d="M134 84c-6 22-26 34-62 34h-6c30-4 48-14 56-31z" fill="#235a5d" />
      <circle cx="40" cy="84" r="11" fill="#e9a06f" /><circle cx="40" cy="84" r="6.5" fill="none" stroke="#fdeadd" strokeWidth="2" /><circle cx="56" cy="80" r="11" fill="#f3b48c" /><circle cx="56" cy="80" r="6.5" fill="none" stroke="#fdeadd" strokeWidth="2" />
      <path d="M8 88c40 8 86 8 126-4l-3 8c-40 10-80 10-119 4z" fill="#4d8b8c" />
    </svg>
  );
}
