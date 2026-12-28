const S = settings, W = S.width, H = S.height
const cells = Array.from({length:W*H}, (_,i)=>i)
const directions = [-W,1,W,-1]
const worlds = S.worlds.flatMap(world=>Array(world.count).fill(world))
let save = {coins:0, unlocked:1, skin:0, ranks:[1], looks:[]}
let warning = ''
try {
    Object.assign(save, JSON.parse(localStorage.getItem('snake-garden-v1')))
} catch { warning = 'readError' }
let g

// 擴充世界時，舊版已全破的存檔可直接進入下一關。
if(save.finished && save.unlocked<worlds.length){
    save.unlocked++
    save.finished=false
    persist()
}

// 保存外型與通關進度。
function persist(){
    try { localStorage.setItem('snake-garden-v1',JSON.stringify(save)) }
    catch { warning = 'saveError' }
}

// 各角色分開記住外型索引，舊存檔預設使用最高已解鎖外型。
function wornTier(index){
    const rank=save.ranks[index] || 0
    const tier=save.looks[index]
    if(Number.isInteger(tier) && tier>=0 && tier<rank) return tier
    return Math.max(0,rank-1)
}

// 名稱、圖像和身體顏色取自穿戴外型，能力沿用該角色最高已解鎖星級。
function styleNow(){
    const stars=S.skins[save.skin].stars
    const appearance=stars[wornTier(save.skin)]
    const abilities=stars[save.ranks[save.skin]-1]
    return [...appearance.slice(0,3), ...abilities.slice(3)]
}

// 隨機取一個候選值。
function pick(list){
    return list[Math.floor(Math.random()*list.length)]
}

// 排除跨列、出界及樹籬。
function neighbors(p){
    return directions.map(d=>p+d).filter(q=>q>=0 && q<W*H &&
        Math.abs(q%W-p%W)<=1 && !g.walls.has(q))
}

// 洪水填充確認所有道路連通。
function connected(){
    const seen = new Set([g.head])
    for(const p of seen) for(const q of neighbors(p)) seen.add(q)
    return seen.size + g.walls.size === cells.length
}

// 依世界抽選牆形，以格子座標旋轉，避免跨列。
const patterns = {
    short:[[0,0],[1,0],[2,0]],
    line:[[0,0],[1,0],[2,0],[3,0]],
    corner:[[0,0],[1,0],[1,1]],
    square:[[0,0],[1,0],[1,1],[0,1]],
    fork:[[0,0],[1,0],[2,0],[1,1]],
    zigzag:[[0,0],[1,0],[1,1],[2,1]]
}

// 旋轉或鏡射一組障礙，保留起點及所有格子的通路。
function placePattern(origin,shape){
    const swap=Math.random()<0.5
    const dx=shape==='short'?1:pick([-1,1])
    const dy=shape==='short'?1:pick([-1,1])
    for(const [a,b] of patterns[shape]){
        const x=origin%W+dx*(swap?b:a)
        const y=Math.floor(origin/W)+dy*(swap?a:b)
        if(x<0 || x>=W || y<0 || y>=H || g.walls.size>=g.wallCount) break
        const p=y*W+x
        if(g.trail.includes(p) || g.walls.has(p)) break
        if(Math.abs(x-g.head%W)<=3 && Math.abs(y-Math.floor(H/2))<=1) break
        g.walls.add(p)
        if(!connected()) g.walls.delete(p)
    }
}

// 前五個世界保留短牆，新世界混合各自的牆形。
function maze(){
    for(let attempt=0;attempt<300 && g.walls.size<g.wallCount;attempt++){
        placePattern(pick(cells),g.world.shapes?pick(g.world.shapes):'short')
    }
}

