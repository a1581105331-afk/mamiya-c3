// Original Mamiya C3 Professional booklet, printed page numbers. Each step
// names one mechanical transition or a change of viewing position.
import {CameraC3} from '../camera/mechanics.mjs'
import {illumination,focusAt,releaseBlock} from '../film/e100.mjs'
import {parts} from './parts.mjs'
export const booklet='https://www.cameramanuals.org/mamiya_pdf/mamiya_c3.pdf'
const step=(view,id,page,title,copy,label,action,value,after)=>({view,id,page,title,copy,label,action,value,after})
const open=[
 step('rear',12,7,'把红点转到正上方','从机背看，找到上沿中间的后盖锁钮。确认机内没有未收好的胶卷，再旋转锁钮，使红点朝上。','转正红点','latch'),
 step('rear',12,7,'向右推开后盖','沿箭头向右推锁钮，扶住后盖，让它向下翻开。打开后盖时，摇柄旁的计数窗会归零。','右推锁钮','latch')
]
const advance=[
 step('crank',2,8,'展开卷片摇柄','拉出手柄，让摇臂离开收纳孔。接下来转动的是整支摇柄。','展开摇柄','advance'),
 step('crank',2,8,'顺时针过片','正对摇柄这一侧，顺时针摇到止点。计数窗跳到下一格时停下。','顺时针转到底','advance'),
 step('crank',2,8,'逆时针回转','把摇柄逆时针转回止点。回程只复位摇柄，胶片留在刚才的位置。','逆时针转到底','advance'),
 step('crank',2,8,'折回摇柄','将摇臂折回，手柄收入机身侧面的圆孔。下一张开始前，记得再给快门上弦。','折回摇柄','advance')
]
const pin=(title,id,copy)=>step('glass',id,1,title,copy,'下一步')
export const chapters=[
 {key:'start',name:'认识双反',summary:'分清两个镜头，打开腰平取景罩',initial:{},steps:[
  pin('上镜取景，下镜拍照',0,'从正面看，上方镜头把影像送到机顶的毛玻璃，下方镜头让胶片曝光。两枚镜头固定在同一块镜板上，一起调焦。'),
  step('hood',7,4,'从后沿掀起取景罩','从机身背面抬起顶盖的后沿。取景罩弹开后，低头从上方看进去，周围的黑色罩板能挡住杂光。','展开取景罩','hood'),
  step('ground',0,5,'熟悉左右反向的画面','透过毛玻璃看街角。画面上下正常，左右反向。刚开始可以先让主体留在中央，再慢慢调整构图。','看看调焦轮'),
  step('wheel',1,5,'转动任一侧的调焦轮','双手托住机身，转动下方的滚花轮。镜板向前伸出，焦点从无穷远移向近处。左右两个调焦轮相互联动。','向近处调焦','focus',focusAt(80,4180)),
  step('hood',8,4,'用放大镜确认焦点','轻按取景罩前板上的小窗盖，放大镜会弹起。眼睛靠近放大镜，观察中央的细节。','翻起放大镜','magnifier'),
  step('ground',0,4,'收起放大镜','看清主体后，按下放大镜，让它扣回原位。这样能再次看到完整的正方形画面。','收回放大镜','magnifier',null,'你已经会用腰平取景器了。接下来从下仓的空轴开始装卷。')
 ]},
 {key:'load',name:'装入胶卷',summary:'移空轴、穿背纸、对红点，摇到第 1 格',initial:{mode:'multi',loaded:false,filmStep:0},steps:[
  step('crank',5,7,'选好卷片模式','在摇柄旁找到选择器。装 120 胶卷前，让指针指向 ROLL FILM。这个位置会在每次正常曝光后锁住机身快门。','转到 ROLL FILM','multi'),
  ...open,
  step('rear',14,8,'把下仓空轴移到上仓','从机背看，拉出左下锁销，斜提空轴。对齐上仓右侧的黄标和机身白标，先放入右端，再让左上锁销插进轴孔。','移到上仓','transfer'),
  step('rear',14,7,'把新卷装到下仓','在阴影处拆开新卷，捏住背纸防止松卷。拉出左下锁销，先把右端放入下仓，再松手，让左端锁销回位。','装入 120 胶卷','insertRoll'),
  step('rear',16,8,'把背纸穿进上轴','让印有字的一面朝向自己。拉着背纸向上越过片门，将纸头正直地插进上仓空轴的长槽，检查两边没有跑偏。','穿入背纸','thread'),
  step('rear',18,8,'对齐双头箭头','轻轻绷住背纸，顺时针摇动摇柄。当双头箭头与片门上方两侧的红点齐平，立即停下，摇柄保持展开。','摇到红点','align'),
  step('rear',0,8,'压紧后盖两边','确认箭头还与红点对齐。托起后盖，同时压紧锁钮左右两侧，让后盖两端都扣住。','合上后盖','door'),
  step('rear',12,8,'逆时针锁紧后盖','面向机背，把后盖锁钮逆时针转 90°。此时计数仍为 0，第一格还没到片门。','逆转 90°','latch'),
  step('crank',2,8,'摇到第 1 格','正对摇柄，顺时针连续摇到止点。看右上方的方形计数窗，数字 1 出现后第一格就位。','过片至 1','advance'),
  advance[2],
  {...advance[3],copy:'把摇柄折回机身。第一格已在片门处，镜间快门还需要单独上弦。',after:'装卷完成。计数窗显示 1，可以准备第一次曝光。'}
 ]},
 {key:'take',name:'拍摄与过片',summary:'调焦、设曝光、上弦，拍完再过片',initial:{frame:1,aperture:8,speed:125},steps:[
  step('hood',7,4,'展开取景罩','练习机已经装好一卷，计数为 1。从机顶后沿掀起罩板，低头取景。','展开取景罩','hood'),
  step('ground',0,5,'对准街角的车','看着毛玻璃，转动机身下方的调焦轮，直到车窗边缘清楚。拍近物时，上下镜头的高度差还会造成取景视差。','对焦到车身','focus',focusAt(80,4180)),
  step('exposure',0,11,'按测光结果选光圈','这里用 ISO 100 的外置测光表举例。先把下镜头的光圈拨到 ƒ/5.6。近摄伸长皮腔会损失进光量，实拍时还要考虑补偿。','设为 ƒ/5.6','aperture',5.6),
  step('exposure',0,11,'设定快门速度','这次练习用 1/250 秒。转动下镜头的快门速度环，让 250 对准标记。进入 E100 实拍后，请按当时的光线重新测光。','设为 1/250 秒','speed',250),
  step('cock',19,10,'向下拨动上弦杆','镜头侧面有一支短拨杆。向下拨到止点，给镜间快门上弦。摇柄只管过片，每次拍照都要单独上弦。','下拨上弦','cock'),
  step('release',3,10,'按下机身快门','扶稳机身，向下按摇柄侧的机身快门按钮。下镜头完成曝光，机身按钮随即锁住。练习正片单独显示。','拍一张练习照','fire'),
  ...advance.slice(0,3),{...advance[3],after:'第二格已经就位。下一张仍要单独上弦。'}
 ]},
 {key:'unload',name:'收卷与卸卷',summary:'拍完 12 张，收紧背纸再开后盖',initial:{frame:12,locked:true,exposures:1},steps:[
  {...advance[0],page:9,title:'拍完第 12 张',copy:'最后一格曝光后仍然不能开盖。先展开摇柄，把剩余的背纸也收进上仓。'},
  {...advance[1],page:9,title:'把卷尾收紧',copy:'继续顺时针摇，让卷尾完全缠上收片轴。120 胶卷收在上仓，不用往下仓倒回。',label:'收完卷尾'},
  advance[2],
  {...advance[3],copy:'确认卷尾已完全收好，折回摇柄。在阴影处打开后盖。'},
  ...open,
  step('rear',16,9,'取出上仓的成卷','轻按已卷好的胶卷，拉出左上锁销，取出整卷。捏紧卷尾，用封条固定，避光收好。下方的空轴留给下一卷。','取出胶卷','unload',null,'一卷拍完了。下次装卷时，把下仓空轴移回上仓。')
 ]},
 {key:'change',name:'更换镜组',summary:'解锁镜板，整组更换 80 与 105 mm',initial:{frame:1,focus:.55},steps:[
  step('side',1,5,'把镜板收到底','转动调焦轮至无穷远，让镜板完全贴近机身。此时才能操作换镜旋钮。','收回镜板','focus',0),
  step('lock',22,5,'转到 UNLOCK','转动标尺后方的大旋钮。遮光板闭合，保护机内胶片。此时毛玻璃下方会出现红色警示。','转到 UNLOCK','unlock'),
  step('lock',23,5,'向前推保险钮','在换镜旋钮上方找到小保险钮，向镜头方向推到底，让固定卡脱离限位。','前推保险钮','safety'),
  step('mount',24,6,'下压滚花头，摆开固定卡','扶住整组镜头。下压右上方的滚花头，让它离开槽口，再向前摆开钢丝固定卡。','摆开固定卡','catch'),
  step('mount',0,6,'取出整块镜板','托住上下双镜和快门座，将组件整体提离机身。两枚镜头一起更换。','整组取下','lift'),
  step('mount',0,6,'放入 105 mm 镜组','将另一整组镜头小心放入镜座，确认镜板平贴、下缘坐稳。新镜组有自己的快门和光圈。','装入 105 mm','swap'),
  step('mount',0,6,'扣回固定卡','扶住镜板，把钢丝卡摆回镜组前方。下压滚花头，让它回到槽中再松手。','扣紧固定卡','catch'),
  step('lock',22,6,'转回 LOCK','旋钮回到 LOCK 时，保险钮自动复位。确认红色警示消失，再重新调焦和设定曝光。','转回 LOCK','unlock',null,'105 mm 镜组已锁紧。进入拍摄后可选择 80 或 105 mm 镜组。')
 ]}
]
export function doStep(camera,step){
 if(!step.action)return {ok:true}
 const block=step.action==='fire'&&releaseBlock(camera)
 if(block)return {ok:false,message:block}
 return camera.act(step.action,step.value)
}
export function practiceCamera(index,completed=0){
 const c=chapters[index]
 const cam=Object.assign(new CameraC3(),{scene:'street',light:illumination(2127,'street'),tilt:0,moment:0},c.initial)
 for(const item of c.steps.slice(0,completed)){
   const result=doStep(cam,item)
   if(!result.ok)throw new Error(c.key+' / '+item.title+' / '+result.message)
 }
 return cam
}
export const partName=n=>n?'No. '+String(n).padStart(2,'0')+'  '+parts[n-1].name:'MAMIYA   C3'

