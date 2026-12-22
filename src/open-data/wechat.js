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

let view = { w: 300, h: 420, dpr: 1, keys: ['best', 'time', 'meta'], nick: '', me: null, auth: 'unknown' }
let friends = []        // 好友行（含自己）
let own = null          // 自己的行
let avatars = {}        // avatarUrl -> Image | 'loading'
let loadErr = ''        // 关系链接口失败原因（空态时直接显示，别再让人猜）

/* 开放数据域的画布上下文是精简实现，setLineDash 不保证存在
   （3.18.2 的 WAGameSubContext 里就不是函数，直接调会 TypeError，
   抛在绘制中途还会把 save 的栈打乱，整块榜的样式就跟着错乱）。
   统一走这个壳：有就设虚线，没有就安静用实线。 */
function dash(seg) {
  try { if (typeof ctx.setLineDash === 'function') ctx.setLineDash(seg || []) } catch (e) {}
}
/* 同理，ellipse 也不保证有，用椭圆弧近似兜一下 */
function oval(cx, cy, rx, ry) {
  if (typeof ctx.ellipse === 'function') { ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); return }
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(1, ry / rx)
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.restore()
}

wx.onMessage(function (msg) {
  if (!msg) return
  if (msg.type === 'selfavatar') { grabSelfAvatar(msg.size || 96); return }
  if (msg.type !== 'show') return
  view.w = msg.w || 300
  view.h = msg.h || 420
  view.dpr = msg.dpr || 1
  view.nick = msg.nick || view.nick || ''
  if (msg.me) view.me = msg.me
  /* 主域拿没拿到 scope.WxFriendInteraction，直接决定这屏该说"没好友"还是"去授权" */
  if (msg.auth) view.auth = msg.auth
  if (msg.keys && msg.keys.length) view.keys = msg.keys
  if (msg.key) view.keys = [msg.key, 'time', 'meta']

  sharedCanvas.width = Math.round(view.w * view.dpr)
  sharedCanvas.height = Math.round(view.h * view.dpr)
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
  ctx.clearRect(0, 0, view.w, view.h)
  drawText('正在取成绩…', view.w / 2, 56, 13, 'rgba(36,28,24,.45)', 'center', '700')

  load()
})

/* 主域直接把自己的成绩塞过来：开放数据域读自己托管数据在部分基础库上会返回空，
   这条通道保证"好友榜里一定有自己"，而且数值和本机存档一致。 */
function meRow() {
  const m = view.me
  if (!m) return null
  return {
    name: view.nick || m.n || '我',
    avatar: '', av: String(m.a || ''), star: num(m.st, 0), sec: num(m.sec, 0),
    fish: num(m.fish, 0), done: num(m.done, 0), self: true
  }
}

function load() {
  const keys = view.keys
  let wait = 2
  let settled = false
  const finish = function () {
    if (settled) return
    settled = true
    try { merge(); preloadAvatars(); draw() } catch (e) {
      /* 开放数据域的画布接口是精简实现，个别 API 缺失会抛在绘制中途；
         兜住之后至少给一句话，而不是留一块空白让人以为榜坏了 */
      try { console.warn('friend-rank draw failed:', e && (e.message || e)) } catch (e2) {}
      try {
        ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
        ctx.clearRect(0, 0, view.w, view.h)
        drawText('好友榜没画出来，回小院再进一次', view.w / 2, view.h / 2, 12, 'rgba(36,28,24,.55)', 'center', '800')
      } catch (e3) {}
    }
  }
  const done = function () {
    wait--
    if (wait > 0) return
    finish()
  }
  const fail = function () { done() }

  /* 兜底：授权没给的时候微信可能既不 success 也不 fail（授权框在开放数据域里弹不出来），
     没有这个定时器，面板就永远停在"正在取成绩…"，或者一片空白。 */
  setTimeout(function () {
    if (settled) return
    if (!loadErr && !friends.length) loadErr = '没等到好友数据（可能还没授权）'
    try { if (wx.postMessage) wx.postMessage({ type: 'frerr', msg: loadErr }) } catch (e) {}
    finish()
  }, 2600)

  // 好友
  wx.getFriendCloudStorage({
    keyList: keys,
    success: function (res) {
      const d = (res && res.data) || []
      loadErr = ''
      friends = d.map(function (p) { return toRow(p, false) })
      if (!d.length) {
        try { console.warn('friend-rank: getFriendCloudStorage 返回 0 条，好友可能还没写过托管数据') } catch (e) {}
      }
      /* 告诉主域"这次通了"，把上一次的失败提示条收掉 */
      try { if (wx.postMessage) wx.postMessage({ type: 'frok' }) } catch (e3) {}
      done()
    },
    fail: function (e) {
      loadErr = String((e && (e.errMsg || e.message)) || 'getFriendCloudStorage:fail')
      try { console.warn('friend-rank: ' + loadErr) } catch (e2) {}
      /* 失败原因必须回到主域：只有主域能弹授权框、能拉起设置页 */
      try { if (wx.postMessage) wx.postMessage({ type: 'frerr', msg: loadErr }) } catch (e4) {}
      done()
    }
  })

  // 自己：优先主域传来的成绩，其次读自己的托管数据，两者取"更完整"的那份
  if (typeof wx.getUserCloudStorage === 'function') {
    wx.getUserCloudStorage({
      keyList: keys,
      success: function (res) {
        const kv = (res && res.KVDataList) || []
        const fromKv = toRow({ nickname: view.nick || '我', avatarUrl: '', KVDataList: kv }, true)
        const fromHost = meRow()
        own = pickOwn(fromKv, fromHost)
        done()
      },
      fail: function () { own = meRow(); done() }
    })
  } else {
    own = meRow()
    done()
  }
}

