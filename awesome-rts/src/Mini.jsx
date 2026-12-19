import { types } from './game/catalog'
export function Mini({ f, type }) {
  const index = typeof type === 'number' ? 10 + type : types.indexOf(type)
  return (
    <span
      aria-hidden="true"
      className="miniature"
      style={{
        backgroundImage: 'url(/miniatures-' + f + '.webp)',
        backgroundPosition: (index % 5) * 25 + '% ' + (Math.floor(index / 5) * 100) / 3 + '%',
      }}
    />
  )
}
