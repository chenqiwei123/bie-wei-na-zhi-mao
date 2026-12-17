/* ==========================================================================
   开放数据域：好友排行榜 v2（微信）
   主域 postMessage({type:"show", key, keys, nick, w, h, dpr})
   数据来源：
     1) wx.getFriendCloudStorage —— 玩过本游戏的好友（头像 / 昵称 / 星星 / 用时）
     2) wx.getUserCloudStorage   —— 自己（好友列表通常不含自己，这是"榜上没有我"的根因）
   排名口径与全服榜一致：星星多者靠前，同星比谁用时短，再比抓鱼数。
   ========================================================================== */
const sharedCanvas = wx.getSharedCanvas()
const ctx = sharedCanvas.getContext('2d')
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif'
const INK = '#241C18'
const ORANGE = '#E8763C'
const GOLD = '#C98A1E'

let view = { w: 300, h: 420, dpr: 1, keys: ['best', 'time', 'meta'], nick: '' }
let friends = []        // 好友行（含自己）
let own = null          // 自己的行
let avatars = {}        // avatarUrl -> Image | 'loading'

wx.onMessage(function (msg) {
  if (!msg || msg.type !== 'show') return
  view.w = msg.w || 300
  view.h = msg.h || 420
  view.dpr = msg.dpr || 1
  view.nick = msg.nick || view.nick || ''
  if (msg.keys && msg.keys.length) view.keys = msg.keys
  if (msg.key) view.keys = [msg.key, 'time', 'meta']

  sharedCanvas.width = Math.round(view.w * view.dpr)
  sharedCanvas.height = Math.round(view.h * view.dpr)
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
  ctx.clearRect(0, 0, view.w, view.h)
  drawText('正在取成绩…', view.w / 2, 56, 13, 'rgba(36,28,24,.45)', 'center', '700')

  load()
})

function load() {
  const keys = view.keys
  let wait = 2
  const done = function () { wait--; if (wait <= 0) { merge(); draw() } }
  const fail = function () { done() }

  // 好友
  wx.getFriendCloudStorage({
    keyList: keys,
    success: function (res) { friends = (res.data || []).map(function (p) { return toRow(p, false) }); done() },
    fail: fail
  })

  // 自己：开放数据域里可以读自己的托管数据
  if (typeof wx.getUserCloudStorage === 'function') {
    wx.getUserCloudStorage({
      keyList: keys,
      success: function (res) {
        const kv = (res && res.KVDataList) || []
        own = toRow({ nickname: view.nick || '我', avatarUrl: '', KVDataList: kv }, true)
        done()
      },
      fail: fail
    })
  } else {
    own = null
    done()
  }
}

/* KV → 行数据。best=星星数；time=累计最快用时（秒）；meta=自定义昵称/鱼数/关卡数 */
function toRow(p, isSelf) {
  const kv = p.KVDataList || []
  let star = 0, sec = 0, fish = 0, done = 0, nick = ''
  for (let i = 0; i < kv.length; i++) {
    const k = kv[i] && kv[i].key
    let v = null
    try { v = JSON.parse(kv[i].value) } catch (e) { v = null }
    if (!v) continue
    if (k === 'best') star = num(v.wxgame && v.wxgame.score, v.score)
    else if (k === 'time') sec = num(v.wxgame && v.wxgame.score, v.score)
    else if (k === 'meta') { nick = v.nick || ''; fish = num(v.fish, 0); done = num(v.done, 0) }
  }
  return {
    name: (isSelf ? (view.nick || nick || p.nickname || '玩家') : (nick || p.nickname || '玩家')),
    avatar: isSelf ? '' : (p.avatarUrl || ''),
    star: star, sec: sec, fish: fish, done: done,
    self: !!isSelf
  }
}

function num(v, d) { v = +v; return isFinite(v) ? v : (d || 0) }

function merge() {
  const out = friends.slice()
  if (own && (own.star > 0 || own.sec > 0 || own.fish > 0)) {
    // 好友列表里若已经带了自己（部分基础库会带上），按 昵称 + 星星 去重
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].name === own.name && out[i].star === own.star) { out.splice(i, 1); break }
    }
    out.push(own)
  }
  out.sort(cmp)
  friends = out
}