/* 托管数据可能是空的（没上传成功/旧版本），主域数据是准的，谁有成绩用谁 */
function pickOwn(fromKv, fromHost) {
  const a = fromKv, b = fromHost
  if (!a || (!a.star && !a.sec && !a.fish)) return b || a
  if (!b) return a
  return {
    name: b.name || a.name,
    avatar: '',
    /* 自己的头像链接必须原样带过来：以前这里只合并了分数，av 被丢掉，
       于是好友榜里"我"那一行永远只剩昵称首字（主域顶部卡片却是有头像的），
       看起来就像"好友榜头像坏了"。 */
    av: String((b && b.av) || (a && a.av) || ''),
    star: Math.max(a.star, b.star),
    sec: (a.sec && b.sec) ? Math.min(a.sec, b.sec) : (a.sec || b.sec),
    fish: Math.max(a.fish, b.fish),
    done: Math.max(a.done, b.done),
    self: true
  }
}

/* KV → 行数据。best=星星数；time=累计最快用时（秒）；meta=自定义昵称/鱼数/关卡数 */
function toRow(p, isSelf) {
  const kv = p.KVDataList || []
  let star = 0, sec = 0, fish = 0, done = 0, nick = '', av = ''
  for (let i = 0; i < kv.length; i++) {
    const k = kv[i] && kv[i].key
    let v = null
    try { v = JSON.parse(kv[i].value) } catch (e) { v = null }
    if (!v) continue
    if (k === 'best') star = num(v.wxgame && v.wxgame.score, v.score)
    else if (k === 'time') sec = num(v.wxgame && v.wxgame.score, v.score)
    else if (k === 'meta') { nick = v.nick || ''; fish = num(v.fish, 0); done = num(v.done, 0); av = (v.av || '') }
  }
  return {
    name: (isSelf ? (view.nick || nick || p.nickname || '玩家') : (nick || p.nickname || '玩家')),
    avatar: isSelf ? '' : (p.avatarUrl || ''),
    star: star, sec: sec, fish: fish, done: done, av: av,
    self: !!isSelf
  }
}

function num(v, d) { v = +v; return isFinite(v) ? v : (d || 0) }

/* 榜单里每个人的头像都先排上队：头像多半在第 1 帧后才回来，
   只给"当前可见行"发请求的话，被钉在榜底/翻出去的人永远不会开始加载。 */
