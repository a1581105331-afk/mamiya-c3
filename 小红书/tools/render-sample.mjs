// Project the original log-radiance environment through the C3's standard
// lens into a neutral, display-referred test exposure. No reversal stock,
// corner attenuation, or emulsion grain has been applied at this point.
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../../assets/field/',import.meta.url))
const fields=['pier-east','pier-west','bay-blue','bay-gold','street','pond','arcade','pier-night','wool']
const horizon=[-32,-32,-32,-32,300,-32,-306,-332,262]
const gain=[1,1.3,1.18,1.22,1.12,1.04,1.22,1.36,1.24]
export function projectField(name='street',side=960){
  const id=fields.indexOf(name)
  assert.ok(id>=0)
  const ppm=execFileSync('dwebp',[resolve(root,name+'.webp'),'-quiet','-ppm','-o','-'],{maxBuffer:36<<20})
  const head=ppm.subarray(0,80).toString('ascii').match(/^P6\s+3520\s+2432\s+255\s/)[0]
  const source=ppm.subarray(head.length),stride=3520*3
  assert.equal(source.length,stride*2432)
  const rgb=Buffer.alloc(3*side*side)
  const focal=2607.59459,pitch=Math.atan(-horizon[id]/focal)+(id===7?.063:0)
  const x0=(id===4?.506:.5)*3520,y0=1216-horizon[id]
  const co=Math.cos(pitch),si=Math.sin(pitch)
  const flux=Float32Array.from({length:256},(_,j)=>2**((j-120)/16))
  const scale=56/80/side
  for(let y=0,i=0;y<side;y++){
    const v=(side/2-y-.5)*scale,vy=co*v+si,vz=co-si*v
    for(let x=0;x<side;x++){
      const u=(x+.5-side/2)*scale
      const px=x0+focal*Math.atan2(u,vz)-.5,py=y0-focal*Math.atan2(vy,Math.sqrt(u*u+vz*vz))-.5
      const dx=px%1,dy=py%1,j=(px|0)*3+(py|0)*stride
      for(let c=0;c<3;c++){
        const k=j+c
        const a=flux[source[k]]*(1-dx)+dx*flux[source[k+3]]
        const b=flux[source[k+stride]]*(1-dx)+dx*flux[source[k+stride+3]]
        const exposure=((1-dy)*a+dy*b)*gain[id]
        // Simple fixed reference display curve. Preserve highlights in
        // the ISP-like source, with a neutral 18% patch near code 118.
        const t=exposure/(exposure+4.55)
        rgb[i++]=Math.round(255*(t<=.0031308?12.92*t:1.055*t**(1/2.4)-.055))
      }
    }
  }
  return Buffer.concat([Buffer.from('P6\n'+side+' '+side+'\n255\n'),rgb])
}

if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const ppm=projectField()
  const data=execFileSync('cwebp',['-quiet','-q','83','-m','6','-sharp_yuv','-o','-','--','-'],{input:ppm,maxBuffer:1<<20})
  assert.ok(data.length<100*1024)
  writeFileSync(new URL('../src/street.webp',import.meta.url),data)
  console.log('Unprocessed 80 mm test scene',data.length)
}
