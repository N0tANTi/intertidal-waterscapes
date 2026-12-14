export function controls(draw, resize, pose, height, hit) {
  const el = (s) => document.querySelector(s),
    canvas = el('canvas'),
    bar = el('nav'),
    seek = el('input'),
    audio = el('audio')
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const last = __SECONDS__ * 30 - 1
  seek.max = last
  let t = 0,
    playing = true,
    sound = false,
    free = null,
    previous = 0,
    timer,
    dirty = true,
    drag = null
  if (audio.dataset.src) audio.src = audio.dataset.src
  else el('#audioBtn').hidden = true
  function sync() {
    dirty = true
    el('#play').textContent = playing ? '暂停' : '播放'
    el('#mode').textContent = free ? '回到镜头' : '自由观察'
    el('#audioBtn').textContent = sound ? '静音' : '开声音'
    if (sound && playing) {
      audio.currentTime = t
      audio.play().catch(() => {
        sound = false
        sync()
      })
    } else audio.pause()
  }
  function show() {
    bar.classList.add('show')
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (playing) bar.classList.remove('show')
    }, 1650)
  }
  function startFree() {
    if (!free) {
      free = pose(t)
      sync()
    }
  }
  function bound() {
    const d = free[2]
    free[4] = clamp(free[4], Math.asin(0.99 / d), 1.55)
    for (let i = 0; i < 6; i++) {
      const r = d * Math.cos(free[4])
      const y = height(free[0] + Math.sin(free[3]) * r, free[1] + Math.cos(free[3]) * r)
      if (d * Math.sin(free[4]) > y + 0.18) break
      free[4] = Math.min(1.55, free[4] + 0.11)
    }
    dirty = true
  }
  function button(id, action) {
    el(id).onclick = (e) => {
      e.target.blur()
      action()
      sync()
      show()
    }
  }
  button('#restart', () => {
    hit()
    t = 0
    playing = true
    free = null
  })
  button('#play', () => (playing = !playing))
  button('#mode', () => (free = free ? null : pose(t)))
  button('#audioBtn', () => (sound = !sound))
  seek.oninput = () => {
    hit()
    t = seek.value / 30
    playing = false
    free = null
    sync()
    show()
  }
  seek.onchange = () => seek.blur()
  window.onkeydown = (e) => {
    if (e.target.matches('input,button')) return
    const id = { Space: '#play', KeyR: '#restart', KeyM: '#audioBtn', Escape: '#mode' }[e.code]
    if (id && (e.code !== 'Escape' || free)) {
      e.preventDefault()
      el(id).click()
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      seek.value = clamp(Math.round(t * 30) + (e.key === 'ArrowLeft' ? -1 : 1), 0, last)
      seek.oninput()
    }
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, e.button, false]
    canvas.setPointerCapture(e.pointerId)
    show()
  }
  canvas.onpointercancel = () => (drag = null)
  canvas.onpointerup = (e) => {
    if (drag && !drag[3] && drag[2] === 0) {
      const box = canvas.getBoundingClientRect()
      hit((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height, t)
      if (!playing) {
        startFree()
        playing = true
        sync()
      }
    }
    drag = null
  }
  canvas.onpointermove = (e) => {
    show()
    if (!drag || (!drag[3] && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 3)) return
    drag[3] = true
    startFree()
    let x = (e.clientX - drag[0]) / canvas.clientHeight,
      y = (e.clientY - drag[1]) / canvas.clientHeight
    if (drag[2] === 2 || e.shiftKey) {
      let a = free[3],
        s = free[2] * 0.63
      free[0] = clamp(free[0] - s * (x * Math.cos(a) + y * Math.sin(a)), -3, 3)
      free[1] = clamp(free[1] + s * (x * Math.sin(a) - y * Math.cos(a)), -1.8, 2)
    } else {
      free[3] -= x * 2.74
      free[4] += y * 1.82
    }
    drag[0] = e.clientX
    drag[1] = e.clientY
    bound()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    startFree()
    free[2] = clamp(free[2] * Math.exp(clamp(e.deltaY * 0.001, -0.18, 0.18)), 1.75, 11)
    bound()
    show()
  }
  window.onresize = () => {
    const w = Math.min(1920, Math.round(canvas.clientWidth * devicePixelRatio))
    resize(w, Math.round(w / 1.6))
    dirty = true
  }
  window.onresize()
  function tick(now) {
    if (previous && playing) {
      if (sound && !audio.paused) t = audio.currentTime
      else t += Math.min(0.1, (now - previous) * 0.001)
      if (t >= __SECONDS__ || (sound && audio.ended)) {
        hit()
        t = 0
        sync()
      }
    }
    previous = now
    if (dirty || playing) {
      draw(t, free)
      dirty = false
      seek.value = Math.min(last, Math.round(t * 30))
      el('time').textContent = t.toFixed(2) + ' / ' + __SECONDS__
    }
    requestAnimationFrame(tick)
  }
  draw(0)
  requestAnimationFrame(tick)
}
