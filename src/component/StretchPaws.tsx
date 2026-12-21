import s from './StretchPaws.module.css'

// Mirror the arm in the cat's body space. Shoulder, elbow and paw rotate
// independently so the pads turn towards the viewer at full extension.
export default function StretchPaws({ casual }: { casual?: boolean }) {
  return <g data-stretch-paws="">
    {[false, true].map(right => <g key={String(right)} transform={right ? 'translate(82 0) scale(-1 1)' : undefined}>
      <g transform="translate(26 47)" className={right ? s.right : s.left}>
        <g className={s.shoulder}>
          <path d="M1 2Q-2-6 0-17" stroke={casual ? '#58bba9' : '#ec9421'} strokeWidth="10" />
          {casual && <path d="M-5-10H4M-5-14H4" stroke="#c8f0d8" strokeWidth="2" />}
          <g transform="translate(0 -17)">
            <g className={s.elbow}>
              <path d="M0 0Q-1-8 0-18" stroke="#f5a623" strokeWidth="8.6" />
              <path d="M-4-5l3 1m-3-5 3 1" stroke="#d47a22" strokeWidth="1.7" />
              <g transform="translate(0 -18)">
                <g className={s.paw}>
                  <path d="M-6 0Q-8-5-5-6Q-4-7-3-6Q0-10 3-6Q7-7 6 0Q6 6 0 6T-6 0" fill="#ffda9b" stroke="#d17f2e" strokeWidth=".8" />
                  <g fill="#ef8a79" className={s.pads}>
                    <path d="M-3 2Q0-4 3 2Q4 5 0 4T-3 2" />
                    <circle cx="-3.5" cy="-2.4" r="1.3" /><circle cy="-4" r="1.4" /><circle cx="3.5" cy="-2.4" r="1.3" />
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
      <path className={s.lines} d="M-1-3l-4-2m9-3-2-5m9 5 3-4" stroke="#ffe598" strokeWidth="1.7" />
      <path className={s.arc} d="M3 41q-3 7 1 11m-5-13q-4 9 1 16" stroke="#ffda8f" strokeWidth="1.7" />
    </g>)}
  </g>
}