function preloadAvatars() {
  for (let i = 0; i < friends.length; i++) {
    const r = friends[i]
    const a = String(r.av || '')
    if (/^https?:\/\//i.test(a)) getAvatar(a)
    else if (!a || presetId(a) < 0) {
      const b = String(r.avatar || '')
      if (/^https?:\/\//i.test(b)) getAvatar(b)
    }
  }
}

function merge() {  const out = friends.slice()
  const me = own || meRow()
  if (me && me.name) {
    own = me
    // 好友列表里若已经带了自己（部分基础库会带上），按 昵称 + 星星 去重
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].name === me.name && out[i].star === me.star) { out.splice(i, 1); break }
    }
    out.push(me)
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
  /* 共享画布的宽高由主域来设（开放数据域设了在部分基础库上不生效）。
     改写 width 会把上下文状态整体重置，所以每次绘制前都重新建立一遍 dpr 变换，
     不能指望 onMessage 里那次一定活到现在——上一版就是这里断了，
     画布只有逻辑尺寸、内部却按 dpr 放大画，结果整块榜被放大、右侧被裁。 */
  try {
    if (typeof ctx.setTransform === 'function') ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
  } catch (e) {}
  ctx.clearRect(0, 0, w, h)
  const list = friends

  if (!list.length) {
    if (loadErr) {
      /* 接口失败和"真的没好友"要分开说：不然用户只会觉得榜坏了。
         授权没给是最常见的一种（scope.WxFriendInteraction），这种要给"去开启"的话 */
      const deny = view.auth === 'deny' || /auth|deny|denied|permission|privacy|scope/i.test(loadErr)
      if (deny) {
        drawText('还没允许看好友信息', w / 2, h / 2 - 38, 15, 'rgba(36,28,24,.72)', 'center', '900')
        drawText('点面板下面的橙色条，开启「使用你的微信朋友信息」', w / 2, h / 2 - 12, 10.8, 'rgba(192,71,42,.92)', 'center', '800')
        drawText('做完这一步，好友的成绩和头像就出来了', w / 2, h / 2 + 14, 10.5, 'rgba(36,28,24,.5)', 'center', '700')
      } else {
        drawText('好友数据没取到', w / 2, h / 2 - 38, 15, 'rgba(36,28,24,.72)', 'center', '900')
        drawText(loadErr.slice(0, 40), w / 2, h / 2 - 6, 10.5, 'rgba(192,71,42,.9)', 'center', '700')
        drawText('退出去重进一次，还不行就是关系链接口没开', w / 2, h / 2 + 20, 10.5, 'rgba(36,28,24,.5)', 'center', '700')
      }
      return
    }
    /* 没报错但一条都没有：多半是授权还没给（子域拿不到数据又不报 fail 的那类基础库） */
    if (view.auth === 'deny' || view.auth === 'unknown') {
      drawText('好友榜要先允许一项授权', w / 2, h / 2 - 38, 15, 'rgba(36,28,24,.72)', 'center', '900')
      drawText('允许「使用你的微信朋友信息」之后', w / 2, h / 2 - 8, 12, 'rgba(232,118,60,1)', 'center', '900')
      drawText('好友的成绩和头像才会显示在这里', w / 2, h / 2 + 16, 11.5, 'rgba(36,28,24,.58)', 'center', '800')
      return
    }
    drawText('好友榜还是空的', w / 2, h / 2 - 34, 15, 'rgba(36,28,24,.72)', 'center', '900')
    drawText('微信只返回「也玩过本游戏」的好友', w / 2, h / 2 - 4, 12, 'rgba(36,28,24,.58)', 'center', '800')
    drawText('你把卡片发过去，好友授权昵称头像就算上榜', w / 2, h / 2 + 14, 10.5, 'rgba(36,28,24,.5)', 'center', '700')
    drawText('已读到 0 位好友成绩', w / 2, h / 2 + 32, 10, 'rgba(232,118,60,.9)', 'center', '800')
    return
  }

  const footer = 26
  const pad = 12
  /* 固定行高：以前 rowH 跟着面板高度走，好友少的时候一行会撑成一整块，
     看着"列表很大"还只有一条信息。现在行高跟着字号走，一屏能看 9~12 行。 */
  const rowH = 52
  const maxSlots = Math.max(1, Math.floor((h - footer - 8) / rowH))

  /* 好友一多自己就会被挤出可见区——"榜上没有我"是最让人不服的地方，
     所以自己也钉一行在榜底，前面拉一条虚线分隔（和全服榜一个做法）。 */
  const meInfo = findSelf(list)
  const pinned = !!(meInfo && meInfo.rank > maxSlots)
  const shown = pinned ? Math.max(0, maxSlots - 1) : Math.min(list.length, maxSlots)

  for (let i = 0; i < shown; i++) drawRow(list[i], i, 4 + i * rowH)

  let usedBottom = 4 + shown * rowH
  if (pinned) {
    const sepY = usedBottom + 9
    ctx.save()
    ctx.strokeStyle = 'rgba(36,28,24,.16)'; ctx.lineWidth = 1.5
    dash([5, 5])
    ctx.beginPath(); ctx.moveTo(pad + 2, sepY); ctx.lineTo(w - pad - 2, sepY); ctx.stroke()
    dash([])
    ctx.restore()
    drawRow(list[meInfo.rank - 1], meInfo.rank - 1, sepY + 7)
    usedBottom = sepY + 7 + rowH
  }

  let selfVisible = pinned
  for (let i = 0; i < shown; i++) if (list[i].self) selfVisible = true

  /* 好友不多的时候下面会空一大片：补一块引导，别让人以为榜没加载完 */
  const roomLeft = h - footer - 8 - usedBottom
  let tailY = h - 13          /* 差距提示默认贴底；有引导卡时跟着卡走，别孤零零漂在最后 */
  /* 只有真的很少（≤3 人）才铺引导卡：4 人以上再铺，卡片 + 空位会把榜单挤成"我们没人" */
  if (shown <= 3 && roomLeft > 104) {
    const bx = pad - 2, bw = w - (pad - 2) * 2
    /* 卡紧贴列表下方：紧跟内容比悬在半空更像"这就是全部" */
    const bh = Math.min(104, roomLeft - 30)
    const by = usedBottom + 14
    ctx.save()
    ctx.beginPath()
    roundRect(ctx, bx, by, bw, bh, 14)
    ctx.fillStyle = 'rgba(232,118,60,.06)'; ctx.fill()
    dash([6, 5])
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(232,118,60,.42)'; ctx.stroke()
    dash([])
    ctx.restore()
    const cy0 = by + bh / 2
    drawText('好友还不多，榜有点冷清', w / 2, cy0 - 18, 12.5, 'rgba(232,118,60,1)', 'center', '900')
    drawText('点下面的「分享给好友」，一点就进', w / 2, cy0 + 3, 10.5, 'rgba(36,28,24,.72)', 'center', '800')
    drawText('好友越多，这个榜越有意思', w / 2, cy0 + 21, 10, 'rgba(36,28,24,.50)', 'center', '700')
    tailY = Math.min(h - 13, by + bh + 26)

    /* 卡下面那一大片白最伤：摆成"空席位"，一眼就懂在等谁。
       但最多两个：铺满整屏会变成"这游戏没人玩"的错觉。 */
    let sy = by + bh + 14, slots = 0
    while (slots < 2 && sy + 46 < h - footer - 20) {
      ctx.save()
      ctx.beginPath()
      roundRect(ctx, bx, sy, bw, 44, 12)
      dash([5, 5])
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(36,28,24,.11)'; ctx.stroke()
      dash([])
      ctx.restore()
      drawText('空位 · 等好友来', w / 2, sy + 23, 10, 'rgba(36,28,24,.24)', 'center', '700')
      sy += 52; slots++
    }
    /* 差距提示得跟着最后一行席位走，不能压在席位框里；实在没地方就让它画到画布外 */
    tailY = (sy + 14 <= h - 6) ? (sy + 2) : (h + 80)
  } else if (roomLeft > 150) {
    /* 好友 4 人以上、用户已经看到"榜是活的"之后，就别再摆空位框了
       （越摆越像没人玩）。空出来的地方改成排名规则，既填满版面又解释了口径。
       卡片放在剩余空间的正中，上下留白对称，看着是"分段排版"而不是"忘了填"。 */
    const bx = pad - 2, bw = w - (pad - 2) * 2
    const bh = Math.min(176, Math.max(120, Math.floor(roomLeft * 0.52)))
    const by = usedBottom + Math.floor((roomLeft - bh) / 2)
    ctx.save()
    ctx.beginPath()
    roundRect(ctx, bx, by, bw, bh, 14)
    ctx.fillStyle = 'rgba(36,28,24,.035)'; ctx.fill()
    dash([6, 5])
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(36,28,24,.14)'; ctx.stroke()
    dash([])
    ctx.restore()
    const lines = ['星星多的排前面', '同星比累计最快用时', '还一样就比抓鱼数', '点「分享给好友」拉人进榜']
    const head = 26
    const step = Math.min(26, Math.floor((bh - head - 16) / Math.max(1, lines.length)))
    drawText('好友榜怎么排', w / 2, by + 22, 12, 'rgba(232,118,60,1)', 'center', '900')
    for (let i = 0; i < lines.length; i++) {
      const ry = by + head + 16 + i * step
      if (ry > by + bh - 8) break
      const num = i < 3 ? ['① ', '② ', '③ '][i] : ''
      drawText(num + lines[i], w / 2, ry, 10.5, i < 3 ? 'rgba(36,28,24,.58)' : 'rgba(232,118,60,.86)', 'center', '700')
    }
  }

  // 底部：把自己和上一名的差距写在明面上，制造"再打一关就能反超"的冲动
  const me = meInfo
  if (list.length === 1 && list[0].self) {
    drawText('好友榜现在只有你 · 已读到 0 位好友成绩', w / 2, tailY, 10.5, 'rgba(36,28,24,.62)', 'center', '800')
  } else if (me && me.rank > maxSlots) {
    /* 差得远还说"再打一关"就假了，按差距给不同说法 */
    const tail = me.gapStar <= 0 ? '追上前面只差一点用时'
      : (me.gapStar <= 3 ? '再攒 ' + me.gapStar + ' 颗星就能挤进来'
        : '还差 ' + me.gapStar + '★，慢慢追')
    drawText('你排第 ' + me.rank + ' 名 · ' + tail, w / 2, tailY, 10.5, 'rgba(232,118,60,.95)', 'center', '900')
  } else if (me && me.rank > 1) {
    drawText(me.gapStar <= 0 ? '同星，比上一名快 1 秒就能反超'
      : (me.gapStar <= 3 ? '距上一名差 ' + me.gapStar + '★，再打一关就能反超'
        : '距上一名差 ' + me.gapStar + '★，多打几关攒星'),
    w / 2, tailY, 10.5, 'rgba(232,118,60,.95)', 'center', '900')
  } else if (me && me.rank === 1) {
    drawText('你现在是好友里的第一名，守住它', w / 2, tailY, 10.5, GOLD, 'center', '900')
  } else if (!selfVisible) {
    drawText('打一关就会出现在好友榜里', w / 2, tailY, 10.5, 'rgba(36,28,24,.36)', 'center', '700')
  }
}