function cmp(a, b) {
  if (b.star !== a.star) return b.star - a.star
  const as = a.sec || 1e9, bs = b.sec || 1e9
  if (as !== bs) return as - bs
  return b.fish - a.fish
}

function fmt(s) {
  s = Math.max(0, Math.round(s || 0))
  if (!s) return '--:--'
  const m = Math.floor(s / 60), r = s % 60
  return m + ':' + (r < 10 ? '0' : '') + r
}

function draw() {
  const w = view.w, h = view.h
  ctx.clearRect(0, 0, w, h)
  const list = friends

  if (!list.length) {
    drawText('好友榜还是空的', w / 2, h / 2 - 30, 14, 'rgba(36,28,24,.55)', 'center', '900')
    drawText('把游戏分享给好友，一起抢鱼比星', w / 2, h / 2 - 4, 12, 'rgba(36,28,24,.42)', 'center', '700')
    drawText('自己上榜只需打一关', w / 2, h / 2 + 20, 11.5, 'rgba(36,28,24,.32)', 'center', '700')
    return
  }

  const footer = 26
  const rowH = Math.min(58, Math.max(44, (h - footer - 8) / 8))
  const pad = 12
  const max = Math.min(list.length, Math.floor((h - footer - 8) / rowH))
  let selfIdx = -1

  for (let i = 0; i < max; i++) {
    const p = list[i]
    const y = 4 + i * rowH
    if (p.self) selfIdx = i

    if (p.self) {
      ctx.beginPath(); roundRect(ctx, pad - 4, y + 2, w - (pad - 4) * 2, rowH - 4, 12)
      ctx.fillStyle = 'rgba(232,118,60,.15)'; ctx.fill()
    } else if (i % 2 === 0) {
      ctx.beginPath(); roundRect(ctx, pad - 4, y + 2, w - (pad - 4) * 2, rowH - 4, 12)
      ctx.fillStyle = 'rgba(36,28,24,.045)'; ctx.fill()
    }

    // 名次（第一名加金冠）
    const rankColor = i === 0 ? GOLD : (i === 1 ? '#8C8C8C' : (i === 2 ? '#B4713A' : 'rgba(36,28,24,.42)'))
    const rankX = pad + 10
    if (i === 0) drawCrown(rankX, y + 9)
    drawText(String(i + 1), rankX, y + rowH / 2 + (i === 0 ? 5 : 0), i < 3 ? 16 : 13.5, rankColor, 'center', '900')

    // 头像
    const as = Math.min(38, rowH - 14)
    const ax = pad + 26, ay = y + (rowH - as) / 2
    drawAvatar(p, ax, ay, as)

    // 昵称 + 第二行
    const nameX = ax + as + 9
    const clipW = w - nameX - 68 - (p.self ? 30 : 0)
    ctx.save(); ctx.beginPath(); ctx.rect(nameX, y, clipW, rowH); ctx.clip()
    drawText(p.name, nameX, y + rowH / 2 - 8, 13, INK, 'left', '900')
    drawText((p.done ? p.done + '关 · ' : '') + '用时 ' + fmt(p.sec),
      nameX, y + rowH / 2 + 8, 10.5, 'rgba(36,28,24,.48)', 'left', '700')
    ctx.restore()

    if (p.self) {
      const bw = 26, bh = 15, bx = nameX + Math.min(clipW, measure(p.name, 13, '900')) + 5
      ctx.beginPath(); roundRect(ctx, bx, y + rowH / 2 - 15, bw, bh, 5)
      ctx.fillStyle = ORANGE; ctx.fill()
      drawText('我', bx + bw / 2, y + rowH / 2 - 7, 9.5, '#FFF6E8', 'center', '900')
    }

    drawText('★' + p.star, w - pad - 4, y + rowH / 2 - 8, 14, GOLD, 'right', '900')
    drawText('鱼 ' + (p.fish || 0), w - pad - 4, y + rowH / 2 + 8, 10.5, 'rgba(36,28,24,.42)', 'right', '700')
  }

  // 底部：把自己和上一名的差距写在明面上，制造"再打一关就能反超"的冲动
  const me = findSelf(list)
  if (me && me.rank > max) {
    drawText('你排第 ' + me.rank + ' 名 · ' + (me.gapStar > 0 ? '再攒 ' + me.gapStar + ' 颗星追上前面' : '追上前面只差一点用时'),
      w / 2, h - 13, 10.5, 'rgba(232,118,60,.95)', 'center', '900')
  } else if (me && me.rank > 1) {
    drawText(me.gapStar > 0 ? '距上一名差 ' + me.gapStar + '★，再打一关就能反超' : '同星，比上一名快 1 秒就能反超',
      w / 2, h - 13, 10.5, 'rgba(232,118,60,.95)', 'center', '900')
  } else if (me && me.rank === 1) {
    drawText('你现在是好友里的第一名，守住它', w / 2, h - 13, 10.5, GOLD, 'center', '900')
  } else if (selfIdx < 0) {
    drawText('打一关就会出现在好友榜里', w / 2, h - 13, 10.5, 'rgba(36,28,24,.36)', 'center', '700')
  }
}

