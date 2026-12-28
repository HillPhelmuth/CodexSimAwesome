const games = [
  [
    'fighter',
    'Last Train Rumble',
    'Fighting',
    'last-train.png',
    'Battle your way across the city in a pixel-art brawler for one or two players.',
  ],
  [
    'boxing',
    'Ringside',
    'Sports',
    'media/cover.png',
    'Step into the ring for three heavyweight rounds against an opponent who learns your moves.',
  ],
  [
    'rts',
    'Rimefront',
    'Strategy',
    'citadel.png',
    'Fortify your keep, command your army and survive the final storm on a frozen frontier.',
  ],
  [
    'shooter',
    'Iron Vespers',
    'Shooter',
    'vespers.png',
    'Fight through five cathedral foundries and silence the Grand Cantor.',
  ],
  [
    'tycoon',
    'Neon Midway',
    'Simulation',
    'midway.png',
    'Design a theme park, build rides and keep the crowds coming back.',
  ],
  [
    'racing',
    'Awesome Racing',
    'Racing',
    'pass.png',
    'Choose your car and take on a rival across three routes, from desert straights to icy mountain turns.',
  ],
  [
    'towers',
    'Awesome Towers',
    'Tower Defense',
    'keep.png',
    'Build defenses, swap heroes, and protect the crystal through six waves in each of five fortresses.',
  ],
  [
    'sniper',
    'Cold Ridge',
    'Sniper',
    'sniper/art/cover.png',
    'Watch an alpine station from your overlook, pick the courier out of the crowd and make the shot count.',
  ],
  [
    'snowboard',
    'Fall Line',
    'Snowboarding',
    'snowboard/cover.png',
    'Ride down Kestrel Range, hit jumps and rails in the terrain park, and edit your best runs into films.',
  ],
].map(([id, title, genre, image, description]) => ({ id, title, genre, image, description }))

const paths = {
  heart:
    'M20.6 5.7a5.5 5.5 0 0 0-7.8 0L12 6.5l-.8-.8a5.5 5.5 0 0 0-7.8 7.8L12 22l8.6-8.5a5.5 5.5 0 0 0 0-7.8Z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  play: 'M5 3 21 12 5 21Z',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7Z',
  arrow: 'M9 5l7 7-7 7',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  filter: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  shuffle: 'M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 4-3m6-6q1-3 4-3h2m-3-3 3 3-3 3',
}
const $ = (selector) => document.querySelector(selector)
const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)))
const favorites = new Set()
try {
  for (const id of JSON.parse(localStorage.astraFavorites || '[]')) favorites.add(id)
} catch {}
let current = 0
const filter = $('select')
for (const game of games) filter.add(new Option(game.genre, game.genre))

function favoriteButton(button, game) {
  const saved = favorites.has(game.id)
  button.setAttribute('aria-pressed', saved)
  button.title = saved
    ? 'Remove ' + game.title + ' from favorites'
    : 'Add ' + game.title + ' to favorites'
  button.setAttribute('aria-label', button.title)
  button.onclick = () => {
    if (saved) favorites.delete(game.id)
    else favorites.add(game.id)
    try {
      localStorage.astraFavorites = JSON.stringify([...favorites])
    } catch {}
    library()
    favoriteButton($('#like'), games[current])
  }
}
function feature(index) {
  current = (index + games.length) % games.length
  const game = games[current]
  $('#art').src = game.image
  $('#art').className = game.id
  $('h1').innerHTML = game.title.replace(' Rumble', ' <span>Rumble</span>')
  $('#desc').textContent = game.description
  $('#play').href = '#play/' + game.id
  favoriteButton($('#like'), game)
  Array.from($('#dots').children).forEach((dot, i) => dot.setAttribute('aria-pressed', i === current))
}
games.forEach((game, i) => {
  const dot = document.createElement('button')
  dot.setAttribute('aria-label', 'Feature ' + game.title)
  dot.onclick = () => feature(i)
  $('#dots').append(dot)
})
$('#prev').onclick = () => feature(current - 1)
$('#next').onclick = () => feature(current + 1)
$('#random').onclick = () =>
  (location.hash = 'play/' + games[Math.floor(Math.random() * games.length)].id)

let savedOnly = false
function library() {
  $('#all').setAttribute('aria-pressed', !savedOnly)
  $('#saved').setAttribute('aria-pressed', savedOnly)
  $('#hero').hidden = savedOnly
  $('h2').textContent = savedOnly ? 'Favorites' : 'All games'
  const visible = games.filter(
    (g) => (!savedOnly || favorites.has(g.id)) && (!filter.value || filter.value === g.genre),
  )
  $('#count').textContent = visible.length
  $('#empty').hidden = visible.length > 0
  $('#empty').textContent = filter.value
    ? 'No favorites in this genre. Try All genres.'
    : 'Select the heart on a game to save it here.'
  $('#grid').replaceChildren()
  for (const game of visible) {
    const item = document.createElement('article')
    item.innerHTML = `<a href="#play/${game.id}"><div><img class="${game.id}" src="${game.image}" alt="">${icon('play')}</div><h3>${game.title}</h3><span>${game.genre}</span></a><button>${icon('heart')}</button>`
    favoriteButton(item.querySelector('button'), game)
    $('#grid').append(item)
  }
}
function navigate() {
  const game = games.find((g) => location.hash === '#play/' + g.id)
  $('#player').hidden = !game
  $('main').hidden = $('header').hidden = !!game
  $('#screen').replaceChildren()
  document.title = game ? game.title + ' | 63Astra Games' : '63Astra Games'
  if (!game) {
    savedOnly = location.hash === '#favorites'
    filter.value = ''
    library()
    return
  }
  $('#exit').href = savedOnly ? '#favorites' : '#library'
  $('#player b').textContent = game.title
  $('#player small').textContent = ['fighter', 'rts', 'snowboard'].includes(game.id)
    ? 'Local modes only'
    : ''
  const frame = document.createElement('iframe')
  frame.src = '/' + game.id + '/'
  frame.title = game.title
  frame.allowFullscreen = true
  frame.onload = () => frame.focus()
  $('#screen').append(frame)
}
$('#full').onclick = () => $('iframe').requestFullscreen()
$('#full').hidden = !document.fullscreenEnabled
$('#all').onclick = () => {
  filter.value = ''
  location.hash = 'library'
  library()
}
$('#saved').onclick = () => (location.hash = 'favorites')
filter.onchange = library
window.onhashchange = navigate
feature(0)
navigate()
