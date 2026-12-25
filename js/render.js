const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
const atlas=new Image()
atlas.src='images/atlas.png'
const size=68
canvas.width=W*size
canvas.height=H*size

const evolutions=new Image()
// 圖集載入完畢時補畫已開啟的工坊及當局角色。
evolutions.onload=()=>{
    if(!g) return
    renderIfVisible()
    if(pageActive() && modal.open && modal.classList.contains('store')) drawShop()
}
evolutions.src='images/evolutions.png'

// 原圖集編號保持不變，進化圖集接續使用 9 至 16。

function sprite(c,index,x,y,width){
    if(index>=9){
        if(!evolutions.naturalWidth) return
        const frame=index-9
        const side=evolutions.naturalWidth/4
        c.drawImage(evolutions,frame%4*side,Math.floor(frame/4)*side,side,side,
            x-width/2,y-width/2,width,width)
        return
    }
    if(!atlas.naturalWidth) return
    const n=atlas.width/3
    // 中排翅膀跨過圖格邊界，略過相鄰角色的殘影。
    const left = index===5 ? 11 : 0
    const right = index===3 ? 14 : 0
    c.drawImage(atlas,index%3*n+left,Math.floor(index/3)*n,n-left-right,n,
        x-width/2+left*width/n,y-width/2,width*(n-left-right)/n,width)
}

// 繪製圓角方塊。
function box(x,y,w,h,r,color){
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fill()
}

// 格子中央的橫座標。
function X(p){return (p%W+.5)*size}

// 格子中央的縱座標。
function Y(p){return (Math.floor(p/W)+.5)*size}

// 畫出數字及可吃提示，符號可避免單靠顏色辨識。
function badge(p,value,color){
    ctx.font='bold 21px system-ui'
    const w=Math.min(68,ctx.measureText(value).width+10)
    box(X(p)-w/2,Y(p)-34,w,24,11,color)
    ctx.fillStyle='white'
    ctx.fillText(value,X(p),Y(p)-22,w-6)
}

// 依移動進度平移畫布，繪製後還原。
function offset(from,to,progress){
    ctx.save()
    ctx.translate((X(to)-X(from))*progress,(Y(to)-Y(from))*progress)
}

// 共用道具柔光貼圖，讓金光從頭往尾傳遞。減少動態效果時保持固定亮度。
function drawStarGlow(x,y,radius,segment){
    const glow=S.player.starGlow
    const phase=(g.glowTime-segment*glow.delayMs)*2*Math.PI/glow.periodMs
    const pulse=reducedMotion.matches ? 0.6 : (1+Math.sin(phase))/2
    const spread=radius*(segment===0 ? 1.45 : 1.85)+6*pulse
    ctx.save()
    ctx.drawImage(auraTexture(glow.color),x-spread,y-spread,spread*2,spread*2)
    const ring=radius+Math.min(radius/2,3+2*pulse)
    box(x-ring,y-ring,2*ring,2*ring,ring,glow.rim)
    if(radius>12 && segment%3===0){
        glint(x+radius*0.74,y-radius*0.74,5+5*pulse,glow.color)
    }
    ctx.restore()
}

// 繪製固定地形與逐節跟隨的蛇身。
function terrain(progress){
    drawGarden()
    for(let i=g.trail.length-1;i>0;i--){
        const p=g.trail[i], r=S.player.bodySize/2*Math.min(1,Math.sqrt(lengthNow()-i))
        if(!(r>0)) continue
        offset(p,g.travel?g.trail[i-1]:p,progress)
        if(g.effects.star) drawStarGlow(X(p),Y(p),r,i)
        const outline=g.effects.star ? S.player.starGlow.color : '#286764'
        box(X(p)-r,Y(p)-r,2*r,2*r,r,outline)
        box(X(p)-r+3,Y(p)-r+2,2*r-6>0?2*r-6:1,Math.max(1,2*r-7),r,g.outfit[2])
        if(r>12) box(X(p)-13,Y(p)-16,14,9,5,'#ffffff99')
        ctx.restore()
    }
}

// 刷新角色與道具。
function render(){
    const progress=g.elapsed/g.ms
    terrain(progress)
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    for(const o of g.objects){
        const p=o.p
        if(o.kind==='crownCoin'){
            drawCrownCoin(o,X(p),Y(p))
        }else if(o.kind==='enemy'){
            offset(p,o.previous??p,1-progress)
            if(g.world.image) paintTile(ctx,o.sprite,X(p),Y(p)+10,false,52)
            else sprite(ctx,o.sprite,X(p),Y(p)+10,51)
            const safe=canEatEnemy(o.value)
            badge(p,(safe?'✓':'!')+o.value,safe?'#136678':'#ac365a')
            ctx.restore()
        }else{
            const food=o.kind==='food'
            const width=food?S.pickups.fruitSize:S.pickups.itemSize
            if(!food) drawAura(o,X(p),Y(p))
            drawPickup(ctx,o.sprite,X(p),Y(p)+(food?12:0),width,o.sheet)
            if(food) badge(p,'+'+o.value,'#38714a')
        }
    }
    drawPlayer(progress)
}

// 保留邊緣空間，避免圖像或數字超出畫布。
function fitCenter(value,half,limit){
    return Math.max(half,Math.min(value,limit-half))
}

// 分數獨立浮在頭頂，最上排改放下方，避開相鄰格的物件。
function drawPlayerScore(x,y,radius){
    ctx.font='bold '+S.player.scoreFont+'px system-ui'
    const width=Math.max(46,ctx.measureText(String(g.score)).width+20)
    const height=S.player.scoreFont+8
    const gap=radius+height/2+2
    const above=y-gap
    const below=y+gap
    const left=x-gap-width/2+height/2
    const right=x+gap+width/2-height/2
    const positions=[[x,above],[x,below],[left,y],[right,y]]
    let best=Infinity
    let point
    for(const [cx,cy] of positions){
        if(cy<height/2 || cy>canvas.height-height/2) continue
        if(cx!==x && (cx<width/2 || cx>canvas.width-width/2)) continue
        const px=fitCenter(cx,width/2+4,canvas.width)
        let conflicts=0
        for(const o of g.objects){
            if(Math.abs(X(o.p)-px)<width/2+29 && Math.abs(Y(o.p)-cy)<height/2+32) conflicts++
        }
        if(conflicts<best){
            best=conflicts
            point=[px,cy]
        }
        if(!best) break
    }
    const [cx,cy]=point
    box(cx-width/2,cy-height/2,width,height,height/2,'#fffdf1')
    box(cx-width/2+2,cy-height/2+2,width-4,height-4,height/2,'#51348e')
    ctx.fillStyle='white'
    ctx.fillText(String(g.score),cx,cy)
}

// 使用圖案中心對齊蛇身，保持原始長寬比例，碰撞仍依格子判定。
function drawPlayer(progress){
    const index=g.outfit[1]
    const width=S.player.headSize
    const radius=width/2
    const next=g.head+g.travel
    const x=fitCenter(X(g.head)+(X(next)-X(g.head))*progress,radius,canvas.width)
    const y=fitCenter(Y(g.head)+(Y(next)-Y(g.head))*progress,radius,canvas.height)
    const shift=(S.player.centerOffsets[index]??0)*width/(atlas.naturalWidth/3 || 1)
    if(g.effects.star){
        drawStarGlow(x,y,radius,0)
        box(x-radius,y-radius,width,width,radius,'#ffdc49')
    }
    sprite(ctx,index,x,y-shift,width)
    drawPlayerScore(x,y,radius)
}