/* 画一行：名次 + 头像 + 昵称/关数用时 + ★/鱼，自己那行整行标橙 */
function drawRow(p, i, y) {
  const w = view.w, pad = 12, rowH = 52, rightW = 76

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
  if (i === 0) drawCrown(rankX, y + 10)
  drawText(String(i + 1), rankX, y + rowH / 2 + (i === 0 ? 4 : 0), i < 3 ? 15 : 13, rankColor, 'center', '900')

  // 头像
  const as = Math.min(34, rowH - 16)
  const ax = pad + 24, ay = y + (rowH - as) / 2
  drawAvatar(p, ax, ay, as)

  // 昵称 + 第二行
  const nameX = ax + as + 8
  const badgeW = p.self ? 24 : 0
  const clipW = Math.max(24, w - nameX - rightW - badgeW - pad)
  ctx.save(); ctx.beginPath(); ctx.rect(nameX, y, clipW, rowH); ctx.clip()
  drawText(p.name, nameX, y + rowH / 2 - 7, 12.5, INK, 'left', '900')
  /* 刚进游戏还没来得及打的好友：托管数据里只有昵称头像，成绩全是 0。
     直接写"用时 --:--"像坏了，换成一句人话。 */
  const fresh = !p.star && !p.sec && !p.done && !p.fish
  drawText(fresh ? '刚加入，还没开抢' : ((p.done ? p.done + '关 · ' : '') + '用时 ' + fmt(p.sec)),
    nameX, y + rowH / 2 + 8, 10, 'rgba(36,28,24,.48)', 'left', '700')
  ctx.restore()

  if (p.self) {
    const nw = Math.min(clipW, measure(p.name, 12.5, '900'))
    const bw = 24, bh = 14, bx = nameX + nw + 5
    if (bx + bw <= w - rightW - pad) {
      ctx.beginPath(); roundRect(ctx, bx, y + rowH / 2 - 14, bw, bh, 5)
      ctx.fillStyle = ORANGE; ctx.fill()
      drawText('我', bx + bw / 2, y + rowH / 2 - 7, 9, '#FFF6E8', 'center', '900')
    }
  }

  /* 右侧两列不用 textAlign:'right'，自己量宽左对齐：某些基础库版本下
     'right' 不生效会把 ★ / 鱼 直接画到画布外，右侧信息就"消失"了。 */
  const starTxt = '★' + p.star
  drawText(starTxt, w - pad - 2 - measure(starTxt, 13.5, '900'), y + rowH / 2 - 7, 13.5, GOLD, 'left', '900')
  const fishTxt = '鱼 ' + (p.fish || 0)
  drawText(fishTxt, w - pad - 2 - measure(fishTxt, 9.5, '700'), y + rowH / 2 + 8, 9.5, 'rgba(36,28,24,.42)', 'left', '700')
}

