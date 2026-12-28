const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
const atlas=new Image()
atlas.src='images/atlas.png'
const size=68
canvas.width=W*size
canvas.height=H*size

const evolutions=new Image()
const phoenix=new Image()
const unicorn=new Image()
// 圖集載入完畢時補畫已開啟的工坊及當局角色。
function refreshOutfits(){
    if(!g) return
    renderIfVisible()
    if(pageActive() && modal.open && modal.classList.contains('store')) drawShop()
}
evolutions.onload=refreshOutfits
phoenix.onload=refreshOutfits
unicorn.onload=refreshOutfits
evolutions.src='images/evolutions.png'
phoenix.src='images/phoenix.svg'
unicorn.src='images/unicorn.svg'

// 原圖集編號保持不變，鳳凰與獨角獸各使用五格橫排圖集。
function sprite(c,index,x,y,width){
    if(index>=17 && index<=26){
        const sheet=index<22 ? phoenix : unicorn
        if(!sheet.naturalWidth) return
        const side=sheet.naturalHeight
        const col=(index-17)%5
        c.drawImage(sheet,col*side,0,side,side,x-width/2,y-width/2,width,width)
        return
    }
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
    if(g.hatchRemaining) return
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
        if(isGoldCoin(o)){
            drawGoldCoin(o,X(p),Y(p))
        }else if(o.kind==='crownCoin'){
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

// 以交錯的焰尖包住蛋殼，外層紅橙、內層金黃。
function drawHatchFlames(time){
    for(let i=-2;i<=2;i++){
        const x=i*13
        const sway=Math.sin(time*17+i*2)
        const height=76-Math.abs(i)*13+9*sway
        ctx.save()
        ctx.translate(x,22)
        for(const color of ['#ff5824','#ffdf45']){
            ctx.fillStyle=color
            ctx.beginPath()
            ctx.moveTo(-13,0)
            ctx.bezierCurveTo(-26,-25,5,-height+24,sway*12,-height)
            ctx.bezierCurveTo(4,-height+27,25,-22,13,0)
            ctx.quadraticCurveTo(0,15,-13,0)
            ctx.fill()
            ctx.scale(0.63,0.72)
        }
        ctx.restore()
    }
}

// 後半段讓蛋殼輕晃並逐段露出裂紋。
function drawFlameEgg(time){
    ctx.save()
    ctx.rotate(Math.sin(time*42)*Math.max(0,time-0.25)*0.36)
    const shell=ctx.createRadialGradient(-9,-13,2,0,0,32)
    shell.addColorStop(0,'white')
    shell.addColorStop(0.6,'#fff5ad')
    shell.addColorStop(1,'#ffb321')
    ctx.fillStyle=shell
    ctx.strokeStyle='#a43814'
    ctx.lineWidth=3
    ctx.beginPath()
    ctx.moveTo(0,-32)
    ctx.bezierCurveTo(21,-32,43,31,0,31)
    ctx.bezierCurveTo(-43,31,-21,-32,0,-32)
    ctx.fill()
    ctx.stroke()
    glint(-6,9,8,'#e77b0a')
    if(time>0.4){
        ctx.strokeStyle='#a43814'
        ctx.lineWidth=3
        ctx.beginPath()
        ctx.moveTo(1,-31)
        ctx.lineTo(-5,-18)
        ctx.lineTo(6,-12)
        if(time>0.52) ctx.lineTo(1,0)
        if(time>0.61) ctx.lineTo(15,8)
        ctx.stroke()
    }
    ctx.restore()
}

// 孵化時固定在碰撞位置，破殼後星火向外散開並顯示穿戴中的造型。
function drawRebirth(x,y,index,width){
    const time=reducedMotion.matches ? 0 : 1-g.hatchRemaining/S.player.hatchMs
    const burst=Math.max(0,(time-0.68)/0.32)
    ctx.save()
    ctx.translate(x,y)
    ctx.drawImage(auraTexture('#ff8520'),-62,-62,124,124)
    ctx.globalAlpha=1-burst
    drawHatchFlames(time)
    if(!burst){
        drawFlameEgg(time)
    }else{
        for(let i=0;i<10;i++){
            const angle=i*Math.PI/5
            const r=24+burst*53
            glint(r*Math.cos(angle),r*Math.sin(angle),8-5*burst,'#ff8b13')
        }
        ctx.globalAlpha=1
        const scale=1-0.55*(1-burst)**3+0.14*Math.sin(Math.PI*burst)
        sprite(ctx,index,0,0,width*scale)
    }
    ctx.restore()
}

// 使用圖案中心對齊蛇身，保持原始長寬比例，碰撞仍依格子判定。
function drawPlayer(progress){
    const index=g.outfit[1]
    const width=S.player.headSize
    const radius=width/2
    const next=g.head+g.travel
    const x=fitCenter(X(g.head)+(X(next)-X(g.head))*progress,radius,canvas.width)
    const y=fitCenter(Y(g.head)+(Y(next)-Y(g.head))*progress,radius,canvas.height)
    if(g.hatchRemaining){
        drawRebirth(x,y,index,width)
        return
    }
    const shift=(S.player.centerOffsets[index]??0)*width/(atlas.naturalWidth/3 || 1)
    if(g.effects.star){
        drawStarGlow(x,y,radius,0)
        box(x-radius,y-radius,width,width,radius,'#ffdc49')
    }
    sprite(ctx,index,x,y-shift,width)
    drawPlayerScore(x,y,radius)
}
