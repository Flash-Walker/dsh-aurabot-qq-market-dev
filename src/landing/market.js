;(function () {
  var stamp = document.querySelector('time[data-iso]')
  if (stamp) {
    var when = new Date(stamp.getAttribute('data-iso'))
    if (!isNaN(when.getTime())) {
      var fmt = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
        timeZoneName: 'shortOffset',
      })
      var bits = {}
      fmt.formatToParts(when).forEach(function (part) {
        bits[part.type] = part.value
      })
      stamp.textContent =
        bits.year +
        '-' +
        bits.month +
        '-' +
        bits.day +
        ' ' +
        bits.hour +
        ':' +
        bits.minute +
        ':' +
        bits.second +
        ' (' +
        (bits.timeZoneName || '') +
        ')'
    }
  }

  const catalog = document.getElementById('catalog')
  const PAGE_SIZE = Number(catalog.dataset.pageSize)
  const toolbar = document.querySelector('.toolbar')
  const results = document.getElementById('results')
  const search = document.getElementById('search')
  const searchBox = document.getElementById('search-box')
  const chipBar = document.getElementById('chips')
  const clear = document.getElementById('clear')
  const categories = document.getElementById('categories')
  const sort = document.getElementById('sort')
  const pagers = [document.getElementById('pager-top'), document.getElementById('pager-bottom')]
  const counter = document.getElementById('page-count')
  const nomatch = document.getElementById('no-match')
  let current
  let visible = []
  let category = ''
  let page = 1
  let terms = []

  function market(panel, name) {
    const items = Array.from(panel.querySelectorAll('article'), (el) => ({
      el,
      services: (el.dataset.services || '').toLowerCase().split(/\s+/).filter(Boolean),
      text: [el.dataset.search || el.dataset.persona, el.dataset.owner].join(' ').toLowerCase(),
      owner: el.dataset.owner.toLowerCase(),
      updated: Date.parse(el.dataset.updated) || 0,
    }))
    return { panel, name, items, draft: '', terms: [], page: 1 }
  }
  var plugins = document.getElementById('plugins')
  var personas = document.getElementById('personas')
  var scripts = document.getElementById('scripts')
  var links = document.querySelectorAll('#market-nav a')
  var cards = personas.querySelectorAll('[data-persona]')
  var detail = document.getElementById('persona-detail')
  const markets = [market(plugins, '插件'), market(scripts, '脚本'), market(personas, '人格')]
  var activePreview
  async function readCard(link, signal) {
    var response = await fetch(link.href, {
      signal: signal,
      credentials: 'omit',
      redirect: 'error',
    })
    if (!response.ok) throw Error('HTTP ' + response.status)
    var bytes = await response.arrayBuffer()
    if (bytes.byteLength !== Number(link.dataset.size)) throw Error('文件大小与索引不符')
    var hash = await crypto.subtle.digest('SHA-256', bytes)
    var hex = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
    if (hex !== link.dataset.digest) throw Error('文件内容与索引不符')
    return bytes
  }
  function selectMarket() {
    clearTimeout(typing)
    if (activePreview) activePreview.abort()
    var detailId = location.hash.split('/')[1]
    var showPersonas = location.hash === '#personas' || location.hash.startsWith('#personas/')
    var showScripts = location.hash === '#scripts' || location.hash.startsWith('#scripts/')
    var card =
      showPersonas &&
      Array.from(cards).find(function (item) {
        return item.dataset.id === detailId
      })
    document.getElementById('persona-list').hidden = !!card
    detail.hidden = !card
    if (card) {
      detail.querySelector('h2').textContent = card.querySelector('h3').textContent
      detail.querySelector('code').textContent = card.dataset.id + '.md'
      var file = card.querySelector('[download]')
      var action = detail.querySelector('[data-file]')
      action.href = file.href
      action.download = file.download
      action.dataset.size = file.dataset.size
      action.dataset.digest = file.dataset.digest
      var gallery = detail.querySelector('.ps-reference-images')
      gallery.replaceChildren(card.querySelector('.ps-reference-template').content.cloneNode(true))
      gallery.hidden = !gallery.childElementCount
      var output = detail.querySelector('pre')
      var controller = (activePreview = new AbortController())
      output.textContent = '正在读取作者原文…'
      readCard(file, controller.signal)
        .then((bytes) => {
          if (!controller.signal.aborted)
            output.textContent = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
        })
        .catch((error) => {
          if (!controller.signal.aborted) output.textContent = '原文读取失败：' + error.message
        })
    }
    if (current) Object.assign(current, { terms, draft: search.value, page })
    current = markets.find(
      (m) => m.panel === (showPersonas ? personas : showScripts ? scripts : plugins),
    )
    markets.forEach((m) => {
      m.panel.hidden = m !== current
    })
    links.forEach((link) => {
      if (link.hash === '#' + current.panel.id) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    })
    toolbar.hidden = results.hidden = !!card
    categories.hidden = sort.hidden = current.panel !== plugins
    document.querySelector('.report').hidden = current.panel !== plugins
    document.querySelector('.foot').hidden = current.panel !== plugins
    document.getElementById('submit-persona').hidden = !showPersonas
    search.value = current.draft
    search.setAttribute('aria-label', '搜索' + current.name)
    terms = current.terms
    renderChips()
    run(current.page)
    window.scrollTo(0, 0)
  }
  window.addEventListener('hashchange', selectMarket)
  links.forEach((link) => {
    link.addEventListener('click', (event) => {
      if (link.hash === location.hash && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        event.preventDefault()
        scrollToGrid()
      }
    })
  })
  cards.forEach(function (card) {
    card.querySelector('[data-preview]').hidden = false
  })
  personas.addEventListener('click', async function (event) {
    var link = event.target.closest('a[download], a[data-file]')
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    try {
      var bytes = await readCard(link, AbortSignal.timeout(20000))
      var blob = URL.createObjectURL(new Blob([bytes], { type: 'text/markdown;charset=utf-8' }))
      var save = document.createElement('a')
      save.href = blob
      save.download = link.download
      save.click()
      setTimeout(() => URL.revokeObjectURL(blob), 1000)
    } catch (error) {
      window.alert('下载失败：' + error.message)
    }
  })
  catalog.querySelectorAll('.owner img').forEach((image) => {
    image.addEventListener('error', () => {
      image.hidden = true
    })
    if (image.complete && !image.naturalWidth) image.hidden = true
  })

  function pageCount() {
    return Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  }

  function makeTerm(raw) {
    const lower = raw.toLowerCase()
    if (lower.startsWith('@')) return { raw, prefix: lower.slice(1) }
    const author = /(?:^|\s)author:@?([a-z0-9-]+)(?=\s|$)/.exec(lower)
    return { raw, owner: author?.[1], text: author ? lower.replace(author[0], ' ').trim() : lower }
  }

  function matches(item, term) {
    if (term.prefix !== undefined) return item.owner.startsWith(term.prefix)
    if (term.owner && term.owner !== item.owner) return false
    return term.text.split(/\s+/).every((word) => word.startsWith('service:') && current.panel === plugins
      ? item.services.some(id => word === 'service:' || id === word.slice(8))
      : item.text.includes(word))
  }

  function hasTerm(raw) {
    var lower = raw.toLowerCase()
    return terms.some(function (term) {
      return term.raw.toLowerCase() === lower
    })
  }

  function renderChips() {
    if (!chipBar) return
    chipBar.textContent = ''
    terms.forEach(function (term, index) {
      var chip = document.createElement('span')
      chip.className = 'chip'
      var text = document.createElement('span')
      text.textContent = term.raw
      var remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'chip-x'
      remove.setAttribute('aria-label', '移除 ' + term.raw)
      remove.textContent = '×'
      remove.addEventListener('click', function () {
        terms.splice(index, 1)
        renderChips()
        run()
      })
      chip.appendChild(text)
      chip.appendChild(remove)
      chipBar.appendChild(chip)
    })
  }

  function run(target = 1) {
    const list = terms.slice()
    if (search.value.trim()) list.push(makeTerm(search.value.trim()))
    clear.hidden = !list.length
    search.placeholder = terms.length
      ? '继续搜索' + current.name
      : '搜索' + current.name + '或输入 author:用户名' + (current.panel === plugins ? '、service:服务名' : '')
    visible = current.items.filter((item) => {
      if (
        current.panel === plugins &&
        category &&
        !item.el.dataset.categories.split(' ').includes(category)
      )
        return false
      return list.every((term) => matches(item, term))
    })
    page = Math.min(target, pageCount())
    apply()
  }

  function label(cur, count) {
    var out = []
    if (count <= 7) {
      for (var i = 1; i <= count; i++) out.push(i)
      return out
    }
    out.push(1)
    var from = Math.max(2, cur - 1)
    var to = Math.min(count - 1, cur + 1)
    if (from > 2) out.push(null)
    for (var j = from; j <= to; j++) out.push(j)
    if (to < count - 1) out.push(null)
    out.push(count)
    return out
  }

  function button(text, cls, disabled, onClick) {
    var el = document.createElement('button')
    el.type = 'button'
    el.textContent = text
    if (cls) el.className = cls
    if (disabled) el.disabled = true
    else el.addEventListener('click', onClick)
    return el
  }

  function paint(pager) {
    if (!pager) return
    pager.textContent = ''
    var count = pageCount()
    pager.appendChild(
      button('上一页', null, page <= 1, function () {
        go(page - 1)
      }),
    )
    label(page, count).forEach(function (item) {
      if (item === null) {
        var gap = document.createElement('span')
        gap.className = 'gap'
        gap.textContent = '…'
        pager.appendChild(gap)
        return
      }
      var el = button(String(item), item === page ? 'is-active' : null, false, function () {
        go(item)
      })
      if (item === page) el.setAttribute('aria-current', 'page')
      pager.appendChild(el)
    })
    pager.appendChild(
      button('下一页', null, page >= count, function () {
        go(page + 1)
      }),
    )
  }

  function apply() {
    const from = (page - 1) * PAGE_SIZE
    const shown = new Set(visible.slice(from, from + PAGE_SIZE))
    current.items.forEach((item) => {
      item.el.hidden = !shown.has(item)
    })
    pagers.forEach((pager) => {
      pager.hidden = pageCount() <= 1 || !detail.hidden
      if (!pager.hidden) paint(pager)
    })
    counter.textContent =
      '共 ' +
      visible.length +
      ' 个' +
      current.name +
      (pageCount() > 1 ? ' · 第 ' + page + ' / ' + pageCount() + ' 页' : '')
    nomatch.hidden = !detail.hidden || !current.items.length || !!visible.length
    nomatch.textContent = '没有符合条件的' + current.name + '，请尝试其他关键词或清除筛选。'
    if (sync) requestAnimationFrame(sync)
  }

  function scrollToGrid() {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function go(target) {
    page = Math.min(Math.max(1, target), pageCount())
    apply()
    scrollToGrid()
  }
  clear.addEventListener('click', () => {
    terms = []
    search.value = ''
    renderChips()
    run()
    search.focus()
  })
  categories.addEventListener('click', (event) => {
    const selected = event.target.closest('button')
    if (!selected) return
    category = selected.dataset.category
    for (const button of categories.children)
      button.setAttribute('aria-pressed', button === selected)
    run()
  })
  const original = markets[0].items
  sort.addEventListener('click', (event) => {
    const selected = event.target.closest('button')
    if (!selected) return
    for (const button of sort.children) button.setAttribute('aria-pressed', button === selected)
    const recent = selected !== sort.firstElementChild
    current.items = recent ? [...original].sort((a, b) => b.updated - a.updated) : original
    for (const item of current.items) {
      const time = item.el.querySelector('time')
      if (!time || !item.updated) continue
      time.hidden = !recent
      time.textContent = '最近更新 ' + new Date(item.updated).toLocaleDateString('zh-CN')
    }
    plugins.append(...current.items.map((item) => item.el))
    run()
  })

  if (search) {
    var typing

    var preview = function () {
      clearTimeout(typing)
      typing = setTimeout(() => run(), 80)
    }

    var commit = function () {
      var draft = search.value.trim()
      if (!draft) return
      if (!hasTerm(draft)) terms.push(makeTerm(draft))
      search.value = ''
      renderChips()
      run()
    }

    search.addEventListener('input', preview)
    search.addEventListener('keydown', function (event) {
      if (event.isComposing) return
      if (event.key === 'Enter') {
        event.preventDefault()
        commit()
        return
      }
      if (event.key === 'Backspace' && !search.value && terms.length) {
        terms.pop()
        renderChips()
        run()
        return
      }
      if (event.key !== 'Escape') return
      if (search.value) {
        search.value = ''
        run()
      } else if (terms.length) {
        terms = []
        renderChips()
        run()
      }
    })

    if (searchBox) {
      searchBox.addEventListener('click', function (event) {
        if (event.target === searchBox || event.target === chipBar) search.focus()
      })
    }
    document.addEventListener('keydown', function (event) {
      if (detail.hidden && event.key === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        search.focus()
        search.select()
      }
    })
  }
  catalog.addEventListener('click', (event) => {
    const trigger = event.target.closest('.owner')
    if (!trigger) return
    terms = [makeTerm('author:' + trigger.dataset.owner)]
    search.value = ''
    if (current.panel === plugins) {
      category = ''
      for (const button of categories.children)
        button.setAttribute('aria-pressed', !button.dataset.category)
    }
    renderChips()
    run()
    scrollToGrid()
  })

  selectMarket()
  var ball = document.getElementById('ball')
  var bar = document.getElementById('ball-bar')
  var pct = document.getElementById('ball-pct')
  if (ball && bar && pct) {
    var R = 23
    var C = 2 * Math.PI * R
    bar.style.strokeDasharray = C + ' ' + C
    bar.style.strokeDashoffset = C

    var pending = false
    var sync = function () {
      pending = false
      var max = document.documentElement.scrollHeight - window.innerHeight
      var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      bar.style.strokeDashoffset = C * (1 - ratio)
      pct.textContent = Math.round(ratio * 100) + '%'

      ball.classList.toggle('is-on', max > 0 && ratio > 0.02)
      ball.classList.toggle('is-top', ratio >= 0.92)
    }

    window.addEventListener(
      'scroll',
      function () {
        if (pending) return
        pending = true
        requestAnimationFrame(sync)
      },
      { passive: true },
    )
    window.addEventListener('resize', sync)
    ball.addEventListener('click', function () {
      if (!ball.classList.contains('is-top')) return
      window.scrollTo({ top: 0, behavior: 'smooth' })
    })
    sync()
  }
})()
