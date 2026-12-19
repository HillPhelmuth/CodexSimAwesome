const colors = ['#ff5273', '#ffca50', '#49e8e5', '#b091ff', '#ff853d', '#58db96']
export function Art({ type }) {
  let body
  switch (type) {
    case 'Rides':
    case 'logo':
      body = (
        <>
          <g stroke="#ff567f" strokeWidth="3">
            <circle cx="24" cy="21" r="16" />
            <circle cx="24" cy="21" r="9" strokeWidth="1.4" />
            {colors.map((c, i) => (
              <g key={i} transform={'rotate(' + i * 60 + ' 24 21)'}>
                <path d="M24 21V5" strokeWidth="1.7" />
                <circle cx="24" cy="5" r="3.7" fill={c} strokeWidth="1" stroke="#211e49" />
              </g>
            ))}
          </g>
          <path d="M13 43L24 21L35 43M9 43H39" stroke="#67ebff" strokeWidth="3.3" />
          <circle cx="24" cy="21" r="5" fill="#ffdd68" stroke="#fff0c5" />
        </>
      )
      break
    case 'Shops':
      body = (
        <>
          <path d="M7 18H41V43H7Z" fill="#ffb340" />
          <path d="M11 21H37V34H11Z" fill="#49304f" />
          <path d="M8 35H40" stroke="#fff2cc" strokeWidth="3" />
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d={'M' + (9 + i * 6) + ' 6h6L' + (13 + i * 7.6) + ' 18q-4 9 -8 0z'}
              fill={i % 2 ? '#fffbe1' : '#ff546c'}
            />
          ))}
          <path d="M16 30h5M25 30h5" stroke="#63e0ed" strokeWidth="5" />
        </>
      )
      break
    case 'Paths':
      body = (
        <>
          <path d="M3 33L29 6L46 13L21 44Z" fill="#e49d69" />
          <path d="M3 30L29 4L46 11L21 40Z" fill="#ffe5ab" />
          <path d="M12 21L30 30M21 12L38 19M14 35L22 26M31 16L38 8" stroke="#c99160" strokeWidth="2" />
          <path d="M6 20v-9M39 39V27" stroke="#5c99b5" strokeWidth="3" />
          <circle fill="#ffe260" cx="6" cy="10" r="4" />
          <circle fill="#ffe260" cx="39" cy="26" r="4" />
        </>
      )
      break
    case 'Scenery':
      body = (
        <>
          <ellipse cx="24" cy="39" rx="20" ry="6" fill="#40945a" />
          <path d="M20 38V18" stroke="#e9a363" strokeWidth="6" />
          <path d="M18 4Q9 4 9 13Q-2 24 12 29Q20 34 30 27Q41 21 31 12Q29 3 18 4" fill="#42ce7b" />
          <circle cx="16" cy="13" r="7" fill="#a1ec69" />
          <path d="M35 39V25" stroke="#b3e15e" strokeWidth="3" />
          <circle cx="35" cy="26" r="7" fill="#ff6489" />
          <circle cx="35" cy="26" r="3" fill="#ffe475" />
        </>
      )
      break
    case 'Staff':
      body = (
        <>
          <path d="M6 42Q6 28 24 28Q42 28 42 42" fill="#5096ff" />
          <path d="M18 30l6 9 6-9" fill="#e6fcff" />
          <circle cx="24" cy="19" r="12" fill="#ffbd86" />
          <path d="M10 16Q8 3 23 3Q36 3 37 16" fill="#4fd1ef" />
          <path d="M12 15h28" stroke="#4285e9" strokeWidth="5" />
          <path d="M21 20v1M30 20v1" stroke="#432945" strokeWidth="2.5" />
          <path d="M23 25q3 3 5 0" stroke="#9d5138" strokeWidth="1.5" />
        </>
      )
      break
    case 'Finances':
      body = (
        <>
          <rect x="5" y="9" width="36" height="25" rx="4" fill="#53d99b" transform="rotate(-12 23 22)" />
          <circle cx="23" cy="21" r="9" fill="#228765" />
          <path d="M23 14v14M26 17h-5q-5 3 2 5q7 3-2 4h-2" stroke="#bcffce" strokeWidth="2" />
          {[0, 1, 2].map((i) => (
            <ellipse
              key={i}
              cx="35"
              cy={39 - i * 4}
              rx="10"
              ry="4"
              fill="#ffdc58"
              stroke="#e99a34"
              strokeWidth="2"
            />
          ))}
        </>
      )
      break
    case 'Research':
      body = (
        <>
          <path d="M17 5h14v3h-3v11l13 19q2 6-6 6H12q-8 0-5-6l13-19V8h-3Z" fill="#b2edff" />
          <path d="M17 28q5-5 14 1l7 10H10Z" fill="#ac65fc" />
          <circle cx="25" cy="31" r="2" fill="#ffcdfc" />
          <circle cx="22" cy="23" r="2" fill="#993cfa" />
          <path d="M38 4l1 5 5 2-5 1-1 5-2-5-5-1 5-2z" fill="#ffda48" />
        </>
      )
      break
    case 'Expand':
      body = (
        <>
          <path d="M3 16L17 9L31 15L45 8V36L31 43L17 37L3 44Z" fill="#5fd9c3" />
          <path d="M17 9L31 15V43L17 37Z" fill="#30aed0" />
          <path d="M7 32L40 19" stroke="#fdf2b5" strokeWidth="4" />
          <path d="M33 3q-16 1 0 24Q49 3 33 3" fill="#ff446e" />
          <circle cx="33" cy="10" r="3" fill="#fff" />
        </>
      )
      break
  }
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="art"
      aria-hidden="true"
    >
      {body}
    </svg>
  )
}
