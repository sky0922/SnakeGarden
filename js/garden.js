const WORLD_CACHE_LIMIT=3
const worldSheets = new Map()
const groundLayer = document.createElement('canvas')
let cachedMaze = null
let latestWorld = null

// 只保留目前世界及最近使用的兩張圖集，其他交還給瀏覽器回收。
function trimWorldSheets(newest){
    while(worldSheets.size>WORLD_CACHE_LIMIT){
        const oldest=[...worldSheets.keys()].find(world=>world!==g?.world && world!==newest)
        if(!oldest) break
        const sheet=worldSheets.get(oldest)
        worldSheets.delete(oldest)
        sheet.onload=null
        sheet.onerror=null
        sheet.removeAttribute('src')
    }
}

// 只有目前關卡的素材完成載入才使背景快取失效。
function gardenReady(world,sheet){
    if(worldSheets.get(world)!==sheet || g?.world!==world) return
    cachedMaze=null
    renderIfVisible()
}

// 進入遊戲才載入圖集；重新使用時更新 LRU 順序。
function worldSheet(world){
    if(worldSheets.has(world)){
        const sheet=worldSheets.get(world)
        if(latestWorld!==world){
            worldSheets.delete(world)
            worldSheets.set(world,sheet)
            latestWorld=world
        }
        return sheet
    }
    const sheet=new Image()
    worldSheets.set(world,sheet)
    latestWorld=world
    sheet.onload=()=>gardenReady(world,sheet)
    sheet.src=world.image ?? S.garden.image
    trimWorldSheets(world)
    return sheet
}

// 依關卡的配色挑選地景，讓相鄰樹木或石塊偶爾聚成小群。
function chooseGardenTiles(){
    const palettes = g.world.palettes ?? S.garden.palettes
    const palette = palettes[g.local%palettes.length]
    const tiles = new Map()
    for(const p of cells){
        if(g.walls.has(p)){
            const adjacent = [p-W]
            if(p%W) adjacent.push(p-1)
            const near = adjacent.find(q=>g.walls.has(q))
            const repeat = near!==undefined && Math.random()<0.32
            tiles.set(p,repeat?tiles.get(near):pick(palette.walls))
        }else if(Math.random()<(g.world.density ?? S.garden.density)){
            tiles.set(p,pick(palette.ground))
        }
    }
    return tiles
}

// 大圖代表阻擋，小花草偏離格心，避免與可吃的物件混淆。
function paintTile(c,index,x,y,blocked,actorSize=0){
    if(blocked){
        c.fillStyle=g.world.shadow ?? '#40865842'
        c.beginPath()
        c.ellipse(x,y+19,29,11,0,0,Math.PI*2)
        c.fill()
    }
    const gardenSheet=worldSheet(g.world)
    if(!gardenSheet.naturalWidth){
        if(blocked){
            c.fillStyle='#57986b'
            c.fillRect(x-25,y-25,50,50)
        }
        return
    }
    const {columns,rows}=g.world.image ? g.world : S.garden
    // 部分圖集的底排角色和上方地景未對齊。
    const enemyColumns=index>=6 ? g.world.enemyColumns : undefined
    const xs=enemyColumns ?? columns ?? [0,1,2,3].map(i=>i*gardenSheet.width/3)
    // 糖果屋比同排糖果高，依圖集各欄的實際邊界裁切。
    const ys=g.world.rowsByColumn?.[index%3] ?? rows ?? [0,1,2,3].map(i=>i*gardenSheet.height/3)
    const col=index%3, row=Math.floor(index/3)
    const sx=xs[col], sy=ys[row]
    const sw=xs[col+1]-sx, sh=ys[row+1]-sy
    const width = actorSize || (blocked?68:pick([24,28,32]))
    if(!blocked && !actorSize){
        x+=pick([-14,14])
        y+=pick([-12,12])
        c.globalAlpha=0.66
    }
    const scale=width/Math.max(sw,sh)
    const left=x-sw*scale/2
    const top=y-sh*scale/2
    const split=g.world.enemySplit
    if(split && (index===6 || index===7)){
        // 上下兩段共用縮放比例與原點，避免把相鄰角色的邊緣畫進來。
        const upper=split.y-sy
        const offset=index===6 ? 0 : split.lowerEdge-sx
        const lowerWidth=index===6 ? split.lowerEdge-sx : sw-offset
        c.drawImage(gardenSheet,sx,sy,sw,upper,left,top,sw*scale,upper*scale)
        c.drawImage(gardenSheet,sx+offset,split.y,lowerWidth,sh-upper,
            left+offset*scale,top+upper*scale,lowerWidth*scale,(sh-upper)*scale)
    }else{
        c.drawImage(gardenSheet,sx,sy,sw,sh,left,top,sw*scale,sh*scale)
    }
    c.globalAlpha=1
}

// 用向下漸深的水色與斜射光束做出海面下的光線。
function oceanLight(c){
    const light=c.createLinearGradient(0,0,0,canvas.height)
    light.addColorStop(0,'#96ffeb80')
    light.addColorStop(1,'#1757bd85')
    c.fillStyle=light
    c.fillRect(0,0,canvas.width,canvas.height)
    c.fillStyle='#faffff16'
    for(let x=100;x<canvas.width+400;x+=330){
        c.beginPath()
        c.moveTo(x,0)
        c.lineTo(x+85,0)
        c.lineTo(x-210,canvas.height)
        c.lineTo(x-390,canvas.height)
        c.fill()
    }
}

// 疊上遠方星雲與細小星點，保持前景道具清晰。
function starField(c){
    for(const [x,y,color] of [[0.21,0.28,'#9752ee65'],[0.77,0.76,'#158ac06b']]){
        const haze=c.createRadialGradient(x*canvas.width,y*canvas.height,0,
            x*canvas.width,y*canvas.height,canvas.width*0.49)
        haze.addColorStop(0,color)
        haze.addColorStop(1,'#23245500')
        c.fillStyle=haze
        c.fillRect(0,0,canvas.width,canvas.height)
    }
    c.fillStyle='#eefaffab'
    for(let i=0;i<cells.length;i++){
        c.beginPath()
        c.arc(Math.random()*canvas.width,Math.random()*canvas.height,0.6+Math.random()*1.4,0,Math.PI*2)
        c.fill()
    }
}

// 每局只繪製一次背景，後續畫格直接使用快取。
function drawGarden(){
    if(cachedMaze!==g.walls){
        groundLayer.width=canvas.width
        groundLayer.height=canvas.height
        const c=groundLayer.getContext('2d')
        c.imageSmoothingQuality='high'
        const world=worlds[g.level-1]
        const tiles=chooseGardenTiles()
        for(const p of cells){
            const x=X(p), y=Y(p)
            c.fillStyle=world.grass[(p%W+Math.floor(p/W))%2]
            c.fillRect(x-size/2,y-size/2,size,size)
        }
        if(world.tint){
            const gradient=c.createLinearGradient(0,0,0,canvas.height)
            gradient.addColorStop(0,'transparent')
            gradient.addColorStop(1,world.tint)
            c.fillStyle=gradient
            c.fillRect(0,0,canvas.width,canvas.height)
        }
        if(world.name==='ocean') oceanLight(c)
        if(world.name==='space') starField(c)
        for(const [p,index] of tiles){
            paintTile(c,index,X(p),Y(p),g.walls.has(p))
        }
        cachedMaze=g.walls
    }
    ctx.drawImage(groundLayer,0,0)
}