// 開局優先放不同水果，補充時保留多樣性，圖案不影響分數。
function objectSprite(kind){
    if(kind==='enemy'){
        const sprites=g.world.enemies
        const used=g.objects.filter(o=>o.kind==='enemy').length
        return g.phase==='ready' && used<sprites.length ? sprites[used] : pick(sprites)
    }
    if(kind!=='food') return S.items.find(item=>item.id===kind).icon
    const fruits=S.pickups.fruits
    const used=new Set(g.objects.filter(o=>o.kind==='food').map(o=>o.sprite))
    const unused=fruits.filter(index=>!used.has(index))
    if(unused.length && (g.phase==='ready' || used.size<fruits.length-1)) return pick(unused)
    return pick(fruits)
}

// 安排物件，黃金時刻到期補充時避開蛇頭即將踏入的格子。
function spawn(kind,avoid=null){
    const occupied = new Set([...g.trail,...g.objects.map(o=>o.p)])
    if(avoid!==null) occupied.add(avoid)
    const free = cells.filter(p=>!occupied.has(p) && !g.walls.has(p) &&
        (kind!=='enemy'||Math.abs(p%W-g.head%W)+Math.abs(Math.floor(p/W)-Math.floor(g.head/W))>3))
    if(!free.length) return
    const units = kind==='enemy'?S.enemyUnits:S.foodUnits
    g.objects.push({kind,p:pick(free),value:Math.ceil(pick(units)*g.unit),sprite:objectSprite(kind),
        sheet:S.items.find(item=>item.id===kind)?.sheet})
}

// 以百分點提高指定寶物的出現機率，最高為 100%。
function treasureChance(item){
    const extra=item.lucky ? ability('luck') : 0
    return Math.min(1,((item.chance ?? 1)*100+extra)/100)
}

// 每局只抽一次，出發前換裝或升星沿用原抽籤值。
function syncTreasures(){
    if(g.phase!=='ready') return
    for(const [item,roll] of g.treasureRolls){
        const existing=g.objects.findIndex(o=>o.kind===item.id)
        if(roll<treasureChance(item)){
            if(existing<0) spawn(item.id)
        }else if(existing>=0){
            g.objects.splice(existing,1)
        }
    }
}

// 建立新局，等待第一次操作才開始。
function start(level){
    const head = Math.floor(W*H/2)
    const world=worlds[level-1]
    const local=level-1-worlds.indexOf(world)
    const unit = S.goalFactor**local
    const defaults=[22+Math.min(36,level*4),2+Math.min(level,12),S.speedMs-8*(level-1),0]
    const [wallCount,enemyCount,speed,chase]=world.stages?.[local] ?? defaults
    const outfit=styleNow()
    g = {coinMultiplier:1,earned:0,level,head,unit,world,local,wallCount,chase,outfit,goal:S.initialGoal*unit,score:outfit[3]*unit,
        trail:[head,head-1,head-2,head-3,head-4],walls:new Set(),objects:[],
        collectedCoins:0, goldValue:0, pendingDrops:[], treasureRolls:new Map(),
        rebirthUsed:false, hatchRemaining:0,
        phase:'ready',dir:0,next:0,turns:[],travel:0,glowTime:0,elapsed:0,tick:0,effects:{},ms:Math.max(S.minMs,speed)}
    maze()
    for(let i=0;i<S.foodCount;i++) spawn('food')
    for(let i=0;i<enemyCount;i++) spawn('enemy')
    // 每局僅在建立地圖時抽一次，未指定機率的道具必定出現。
    for(const item of S.items){
        if(level<item.level) continue
        if(item.chance===undefined) spawn(item.id)
        else g.treasureRolls.set(item,Math.random())
    }
    syncTreasures()
}

// 依分數換算身長，保留小數讓尾巴逐步伸長。
function lengthNow(){
    return g.score/(S.lengthUnit*g.unit)
}

// 只轉換水果和敵人，沿用原物件記錄位置、圖案及分數。
function isGoldCoin(o){
    return g.effects.goldRush>0 && (o.kind==='food' || o.kind==='enemy')
}

// 到期時補回撿走的種類，未撿走的物件直接在原位恢復。
function restoreGoldDrops(){
    g.effects.goldRush=0
    for(const kind of g.pendingDrops) spawn(kind,g.head+g.travel)
    g.pendingDrops.length=0
}

