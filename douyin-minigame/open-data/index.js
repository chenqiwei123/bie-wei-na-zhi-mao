/* ==========================================================================
   开放数据域：好友排行榜
   - 只在开放数据域里运行，不能访问主域的 Canvas / DOM
   - 主域 postMessage({type:"show", key, w, h, dpr}) 触发绘制
   - 数据来自 wx.getFriendCloudStorage（同玩过本游戏的好友）
   ========================================================================== */
const TT = (typeof tt !== "undefined" && tt) ? tt : wx
const sharedCanvas = TT.getSharedCanvas()
const ctx = sharedCanvas.getContext('2d')
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif'
const INK = '#241C18'

let view = { w: 300, h: 420, dpr: 1 }
let cache = []          // 解析后的排行数据
let avatars = {}        // avatarUrl -> Image
let pending = 0

TT.onMessage(function (msg) {
  if (!msg || msg.type !== 'show') return
  view.w = msg.w || 300
  view.h = msg.h || 420
  view.dpr = msg.dpr || 1
  sharedCanvas.width = Math.round(view.w * view.dpr)
  sharedCanvas.height = Math.round(view.h * view.dpr)
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
  ctx.clearRect(0, 0, view.w, view.h)
  drawText('正在取成绩…', view.w / 2, 56, 13, 'rgba(36,28,24,.45)', 'center')

  TT.getFriendCloudStorage({
    keyList: [msg.key || 'best'],
    success: function (res) {
      cache = parse(res.data || [])
      draw()
    },
    fail: function () {
      cache = []
      draw()
    }
  })
})

function parse(list) {
  const out = []
  for (let i = 0; i < list.length; i++) {
    const p = list[i]
    let score = 0
    const kv = p.KVDataList || []
    for (let j = 0; j < kv.length; j++) {
      if (kv[j].key !== 'best') continue
      try {
        const v = JSON.parse(kv[j].value)
        score = (v && v.wxgame && v.wxgame.score) || v.score || 0
      } catch (e) { score = 0 }
    }
    out.push({
      name: p.nickname || '玩家',
      avatar: p.avatarUrl || '',
      score: score,
      self: false
    })
  }
  out.sort(function (a, b) { return b.score - a.score })
  return out
}

function draw() {
  const w = view.w, h = view.h
  ctx.clearRect(0, 0, w, h)

  if (!cache.length) {
    drawText('还没有好友上榜', w / 2, h / 2 - 8, 14, 'rgba(36,28,24,.55)', 'center')
    drawText('把游戏分享给好友，一起抢鱼', w / 2, h / 2 + 18, 12, 'rgba(36,28,24,.38)', 'center')
    return
  }

  const rowH = Math.min(58, Math.max(46, h / 9))
  const pad = 14
  const max = Math.min(cache.length, Math.floor((h - 8) / rowH))

  for (let i = 0; i < max; i++) {
    const p = cache[i]
    const y = 6 + i * rowH

    if (i % 2 === 0) {
      ctx.beginPath()
      roundRect(ctx, pad - 4, y + 3, w - (pad - 4) * 2, rowH - 6, 12)
      ctx.fillStyle = 'rgba(36,28,24,.045)'
      ctx.fill()
    }

    // 名次
    const rankColor = i === 0 ? '#C98A1E' : (i === 1 ? '#8C8C8C' : (i === 2 ? '#B4713A' : 'rgba(36,28,24,.45)'))
    drawText(String(i + 1), pad + 12, y + rowH / 2, i < 3 ? 17 : 14, rankColor, 'center', i < 3 ? '900' : '700')

    // 头像
    const ax = pad + 32, ay = y + (rowH - 38) / 2, as = 38
    ctx.save()
    ctx.beginPath()
    ctx.arc(ax + as / 2, ay + as / 2, as / 2, 0, Math.PI * 2)
    ctx.fillStyle = '#E8DDC8'
    ctx.fill()
    const img = getAvatar(p.avatar)
    if (img) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(ax + as / 2, ay + as / 2, as / 2 - 1.5, 0, Math.PI * 2)
      ctx.clip()
      ctx.drawImage(img, ax, ay, as, as)
      ctx.restore()
    } else {
      drawText(p.name.slice(0, 1), ax + as / 2, ay + as / 2 + 1, 15, 'rgba(36,28,24,.5)', 'center')
    }
    ctx.restore()

    // 昵称
    ctx.save()
    ctx.beginPath()
    ctx.rect(ax + as + 10, y, w - (ax + as + 10) - 62, rowH)
    ctx.clip()
    drawText(p.name, ax + as + 10, y + rowH / 2, 13.5, INK, 'left', '700')
    ctx.restore()

    // 分数
    drawText('★' + p.score, w - pad - 6, y + rowH / 2, 14, '#C97B2E', 'right', '900')
  }
}

function getAvatar(url) {
  if (!url) return null
  if (avatars[url] === 'loading') return null
  if (avatars[url]) return avatars[url]
  avatars[url] = 'loading'
  const img = TT.createImage()
  img.onload = function () {
    avatars[url] = img
    draw()
  }
  img.onerror = function () { avatars[url] = null }
  img.src = url
  return null
}

function drawText(t, x, y, size, color, align, weight) {
  ctx.save()
  ctx.font = (weight || '700') + ' ' + size + 'px ' + FONT
  ctx.textAlign = align || 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(t, x, y)
  ctx.restore()
}

function roundRect(c, x, y, w, h, r) {
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}
