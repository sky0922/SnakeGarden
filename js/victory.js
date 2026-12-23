const stage=document.getElementById('victory')
const stagePen=stage.getContext('2d')
let victoryFrame=0

// 關閉或切換視窗時清除動畫，不影響計分與下一局。
function stopVictory(){
    cancelAnimationFrame(victoryFrame)
    modal.classList.remove('celebrating')
    stage.hidden=true
}

// 每片彩帶固定初速、旋轉和飄動幅度，讓不同更新率的裝置維持相同節奏。
function ribbon(){
    return {
        x:Math.random()*840, delay:Math.random()*S.victory.duration,
        speed:120+Math.random()*110, phase:Math.random()*6.28,
        color:pick(S.victory.colors)
    }
}

// 以重力加速落下，同時擺動並翻轉紙片。
function drawRibbons(c,pieces,time){
    for(const piece of pieces){
        const age=time-piece.delay
        const y=age*piece.speed+60*age*age-15
        if(age<0 || y>420) continue
        c.save()
        c.translate(piece.x+38*Math.sin(age*4+piece.phase),y)
        c.rotate(piece.phase+age*3)
        c.scale(1,0.25+0.75*Math.abs(Math.cos(age*6+piece.phase)))
        c.fillStyle=piece.color
        c.fillRect(-6,-14,12,28)
        c.restore()
    }
}

// 煙火粒子向外擴散後逐漸下墜，拖尾隨時間淡出。
function burst(c,x,y,age,color){
    if(age<0 || age>1.2) return
    c.save()
    c.globalAlpha=Math.min(1,(1.2-age)*1.8)
    c.lineCap='round'
    for(let i=0;i<32;i++){
        const angle=i*Math.PI/16
        const distance=(i%2?90:146)*(1-Math.exp(-3*age))
        c.save()
        c.translate(x,y+54*age*age)
        c.rotate(angle)
        c.strokeStyle=i%2?color:'#fff5be'
        c.lineWidth=i%2?5:4
        c.beginPath()
        c.moveTo(distance*0.68,0)
        c.lineTo(distance,0)
        c.stroke()
        c.fillStyle='white'
        c.beginPath()
        c.arc(distance,0,4,0,Math.PI*2)
        c.fill()
        c.restore()
    }
    c.restore()
}

// 蛇身逐節跟著拍子彈跳，使用通關當下的圖案與身體配色。
function dance(c,outfit,time){
    const beat=time*Math.PI*10/S.victory.duration
    const bounce=Math.abs(Math.sin(beat))
    const sway=Math.sin(beat)
    const x=420+45*sway
    const y=193-60*bounce
    c.save()
    c.translate(0,360*Math.max(0,1-time/0.3)**2)
    c.fillStyle='#27174333'
    c.beginPath()
    c.ellipse(420,353,143-25*bounce,17,0,0,Math.PI*2)
    c.fill()
    for(let i=5;i>0;i--){
        const f=i/5
        const px=x+(135+28*sway)*f*f
        const py=y+(334-y)*Math.sin(f*Math.PI/2)-10*Math.sin(beat-i)*f
        c.beginPath()
        c.arc(px,py,61-7*i,0,Math.PI*2)
        c.fillStyle=outfit[2]
        c.fill()
        c.lineWidth=5
        c.strokeStyle='#354554'
        c.stroke()
        c.fillStyle='#ffffff8c'
        c.beginPath()
        c.arc(px-9,py-13,6,0,Math.PI*2)
        c.fill()
    }
    c.save()
    c.translate(x,y)
    c.rotate(sway*0.25)
    const offset=(S.player.centerOffsets[outfit[1]]??0)*240/418
    sprite(c,outfit[1],0,-offset,240)
    c.restore()
    c.restore()
}

// 每局只啟動一次。系統偏好減少動態時改為靜態賀圖。
function celebrate(){
    const outfit=g.outfit
    const special=g.level%S.victory.every===0
    const pieces=Array.from({length:S.victory.pieces},ribbon)
    const startTime=performance.now()
    stage.hidden=false
    stage.classList.toggle('milestone',special)
    modal.classList.add('celebrating')

    // 結束時保留角色與彩帶定格，下一關按鈕從頭到尾都可操作。
    function frame(now){
        const elapsed=(now-startTime)/1000
        const done=reducedMotion.matches || elapsed>=S.victory.duration
        const time=done?S.victory.duration:elapsed
        stagePen.clearRect(0,0,840,400)
        if(special){
            burst(stagePen,160,135,time-0.23,'#ff84ab')
            burst(stagePen,690,145,time-0.74,'#61fcfa')
            burst(stagePen,183,138,time-1.09,'#ffcc46')
            burst(stagePen,655,122,time-1.96,'#ff83df')
            burst(stagePen,690,140,time-S.victory.duration+0.61,'#ff92c4')
            burst(stagePen,142,161,time-S.victory.duration+0.4,'#63eaff')
        }
        drawRibbons(stagePen,pieces,time)
        dance(stagePen,outfit,time)
        if(!done) victoryFrame=requestAnimationFrame(frame)
    }
    frame(startTime)
}