// 金幣先於一般碰撞處理，避免無敵加分、受傷或消耗護盾。
function eat(o){
    if(g.phase==='won' || g.phase==='lost' || g.hatchRemaining) return
    const index=g.objects.indexOf(o)
    if(index>=0) g.objects.splice(index,1)
    if(isGoldCoin(o)){
        if(index<0) return
        playSound('eat')
        g.collectedCoins++
        g.pendingDrops.push(o.kind)
        return
    }
    applyPickup(o)
    if(g.score<=0) tryRebirth()
    if(g.score<=0){
        g.phase='lost'
    }else if(g.score>=g.goal){
        g.phase='won'
        if(g.level===worlds.length) save.finished=true
        save.unlocked=Math.max(save.unlocked,Math.min(worlds.length,g.level+1))
    }else{
        if(!S.items.find(item=>item.id===o.kind)?.once) spawn(o.kind)
        return
    }
    const base=g.phase==='won' ? S.reward : S.lossReward
    g.earned=(base+g.collectedCoins*g.goldValue)*g.coinMultiplier
    save.coins+=g.earned
    persist()
}

// 接受四向指令，允許在死巷回頭。
function steer(d){
    if(g.phase==='ready'){
        g.phase='play'
        const protection=ability('startShield')*1000
        if(protection){
            g.effects.star=protection
            g.effects.opening=protection
        }
    }
    if(g.phase!=='play') return
    if(!g.travel){
        g.elapsed=0
        g.next=d
        planMove()
    }else if(d!==(g.turns.at(-1)??g.next) && g.turns.length<2){
        g.turns.push(d)
    }
}

// 鎖定這一格的方向，遇到樹籬就沿原路前進並等待轉彎。
function planMove(){
    const ways=neighbors(g.head)
    if(g.turns.length) g.next=g.turns.shift()
    g.travel=ways.includes(g.head+g.next)?g.next:g.dir
    if(!ways.includes(g.head+g.travel)){
        g.travel=0
        // 停在原地時每格仍會重新規劃，避免同方向連續發聲。
        if(g.next && g.blockedDirection!==g.next) playSound('wall')
        g.blockedDirection=g.next
    }else{
        g.blockedDirection=0
    }
}

// 推進一步，撞牆停住，身體可以交疊。
function step(){
    if(g.phase!=='play' || g.hatchRemaining) return
    const wasGold=g.effects.goldRush>0
    for(const key in g.effects) g.effects[key]=Math.max(0,g.effects[key]-g.ms)
    if(wasGold && !g.effects.goldRush) restoreGoldDrops()
    const ways=neighbors(g.head)
    g.dir=g.travel
    if(ways.includes(g.head+g.dir)){
        g.head+=g.dir
        g.trail.unshift(g.head)
        g.trail.length=Math.min(g.trail.length,Math.ceil(g.goal/(S.lengthUnit*g.unit)))
        const hit=g.objects.find(o=>o.p===g.head)
        if(hit) eat(hit)
    }
    if(g.phase!=='play') return
    g.trail.length=Math.min(g.trail.length,Math.max(1,Math.ceil(lengthNow())))
    if(g.hatchRemaining || ++g.tick%(g.level<4?3:2) || g.effects.ice || g.effects.goldRush) return
    for(const o of [...g.objects]){
        if(o.kind!=='enemy') continue
        const free=neighbors(o.p).filter(p=>!g.objects.some(x=>x.p===p) &&
            (p===g.head || !g.trail.includes(p)))
        o.previous=o.p
        const closer=free.filter(p=>distanceToHead(p)<distanceToHead(o.p))
        o.p=pick(closer.length && Math.random()<g.chase ? closer : free)??o.p
        if(o.p===g.head){
            eat(o)
            break
        }
    }
}



// 計算敵人到玩家的曼哈頓距離，追蹤時仍須遵守迷宮通路。
function distanceToHead(p){
    return Math.abs(p%W-g.head%W)+Math.abs(Math.floor(p/W)-Math.floor(g.head/W))
}


