// Localized editorial copy follows the printed C3 manual and uses the
// same component numbers, camera actions and references in each language.
import {chapters} from '../guide/lessons.mjs'
export const chapterCopy=[
 ['Meet the C3','Identify the two lenses and use the waist-level finder.','二眼レフの基本','上下のレンズとウエストレベルファインダー'],
 ['Load film','Move the spool, align the arrows and wind to frame 1.','フィルムを入れる','空スプールを移し、スタートマークを合わせて1枚目へ'],
 ['Take a picture','Focus, set exposure, cock the shutter and advance.','撮影と巻き上げ','ピントと露出を合わせ、シャッターを切って次のコマへ'],
 ['Unload film','Wind the paper tail all the way in before opening the back.','フィルムを出す','12枚目の撮影後に裏紙を巻き取り、フィルムを取り出す'],
 ['Change lenses','Unlock the board and fit the 105 mm lens pair.','レンズを交換する','ロックを解除して105 mmのレンズユニットを取り付ける']
]
const open=[
 ['Turn the red dot upright','Face the back of the camera. Check that there is no unfinished roll inside. Turn the catch at the top until its red dot points straight up.','Turn the catch','赤点を真上に向ける','カメラの背面を見ます。撮影途中のフィルムが入っていないことを確認してから、上端のつまみを回して赤点を真上に向けます。','赤点を上にする'],
 ['Slide the catch to the right','Push the catch in the direction of the arrow. Support the back as it swings down. The counter beside the crank resets to zero.','Open the back','つまみを右に押す','矢印に沿ってつまみを右に押し、裏ぶたを手で支えながら下に開きます。クランク横のカウンターが0に戻ります。','裏ぶたを開く']
]
const wind=[
 ['Unfold the crank','Lift the grip out of its recess. The entire arm turns around the large circular hub.','Unfold crank','クランクを起こす','グリップをくぼみから引き出します。大きな円盤の中心を軸に、クランク全体を回します。','クランクを起こす'],
 ['Wind clockwise','Looking straight at the crank, turn it clockwise until it stops. Watch the counter advance one frame.','Wind clockwise','時計回りに巻く','クランクを正面から見て、止まるまで時計回りに回します。カウンターが1コマ進みます。','止まるまで巻く'],
 ['Return the crank','Turn it counterclockwise until it stops. Only the crank returns. The film stays in place.','Turn back','反時計回りに戻す','止まるまで反時計回りに戻します。クランクだけが元に戻り、フィルムの位置は変わりません。','反時計回りに戻す'],
 ['Fold the crank away','Fold the grip into its recess. Remember to cock the shutter again before taking the next picture.','Fold crank','クランクをたたむ','グリップを側面のくぼみに戻します。次の撮影前にも、必ずシャッターをチャージしてください。','クランクをたたむ']
]
export const stepCopy=[
 [
  ['One lens to see, one to shoot','The upper lens projects the scene onto the ground glass. The lower lens exposes the film. Both lenses sit on one board and focus together.','Next','見るレンズと撮るレンズ','上のレンズはピントグラスに像を映し、下のレンズはフィルムを露光します。2つのレンズは同じボードに固定され、ピントを合わせると一緒に動きます。','次へ'],
  ['Lift the rear edge','Raise the back edge of the folded hood. The panels spring into place, shading the focusing screen as you look down from above.','Open hood','後ろ側から起こす','たたんだフードの後端を持ち上げます。遮光板が立ち上がったら、上からピントグラスをのぞきます。','フードを開く'],
  ['A mirror image','The street is upright, but left and right are reversed. Start with the subject in the center and make small framing adjustments.','Find the focus knob','左右が逆に見える','ピントグラスの像は上下が正立し、左右が逆に映ります。被写体をまず中央に置き、少しずつ構図を調整しましょう。','ピントノブを見る'],
  ['Turn either knob','Support the body with both hands. Turn a lower knob to extend the lens board and focus closer. The knobs on the two sides are linked.','Focus closer','どちらのノブでも調節','両手でボディを支え、下部のノブを回します。レンズボードが前に出るにつれ、近くにピントが合います。左右のノブは連動します。','近くに合わせる'],
  ['Check focus with the loupe','Press the small panel on the front of the hood lightly. As the magnifier springs up, bring your eye close and check detail in the center.','Raise loupe','ルーペで確認する','フード前面の小窓を軽く押すとルーペが立ち上がります。目を近づけて中央の細部を確認します。','ルーペを起こす'],
  ['Return to the full frame','Push the magnifier down until it catches. You can now see the entire square again.','Lower loupe','ルーペを戻す','ルーペが留まるまで押し下げます。正方形の画面全体が再び見えるようになります。','ルーペを戻す','The finder is ready. Next, start with the empty spool in the lower chamber.','ファインダーの準備ができました。次は下室の空スプールから始めます。']
 ],
 [
  ['Select ROLL FILM','Find the small selector beside the crank. Set it to ROLL FILM before loading. In this position the body release locks after each exposure.','Set ROLL FILM','ロールフィルムに設定','クランク横の切替つまみを ROLL FILM に合わせます。この位置では撮影のたびにボディ側のシャッターボタンがロックされます。','ROLL FILM に合わせる'],
  ...open,
  ['Move the empty spool up','Pull the lower left stud and lift out the empty spool. Align the yellow and white marks at the upper right. Fit the right end first, then seat the upper left stud.','Move spool up','空スプールを上室に移す','背面から見て左下のつまみを引き、空スプールを取り出します。上室右側の黄印とボディの白印を合わせ、右端を先に入れて左上の軸を戻します。','上室に移す'],
  ['Seat the new roll','Unwrap the roll in shade. Hold the backing paper tight. Pull the lower stud, seat the right end of the roll first and let the stud engage on the left.','Insert 120 film','下室に新しいフィルムを入れる','日陰で包装を開け、裏紙が緩まないように押さえます。左下のつまみを引き、フィルムの右端を先に入れてから、左の軸を戻します。','120フィルムを入れる'],
  ['Thread the leader','With the printing facing you, pull the backing paper up across the film gate. Feed the tip straight into the long slot in the upper spool. Keep the edges even.','Thread paper','裏紙の先端を差し込む','印刷面を手前にして、裏紙を画面枠の上にまっすぐ引き上げます。先端を上室のスプールの長い溝に差し込み、左右に寄っていないか確認します。','裏紙を差し込む'],
  ['Line up the arrows','Hold the paper taut and wind clockwise. Stop when the double arrow lines up with the two red dots beside the gate. Leave the crank extended.','Align arrows','矢印を赤点に合わせる','裏紙を軽く張り、時計回りに巻きます。両矢印が画面枠の両側の赤点とそろったら止め、クランクを起こしたままにします。','赤点まで巻く'],
  ['Close both sides','Check that the arrows are still level with the dots. Swing the back up and press firmly on both sides of the catch so both edges engage.','Close the back','裏ぶたの両側を押す','両矢印と赤点の位置を確かめ、裏ぶたを持ち上げます。つまみの左右を同時に押して、両側を確実に閉じます。','裏ぶたを閉じる'],
  ['Lock the back','Facing the back, turn the catch 90° counterclockwise. The counter still reads zero. Frame 1 has yet to reach the gate.','Turn 90° left','裏ぶたをロックする','背面から見てつまみを反時計回りに90°回します。まだカウンターは0で、1枚目は画面枠に届いていません。','左へ90°回す'],
  ['Wind to frame 1','Keep turning the crank clockwise until it stops. Look for the number 1 in the small square window above the crank.','Wind to 1','1枚目まで巻く','クランクを時計回りに止まるまで回し、右上の小さな四角い窓に1が出ることを確認します。','1まで巻く'],
  wind[2],
  [wind[3][0],'Fold the grip back into its recess. Frame 1 is in position. The leaf shutter still needs cocking.',wind[3][2],wind[3][3],'クランクを収納します。1枚目は撮影位置にありますが、レンズシャッターはまだチャージされていません。',wind[3][5],'The counter reads 1. You can now set up your first exposure.','カウンターは1です。最初の撮影に進みましょう。']
 ],
 [
  ['Open the finder','The practice camera is loaded and the counter reads 1. Lift the rear of the hood and look down at the screen.','Open hood','フードを開く','練習用のカメラにはフィルムが装填され、カウンターは1です。後端からフードを起こし、上からのぞきます。','フードを開く'],
  ['Focus on the car','Watch the ground glass as you turn the knob until the window edges look sharp. At short distances, the separation between the lenses also affects framing.','Focus on car','車にピントを合わせる','ピントグラスを見ながらノブを回し、窓の輪郭がくっきりするところを探します。近距離では上下のレンズの位置の差で構図もずれます。','車に合わせる'],
  ['Set the aperture','For this example an external meter is set to ISO 100. Set the lower lens to ƒ/5.6. At close range, allow for the light lost as the bellows extend.','Set ƒ/5.6','絞りを合わせる','ここでは単体露出計を ISO 100 に設定しています。下のレンズの絞りを ƒ/5.6 に合わせます。近接撮影では蛇腹の伸びによる光量の低下も考慮します。','ƒ/5.6 に合わせる'],
  ['Set shutter speed','Turn the shutter speed ring on the lower lens until 250 lines up with the index. This gives 1/250 s. Meter again when you start your own roll.','Set 1/250 s','シャッター速度を合わせる','下のレンズの速度リングを回し、指標に250を合わせます。これで1/250秒です。自分のフィルムで撮影するときは、その場の光で改めて測光します。','1/250秒に合わせる'],
  ['Cock the shutter','Push the short lever on the side of the lens down until it stops. The crank only advances film. Cock the shutter separately before each shot.','Cock shutter','シャッターをチャージ','レンズ脇の短いレバーを、止まるまで押し下げます。クランクはフィルムを送るだけなので、撮影のたびにチャージが必要です。','レバーを下げる'],
  ['Press the body release','Hold the camera steady and press down on the button on the crank side. The lower lens exposes the film and the button locks. Your practice shot appears here.','Take a test shot','シャッターを切る','カメラを安定させ、クランク側のボタンを押し下げます。下のレンズがフィルムを露光し、ボタンがロックされます。練習写真がここに表示されます。','練習撮影する'],
  ...wind.slice(0,3),
  [...wind[3],'Frame 2 is ready. Cock the shutter again before you shoot.','2枚目に進みました。次も撮影前にチャージしてください。']
 ],
 [
  [wind[0][0],'Frame 12 is exposed. Leave the back closed. Unfold the crank so you can wind the remaining paper onto the upper spool.',wind[0][2],'12枚目を撮ったら','12枚目の撮影後も裏ぶたを閉じたまま、クランクを起こします。残った裏紙も上室のスプールに巻き取ります。',wind[0][5]],
  ['Wind in the tail','Continue clockwise until the paper tail is wrapped around the exposed roll. The full 120 roll stays on the upper spool.','Finish winding','巻き終わりまで送る','時計回りに巻き続け、最後の裏紙まで上室に巻き取ります。120フィルムは上室のまま取り出します。','最後まで巻き取る'],
  wind[2],
  [wind[3][0],'Once all the paper is on the upper spool, fold the crank away. Choose a shaded spot to open the back.',wind[3][2],wind[3][3],'裏紙を最後まで巻き取ったら、クランクを収納します。日陰で裏ぶたを開けましょう。',wind[3][5]],
  ...open,
  ['Remove the exposed roll','Hold the roll snugly. Pull out the upper left stud, lift out the roll and secure the tail with the seal. Keep it away from light. Leave the empty spool below.','Remove roll','撮影済みフィルムを取り出す','巻きが緩まないよう押さえ、左上のつまみを引いて上室のフィルムを外します。裏紙の端をシールで留め、光を避けて保管します。空スプールは下室に残ります。','フィルムを取り出す','One roll finished. Move the empty spool back to the top when loading the next roll.','1本の撮影が終わりました。次の装填時に下室の空スプールを上室に移します。']
 ],
 [
  ['Retract the board','Turn the focusing knob to infinity. Check that the board is fully retracted before touching the lens-change knob.','Retract board','レンズボードを戻す','ピントノブを無限遠まで回します。レンズボードが完全に戻ってから交換つまみを操作します。','ボードを戻す'],
  ['Turn to UNLOCK','Turn the large knob behind the distance scale. A baffle closes to protect the film. A red warning appears beneath the screen.','Turn to UNLOCK','UNLOCK に合わせる','距離目盛の後ろの大きなつまみを回します。遮光板が閉じてフィルムを保護し、ピントグラスの下に赤い警告が出ます。','UNLOCK に回す'],
  ['Slide the safety forward','Find the small safety button above the lens-change knob. Push it all the way toward the lenses to free the catch.','Slide safety','安全ボタンを前に押す','交換つまみの上にある小さな安全ボタンを、レンズの方向へ最後まで押します。固定金具のロックが外れます。','ボタンを前に押す'],
  ['Swing out the catch','Support the lens board. Press down on the knurled head at the upper right to clear the slot, then swing the wire catch forward.','Open catch','固定金具を前に倒す','レンズボードを支えながら、右上のローレットつまみを押し下げます。溝から外れたら、針金の固定金具を前に倒します。','固定金具を開く'],
  ['Lift out the lens pair','Support both lenses and the shutter as you lift out the whole assembly. The two lenses always come off together.','Lift out assembly','レンズを一組で外す','上下のレンズとシャッターを支えながら、ボードごと持ち上げて外します。2つのレンズは一緒に交換します。','一組で取り外す'],
  ['Fit the 105 mm pair','Lower the replacement into the mount. Check that the lower edge is seated and the board lies flat. Each pair has its own aperture and shutter.','Fit 105 mm','105 mm を取り付ける','交換用ユニットを静かに差し込み、ボードの下端が正しく収まっているか確認します。絞りとシャッターは各ユニットに付属します。','105 mm を取り付ける'],
  ['Secure the catch','Hold the board in place and swing the wire back in front of it. Depress the knurled head and let it seat in the slot.','Close catch','固定金具を戻す','ボードを押さえ、固定金具をレンズの前に戻します。ローレットつまみを押し下げ、溝に入れてから手を離します。','固定金具を留める'],
  ['Return to LOCK','The safety resets automatically. Check that the red warning has disappeared, then focus and set exposure again.','Turn to LOCK','LOCK に戻す','つまみを LOCK に戻すと、安全ボタンは自動で元の位置に戻ります。赤い警告が消えたらピントと露出を合わせ直します。','LOCK に戻す','The 105 mm pair is locked in. Choose 80 or 105 mm when you shoot your own roll.','105 mm の取り付けが完了しました。撮影画面では80 mmと105 mmを選べます。']
 ]
]
export function registerLessons(add){
 for(const [index,chapter] of chapters.entries()){
   const c=chapterCopy[index]
   add(chapter.name,c[0],c[2])
   add(chapter.summary,c[1],c[3])
   add(chapter.name+'完成',c[0]+' · Complete',c[2]+' · 完了')
   add('下一章 · '+chapter.name,'Next · '+c[0], '次へ · '+c[2])
   for(const [i,s] of chapter.steps.entries()){
     const [title,copy,label,jt,jc,jl,after,ja]=stepCopy[index][i]
     add(s.title,title,jt)
     add(s.copy,copy,jc)
     add(s.label,label,jl)
     if(s.after)add(s.after,after,ja)
   }
 }
}