function findSelf(list) {
  for (let i = 0; i < list.length; i++) {
    if (!list[i].self) continue
    const me = list[i], up = i > 0 ? list[i - 1] : null
    return { rank: i + 1, gapStar: up ? Math.max(0, up.star - me.star) : 0, sec: me.sec, upSec: up ? up.sec : 0 }
  }
  return null
}

function drawAvatar(p, x, y, s) {
  const cx = x + s / 2, cy = y + s / 2
  ctx.beginPath(); ctx.arc(cx, cy, s / 2, 0, Math.PI * 2)
  ctx.fillStyle = p.self ? '#F6D8C2' : '#E8DDC8'; ctx.fill()

  const img = p.self ? null : getAvatar(p.avatar)
  if (img && img.width) {
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, s / 2 - 1.5, 0, Math.PI * 2); ctx.clip()
    ctx.drawImage(img, x, y, s, s)
    ctx.restore()
  } else {
    drawText(p.name.slice(0, 1), cx, cy + 1, Math.round(s * 0.42), p.self ? '#B4542A' : 'rgba(36,28,24,.5)', 'center', '900')
  }

  ctx.beginPath(); ctx.arc(cx, cy, s / 2 - 0.8, 0, Math.PI * 2)
  ctx.lineWidth = p.self ? 2.4 : 1.6
  ctx.strokeStyle = p.self ? ORANGE : 'rgba(36,28,24,.22)'
  ctx.stroke()
}

function getAvatar(url) {
  if (!url) return null
  const hit = avatars[url]
  if (hit === 'loading' || hit === null || hit === undefined) return null
  if (hit) return hit
  avatars[url] = 'loading'
  const img = wx.createImage()
  img.onload = function () { avatars[url] = img; draw() }
  img.onerror = function () { avatars[url] = null }
  img.src = url
  return null
}

function drawCrown(x, y) {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x - 8, y + 8)
  ctx.lineTo(x - 8, y - 1)
  ctx.lineTo(x - 3, y + 4)
  ctx.lineTo(x, y - 3)
  ctx.lineTo(x + 3, y + 4)
  ctx.lineTo(x + 8, y - 1)
  ctx.lineTo(x + 8, y + 8)
  ctx.closePath()
  ctx.fillStyle = '#F2C14E'; ctx.fill()
  ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(36,28,24,.6)'; ctx.stroke()
  ctx.restore()
}

function measure(t, size, weight) {
  ctx.save()
  ctx.font = (weight || '700') + ' ' + size + 'px ' + FONT
  const w = ctx.measureText(String(t)).width
  ctx.restore()
  return w
}

function drawText(t, x, y, size, color, align, weight) {
  ctx.save()
  ctx.font = (weight || '700') + ' ' + size + 'px ' + FONT
  ctx.textAlign = align || 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(String(t), x, y)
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
