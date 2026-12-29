const {chromium}=require('playwright'),fs=require('fs');
(async()=>{let b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage();
let urls=[0,1,2,3,4].map(i=>'data:image/webp;base64,'+fs.readFileSync('public/media/'+i+'.webp').toString('base64'))
let out=await p.evaluate(async urls=>{
let images=await Promise.all(urls.map(async u=>{let i=new Image;i.src=u;await i.decode();return i}))
return Promise.all(images.map(async(im,i)=>{
let c=document.createElement('canvas');c.width=432;c.height=768;let ctx=c.getContext('2d'),chunks=[],m=new MediaRecorder(c.captureStream(20),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:700000})
let end=new Promise(resolve=>{m.ondataavailable=e=>chunks.push(e.data);m.onstop=()=>{let r=new FileReader;r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob(chunks))}})
m.start()
for(let f=0;f<105;f++){let t=f/104;let scale=768/im.height*(1+.2*t),W=im.width*scale,H=im.height*scale
ctx.drawImage(im,(432-W)*(.32+t*.32),(768-H)/2,W,H)
let grad=ctx.createLinearGradient(0,490,0,768);grad.addColorStop(0,'#102e4100');grad.addColorStop(1,'#102e41');ctx.fillStyle=grad;ctx.fillRect(0,490,432,278)
ctx.fillStyle='#f5bf91';ctx.fillRect(388-100*Math.min(t*3,1),590,100*Math.min(1,t*3),4)
ctx.font='bold 30px Tahoma';ctx.textAlign='right';ctx.fillStyle='white';ctx.fillText(['لعاب فیروزه‌ای','عسل گون','بافت حصیر','شال پنبه‌ای','از دستِ سازنده'][i],390,654)
ctx.font='20px Tahoma';ctx.fillText('دست‌آورد  /  معرفی محصول',390,708)
await new Promise(r=>setTimeout(r,50))}
m.stop();return end}))},urls)
out.forEach((v,i)=>fs.writeFileSync('public/media/clip'+i+'.webm',Buffer.from(v,'base64')))
await b.close()})().catch(e=>{console.error(e);process.exit(1)})