function findSelf(list) {
  for (let i = 0; i < list.length; i++) {
    if (!list[i].self) continue
    const me = list[i], up = i > 0 ? list[i - 1] : null
    return { rank: i + 1, gapStar: up ? Math.max(0, up.star - me.star) : 0, sec: me.sec, upSec: up ? up.sec : 0 }
  }
  return null
}

/* 预设头像（和主域同一套配色，id 存在 meta.av 里，好友也看得见） */
const PRESETS=[
  { bg:'#F7B77A', fur:'#E8763C', eye:'#3A2A20', mood:'smile' },
  { bg:'#CBD6DE', fur:'#8E9AA4', eye:'#2E3238', mood:'smile' },
  { bg:'#F6E7C8', fur:'#E7D3AC', eye:'#4A3A28', mood:'wink'  },
  { bg:'#5C5551', fur:'#3B3532', eye:'#F4D35E', mood:'smile' },
  { bg:'#F3C9C1', fur:'#E09C90', eye:'#4A2E28', mood:'grin'  },
  { bg:'#BFD8C9', fur:'#8FBCA3', eye:'#2C3A32', mood:'smile' },
  { bg:'#C9C6E8', fur:'#9B95CE', eye:'#302C44', mood:'wink'  },
  { bg:'#F2D7A8', fur:'#D9A55E', eye:'#3A2A14', mood:'grin'  }
]
function presetId(a){
  const s=String(a||'')
  if(s.length===2 && s.charAt(0)==='p'){
    const n=s.charCodeAt(1)-48
    if(n>=0&&n<PRESETS.length) return n
  }
  return -1
}
function drawPreset(id,x,y,s){
  const p=PRESETS[id]||PRESETS[0]
  const cx=x+s/2, cy=y+s/2, r=s/2
  ctx.save()
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fillStyle=p.bg; ctx.fill()
  ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.clip()
  ctx.fillStyle=p.fur
  ctx.beginPath(); ctx.moveTo(cx-r*.68,cy-r*.24); ctx.lineTo(cx-r*.46,cy-r*.92); ctx.lineTo(cx-r*.12,cy-r*.46); ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.moveTo(cx+r*.68,cy-r*.24); ctx.lineTo(cx+r*.46,cy-r*.92); ctx.lineTo(cx+r*.12,cy-r*.46); ctx.closePath(); ctx.fill()
  ctx.beginPath(); oval(cx,cy+r*.16,r*.66,r*.58); ctx.fill()
  ctx.strokeStyle=p.eye; ctx.fillStyle=p.eye; ctx.lineWidth=Math.max(1.2,s*.045); ctx.lineCap='round'
  const ey=cy+r*.02, ex=r*.30
  for(let d=-1;d<=1;d+=2){
    if(p.mood==='wink'&&d>0){
      ctx.beginPath(); ctx.moveTo(cx+ex-s*.09,ey); ctx.quadraticCurveTo(cx+ex,ey+s*.09,cx+ex+s*.09,ey); ctx.stroke()
    }else{
      ctx.beginPath(); ctx.arc(cx+d*ex,ey,Math.max(1.3,s*.075),0,Math.PI*2); ctx.fill()
    }
  }
  ctx.beginPath(); ctx.moveTo(cx,cy+r*.26); ctx.lineTo(cx-r*.075,cy+r*.17); ctx.lineTo(cx+r*.075,cy+r*.17); ctx.closePath()
  ctx.fillStyle='#C0503C'; ctx.fill()
  ctx.beginPath()
  if(p.mood==='grin'){ ctx.moveTo(cx-r*.16,cy+r*.34); ctx.quadraticCurveTo(cx,cy+r*.60,cx+r*.16,cy+r*.34); ctx.stroke() }
  else{ ctx.moveTo(cx-r*.10,cy+r*.36); ctx.quadraticCurveTo(cx,cy+r*.46,cx+r*.10,cy+r*.36); ctx.stroke() }
  ctx.restore()
  ctx.beginPath(); ctx.arc(cx,cy,r-1,0,Math.PI*2); ctx.lineWidth=1.8; ctx.strokeStyle='rgba(36,28,24,.30)'; ctx.stroke()
  ctx.restore()
}

