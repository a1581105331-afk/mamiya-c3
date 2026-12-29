// The car uses 1/4-size angular coordinates. Wool uses a 1:1 crop (1280,740).
// The outlines only define visibility. The colour in every ray comes from
// the original exposure. A premultiplied background pyramid lets us
// extrapolate the small occluded strip visible to a displaced pupil.
const outlines={
 4:`M233 374 L236 351 253 332 274 328 335 288
    Q366 271 447 271 Q500 274 534 289
    L569 316 586 317 645 327 Q661 330 659 348
    L658 363 662 365 661 370 654 370
    Q652 411 625 410 L477 435 468 439
    C461 481 404 500 381 449
    L318 448 280 429 238 402 233 385 Z`,
 8:`M178 793 L176 751 Q142 697 144 625 Q144 565 171 527
    L140 482 144 455 128 430 129 348 134 325 122 321 130 310
    Q94 266 144 232 L146 194 116 114
    Q103 115 104 101 Q104 91 113 91 Q130 90 124 111 L151 190
    C158 169 186 158 207 163 L232 179 254 177 248 83
    C238 78 242 60 252 61 Q267 61 257 82 L264 175
    L306 170 357 174
    Q452 183 505 248 L518 282 729 286 737 299 762 311
    Q820 300 852 343 Q890 312 920 337
    Q949 363 942 452 L990 503 Q1019 573 945 599
    L944 769 956 778 956 789 504 913 157 817 157 800 Z`
}
export function hasPlanes(i){return i in outlines}
export function farField(image,index){
 const c=document.createElement('canvas')
 c.width=1760;c.height=1216
 const g=c.getContext('2d',{willReadFrequently:true})
 g.drawImage(image,0,0,c.width,c.height)
 g.globalCompositeOperation='destination-out'
 if(index===8)g.setTransform(.5,0,0,.5,640,370)
 else g.scale(2,2)
 const shape=new Path2D(outlines[index])
 g.fill(shape)
 g.lineWidth=index===4?.8:1.6
 g.lineJoin='round';g.stroke(shape)
 const rgba=g.getImageData(0,0,c.width,c.height).data
 const mask=new Uint8Array(c.width*c.height)
 for(let i=0;i<mask.length;i++)mask[i]=255-rgba[4*i+3]
 // Exclude edge pixels from the extrapolation. Otherwise fine strands or
 // the chrome bumper can recur as sharp lines in the defocused subject.
 g.lineWidth=index===4?4.5:16
 g.stroke(shape)
 return {mask,c}
}
