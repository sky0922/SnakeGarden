// 各提示音的起迄頻率（赫茲）與長度（秒）。
const soundEffects = {
    eat: {wave:'sine', from:540, to:980, duration:0.09},
    wall: {wave:'sine', from:185, to:70, duration:0.12},
    danger: {wave:'triangle', from:410, to:125, duration:0.22}
}
let soundContext
let soundEnabled=true

// 在使用者操作時啟用音訊，瀏覽器限制播放時仍可正常遊玩。
async function enableSound(){
    if(!soundEnabled) return
    const AudioEngine=window.AudioContext || window.webkitAudioContext
    if(!AudioEngine) return
    try{
        soundContext ??= new AudioEngine()
        if(soundContext.state==='suspended') await soundContext.resume()
    }catch{
        // 保留既有音訊環境，等待下一次操作重試。
    }
}

window.addEventListener('keydown',enableSound)
window.addEventListener('pointerdown',enableSound)
window.addEventListener('pointerup',enableSound)

// 用短暫淡入與淡出消除爆音，振盪器在提示結束後自動停止。
function playSound(name){
    const ctx=soundContext
    if(!soundEnabled || ctx?.state!=='running') return
    const effect=soundEffects[name]
    const tone=ctx.createOscillator()
    const volume=ctx.createGain()
    const start=ctx.currentTime
    const end=start+effect.duration
    tone.type=effect.wave
    tone.frequency.setValueAtTime(effect.from,start)
    tone.frequency.exponentialRampToValueAtTime(effect.to,end)
    volume.gain.setValueAtTime(0,start)
    volume.gain.linearRampToValueAtTime(0.12,start+0.005)
    volume.gain.exponentialRampToValueAtTime(0.0001,end)
    tone.connect(volume)
    volume.connect(ctx.destination)
    tone.start(start)
    tone.stop(end)
}