function drawAvatar(p, x, y, s) {
  const cx = x + s / 2, cy = y + s / 2
  /* 头像优先级：meta.av（https 微信头像 / 内置预设 p0~p7）→ avatarUrl → 昵称首字。
     以前只认 avatarUrl，而微信 2022 之后给的是灰头像或空串，自己那行又只认预设，
     预设头像下架后两边都只剩首字，好友榜就"全是没有头像的圆"。 */
  const avStr = String(p.av || '')
  const pid = presetId(avStr)
  if (pid >= 0) { drawPreset(pid, x, y, s); return }
  const url = /^https?:\/\//i.test(avStr) ? avStr : String(p.avatar || '')

  ctx.beginPath(); ctx.arc(cx, cy, s / 2, 0, Math.PI * 2)
  ctx.fillStyle = p.self ? '#F6D8C2' : '#E8DDC8'; ctx.fill()

  const img = url ? getAvatar(url) : null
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

/* 主域拿不到真实微信头像（小游戏 createUserInfoButton 只返回匿名数据），
   但开放数据域里 wx.getUserInfo 还能拿到：取到后把头像画到画布左上角，
   并在右下角点一颗品红标记点，主域按标记判断"画好了"，再抓图落地。 */
function grabSelfAvatar(size) {
  if (typeof wx.getUserInfo !== 'function') return
  wx.getUserInfo({
    openIdList: ['selfOpenId'],
    lang: 'zh_CN',
    success: function (res) {
      const list = (res && res.data) || []
      let u = null
      for (let i = 0; i < list.length; i++) {
        if (list[i] && list[i].avatarUrl) { u = list[i]; break }
      }
      if (!u) return
      const img = wx.createImage()
      img.onload = function () {
        try {
          ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
          ctx.clearRect(0, 0, size, size)
          const iw = img.width || size, ih = img.height || size
          const s = Math.min(iw, ih)
          ctx.drawImage(img, (iw - s) / 2, (ih - s) / 2, s, s, 0, 0, size, size)
          ctx.fillStyle = '#FF00FF'
          ctx.fillRect(size - 4, size - 4, 4, 4)
        } catch (e) {}
      }
      img.src = u.avatarUrl
    },
    fail: function () {}
  })
}

function getAvatar(url) {
  if (!url) return null
  const hit = avatars[url]
  /* 这里曾经写成 hit===undefined 也算"已放弃"，而 undefined 恰恰是"从没请求过"，
     于是第一帧就判定不可用、后面永远不再发起加载——好友榜所有人（包括自己）
     都只剩昵称首字。现在只有明确的 'loading' 和失败的 null 才算不可用。 */
  if (hit === 'loading' || hit === null) return null
  if (hit) return hit
  avatars[url] = 'loading'
  const img = wx.createImage()
  let tries = 0
  img.onload = function () { avatars[url] = img; draw() }
  /* 微信头像域名偶尔第一次会失败（弱网/域名白名单刚生效），
     直接判死就会永远只剩首字，所以静默重试两次再放弃。 */
  img.onerror = function (ev) {
    tries++
    if (tries < 3) { setTimeout(function () { try { img.src = url } catch (e) {} }, 700 * tries); return }
    avatars[url] = null
  }
  /* 挂住不回调的情况（弱网/被限流）也要有出路：4 秒还没回来就允许重试一次 */
  setTimeout(function () { if (avatars[url] === 'loading' && tries === 0) { try { img.src = url } catch (e) {} } }, 4000)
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
