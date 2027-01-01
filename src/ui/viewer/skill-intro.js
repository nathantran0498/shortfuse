import {agents} from '../../agents/agents.js';
import {kindOf,radii,droneTime,bastionRange,satchelFuse} from '../../agents/skills.js';
import {setupRanges,placementRange} from '../../agents/setup-ranges.js';
import {wardenSkills} from '../../agents/warden/warden-motion.js';
import {optics} from '../../agents/vitra/vitra.js';
import {interference,surge} from '../../agents/speare/speare.js';
import {atomizerRange,wildDuration} from '../../agents/amore/amore.js';
import {aftershock,interrupter,sensor} from '../../agents/coda/coda-motion.js';
import {storm} from '../../agents/bruma/bruma.js';
import {duration} from '../../effects/status-effects.js';
import {smokeDuration,smokeRadius} from '../../effects/smoke.js';
import {barrageDelay,barrageDuration,lockHealth,lockDelay} from '../../effects/zones.js';
import {beams} from '../../effects/beams.js';
import {sand,metre} from '../../effects/sand.js';
import {wallHealth} from '../../maps/wall-box.js';

// Studio copy pairs the input with its visible result. Match tooltips stay short.
const n=value=>Number(value.toFixed(2)).toString().replace('.',',');
const m=value=>n(value)+' m',world=value=>m(value/metre);
const radius=kind=>m(radii[kind]);
const beam=kind=>`dài ${m(beams[kind].range)}, rộng ${m(beams[kind].width)}`;
const descriptions={
  satchel:`Ném túi dính. Nhấn Q lần nữa để kích nổ sớm hoặc chờ ${satchelFuse} giây. Vụ nổ đẩy lùi và làm choáng người trong bán kính ${radius('satchel')}.`,
  drone:`Thả và lái drone 40 HP để trinh sát trong tối đa ${droneTime} giây. Nhấn C để thoát điều khiển.`,
  trap:`Đặt bẫy ẩn. Khi địch đến cách bẫy ${m(setupRanges.trap.trigger)}, bẫy làm lộ kẻ địch trong bán kính ${radius('trap')} suốt ${duration.reveal} giây.`,
  laser:`Ngắm và vận sức ${n(beams.laser.delay)} giây. Tia laser xuyên tường ${beam('laser')} gây sát thương cho cả hai đội và làm lộ địch.`,

  armor:`Kích hoạt giáp hợp kim để giảm 50% sát thương nhận vào trong ${duration.armor} giây.`,
  wall:`Xoay và đặt tường chắn dài 7 m, cao 2 m. Tường có ${wallHealth} HP, chặn cả đạn và đường đi trong tối đa 45 giây.`,
  smoke:`Chọn điểm trên bản đồ trong phạm vi ${m(bastionRange)}. Mỗi màn khói có bán kính ${m(smokeRadius)}, che tầm nhìn trong ${smokeDuration} giây.`,
  barrage:`Chọn điểm trong phạm vi ${m(bastionRange)}. Sau ${barrageDelay} giây, pháo kích liên tục trong ${barrageDuration} giây, gây sát thương cho cả hai đội trong bán kính ${radius('barrage')}.`,

  haste:`Kích hoạt giày công nghệ để tăng 35% tốc độ di chuyển trong ${duration.haste} giây.`,
  flash:`Ném bom nảy. Sau lần va chạm đầu, bom lóe sáng khiến người nhìn thẳng bị mù ${n(duration.flash)} giây. Quay đi để giảm thời gian bị mù.`,
  jump:'Kích hoạt giày để bật nhảy cao 3 m. Hạ 2 địch để dùng lại.',
  boost:'Kích hoạt găng tay để tăng 35% tốc độ bắn và hồi 5 HP mỗi giây đến hết vòng. Khi trúng đòn, hồi máu tạm ngưng 2 giây.',

  alarm:`Đặt robot ẩn. Khi địch đến trong phạm vi ${m(setupRanges.alarm.trigger)}, robot báo động rồi phát nổ sau 2,5 giây, gây sát thương trong bán kính ${radius('alarm')}.`,
  grenade:`Ném lựu đạn xuống sàn. Vùng nổ bán kính ${radius('grenade')} gây sát thương liên tục cho cả hai đội trong 5 giây.`,
  camera:`Gắn camera lên tường trong ${m(placementRange)}. Nhấn E để quan sát từ xa. Sau khi thoát ${n(setupRanges.camera.linger)} giây, camera ẩn với địch ở xa hơn ${m(setupRanges.camera.detect)}.`,
  lock:`Đặt thiết bị ${lockHealth} HP. Sau ${lockDelay} giây, xung quét bán kính ${radius('lock')} làm chậm di chuyển và tốc độ bắn của địch trong ${duration.slow} giây.`,

  warp:`Bắn tia xuyên tường ${beam('warp')}. Người trúng tia bị khóa kỹ năng ${duration.suppressed} giây. Kẻ địch còn bị lộ vị trí.`,
  rift:`Chọn tường trong ${m(placementRange)} để tạo vết nứt dài tối đa 7 m. Địch đi qua sẽ kích hoạt báo động và dựng tường trong suốt không thể phá trong 6 giây.`,
  tether:`Đặt điểm neo và nối dây với bản thân hoặc đồng đội. Trong ${duration.tether} giây, nhấn E lần nữa để kéo người được nối về điểm neo.`,
  cocoon:'Bắn tia từ lõi trên tay, tối đa 25 m. Trúng trực tiếp sẽ giam địch trong 7 giây. Chạm tường hoặc sàn sẽ bắt một địch gần nhất trong bán kính 2,5 m, kể cả sau tường. Đồng đội của nạn nhân có thể phá kén 200 HP.',

  shockorb:`Ném cầu năng lượng. Sau lần nảy đầu 0,4 giây, cầu phát nổ và làm choáng mọi người trong bán kính ${radius('shockorb')} suốt ${n(duration.stun)} giây.`,
  scrambler:`Ném khối năng lượng tạo vùng nhiễu bán kính ${world(interference.radius)} trong ${n(interference.duration)} giây. Vùng này che tầm nhìn và gây nhiễu âm cho địch.`,
  dash:'Chọn hướng di chuyển rồi kích hoạt để cất súng và lướt 7 m. Hạ 2 địch để dùng lại.',
  surge:`Vận sức ${surge.delay} giây rồi phóng sóng dài ${world(surge.range)}, rộng ${world(surge.width)}. Người trúng sóng bị choáng và ù tai ${n(surge.duration)} giây.`,

  mistJet:`Tung luồng sương ${beam('mistJet')}. Người trúng chiêu bị Cận Thị và giảm thính giác trong 2,5 giây.`,
  pressure:`Ném khí nén tạo vùng làm chậm bán kính ${radius('pressure')}. Sau 0,8 giây, người trong vùng bị kéo tối đa 0,65 m về tâm và chậm thêm 2 giây.`,
  coldSmoke:`Chọn điểm trong ${m(bastionRange)} để thả khói bán kính ${m(smokeRadius)} trong 13 giây. Địch đi vào hoặc ra khỏi khói bị làm chậm 0,75 giây.`,
  cyclone:`Thả phong vũ biểu. Sau ${n(storm.form)} giây, vành bão từ ${world(storm.eye)} đến ${world(storm.outer)} gây Cận Thị, cách âm, che tầm nhìn và chặn đạn cùng vật phóng trong ${storm.life} giây.`,

  sandwall:`Đẩy tường cát rộng ${world(sand.wallWidth)} đi tối đa ${world(sand.wallTravel)}. Nhấn Q để dừng sớm. Tường che tầm nhìn trong ${sand.wallTime} giây kể từ lúc tung chiêu.`,
  quicksand:`Ném cầu cát xuống sàn. Vùng cát lún bán kính ${radius('quicksand')} làm chậm và hạn chế lướt, bật nhảy trong ${sand.slowTime} giây.`,
  sandorb:`Ném cầu cát bám bề mặt. Sau ${n(sand.cloudDelay)} giây, khói bung ra trong bán kính ${radius('sandorb')}, che tầm nhìn ${n(sand.cloudTime)} giây.`,
  sandstorm:`Gọi bão cát bán kính ${radius('sandstorm')} trong ${sand.stormTime} giây. Người băng qua màn cát bị Cận Thị ${n(sand.nearTime)} giây.`,

  calm:`Xịt nước hoa lên bản thân để giảm 65% độ tản đạn trong ${duration.calm} giây.`,
  atomizer:`Gắn máy lên tường trong ${m(placementRange)}. Máy tự nhắm địch trong tầm ${world(atomizerRange)}, phun tinh dầu làm mù người trúng tia và làm lộ địch.`,
  perfume:`Đặt máy trong ${m(placementRange)}. Sau khi rào mở, nhấn E để phun khói bán kính ${m(smokeRadius)} trong ${smokeDuration} giây. Khói tăng độ giật súng, trừ Amoré cùng đội.`,
  wild:`Tạo vùng hương bán kính tối đa ${radius('wild')} trong ${wildDuration} giây. Cả hai đội bị Cận Thị bên trong. Địch còn bị Hoang Tưởng và có thể gây sát thương cho đồng đội.`,

  reflect:`Bật khiên trong tối đa ${duration.reflect} giây. Khiên chặn hiệu ứng bất lợi đầu tiên rồi vỡ.`,
  prism:`Ném mảnh quang năng. Sau khi chạm bề mặt ${n(optics.fuse)} giây, mảnh lóe sáng làm mù người nhìn vào trong ${n(duration.flash)} giây. Chuột phải bật hoặc tắt chế độ nảy.`,
  anchor:`Đặt dấu mốc tại chỗ. Trong ${optics.mark} giây, nhấn E lần nữa để trở về dấu mốc. Hạ 2 địch để hồi chiêu.`,
  optic:`Vận sức ${n(duration.channel)} giây rồi phát sóng bán kính ${radius('optic')}. Địch trúng sóng bị lộ và nhận thêm sát thương trong ${duration.weak} giây.`,

  footdisc:'Thả đĩa phát tiếng bước chân chạy thẳng tối đa 18 m. Nhấn Q lần nữa để dừng đĩa sớm.',
  interrupter:`Ném bộ phát xung. Xung lan trong bán kính ${world(interrupter.radius)}, vô hiệu hóa thiết bị địch trong ${interrupter.disable} giây. Tường chắn được xung.`,
  sensor:`Bắn cảm biến lên bề mặt trong ${world(sensor.castRange)}. Sau ${n(sensor.arm)} giây, cảm biến đánh dấu tiếng động của địch trong bán kính ${world(sensor.range)} trên bản đồ.`,
  aftershock:`Quét hình quạt xuyên tường trong tầm ${world(aftershock.range)}. Sau ${n(aftershock.delay)} giây, mỗi dấu phát xung làm choáng mọi người trong bán kính ${world(aftershock.radius)}.`
};

export function skillIntro(hero,key) {
  if(hero==='Warden') return wardenSkills[key];
  return {name:agents[hero][key].name,text:descriptions[kindOf({hero},key)]};
}
