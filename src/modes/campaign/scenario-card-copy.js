// Bind copy to the exact ability that earned a card, including its actual trigger.
export function wording(id,hero,key,skill){
 const s=key+' - '+skill;
 const cast=hero+key;
 const explode=cast==='CodaC'?'phát xung':cast==='BrumaC'?'chạm đất':cast==='MiroC'?'nổ lần đầu':'phát nổ';
 const travel={
   MythE:'Khi tiếp đất sau '+s,
   SpeareE:'Khi lướt xong bằng '+s,
   VitraE:'Khi trở về mốc bằng '+s,
   SutureE:'Khi '+s+' kéo thành công'
 }[cast];
 const moved=hero==='Suture'?'người được kéo':'bạn';
 const snare=cast==='WardenC'?'trói':cast==='AmoreE'?'làm giảm tốc đánh của':'làm chậm';
 const screen=({DuneQ:'tường của ',DuneX:'màn cát của ',BrumaX:'vành bão của ',AmoreX:'vùng hương của ',SpeareC:'vùng nhiễu của '})[cast]||'khói của ';
 const trigger={
  WardenQ:'chặn được quả axit đầu tiên',WardenE:'bị vượt qua lần đầu',SutureC:'dựng tường lần đầu',
  AmoreC:'bắn tia đầu tiên',CodaE:'ghi nhận tiếng động đầu tiên',MiroQ:'phát hiện zombie đầu tiên',ScoutE:'bị giẫm lần đầu'
 }[cast];
 const wall=cast==='WardenE'?'cổng':'tường';
 const control=({MythC:'làm mù',VitraC:'làm mù',AmoreC:'làm mù',WardenX:'khóa đòn của',SutureX:'giam giữ',SutureQ:'áp chế',CodaC:'áp chế'})[cast]||'làm choáng';
 const line=cast==='CodaX'?'vòng choáng của '+s:s;
 switch(id){
  case 0:return `Khi ${s} ${explode}, gây thêm 75 sát thương lên mỗi zombie trong bán kính 3,75 m. Chỉ tính một lần mỗi lượt ném.`;
  case 1:return `Khi ${s} ${explode}, đốt mặt đất trong bán kính 2,5 m suốt 3 giây. Zombie trong vùng mất 18 HP mỗi giây.`;
  case 2:return `0,35 giây sau khi ${s} ${explode}, kéo zombie thường trong bán kính 4 m về tâm tối đa 1,4 m. Trùm chỉ chịu 60 sát thương.`;
  case 3:return `Khi ${s} ${explode}, nếu có ít nhất 3 zombie trong bán kính 3,75 m, giảm 5 giây hồi cho lượt vừa dùng.`;
  case 4:return `${travel}, ${moved} được giảm 40% độ giật và 20% độ tản đạn trong 4 giây.`;
  case 5:return `${travel}, ${moved} được nạp ngay 30% băng đạn vào súng đang cầm. Làm tròn lên, không vượt sức chứa.`;
  case 6:return `${travel}, tạo xung tại điểm đến, gây 55 sát thương trong bán kính 3 m và đẩy zombie thường lùi 1,25 m.`;
  case 7:return `${travel}, ${moved} nhận lá chắn 30 HP trong 4 giây. Lá chắn tăng lên 45 HP nếu còn dưới 40% máu.`;
  case 8:return `Sau khi ${s} ${control} zombie, viên đạn đầu tiên bạn bắn trúng mỗi mục tiêu trong 3 giây gây thêm 45 sát thương.`;
  case 9:return `Khi thoát khống chế của ${s}, zombie thường di chuyển chậm hơn 30% trong 2,5 giây. Trùm chậm 15%.`;
  case 10:return `Nếu ${s} ngắt được đòn đặc biệt, đạn của cả đội gây thêm 12% sát thương lên mục tiêu đó trong 4 giây.`;
  case 11:return `Sau khi thoát khống chế của ${s}, zombie thường gây ít hơn 25% sát thương trong 4 giây. Trùm gây ít hơn 12%.`;
  case 12:return `Khi ${s} ${snare} zombie, mục tiêu mất 22 HP mỗi giây cho đến khi hết hiệu ứng, tối đa 3 giây.`;
  case 13:return `Khi ${s} ${snare} zombie đầu tiên, mục tiêu phát xung 3 m làm chậm các zombie thường khác 35% trong 2 giây.`;
  case 14:return `Khi ${s} ${snare} zombie, 5 viên đạn đầu tiên của cả đội trúng mục tiêu trong 3 giây gây thêm 10 sát thương mỗi viên.`;
  case 15:return `Khi ${s} ${snare} zombie, cả đội thấy vị trí của nó trong 4 giây, kể cả khi nó ra khỏi vùng hoặc ngụy trang.`;
  case 16:return `Lần đầu chạm ${screen}${s}, mỗi zombie mất 15 HP mỗi giây trong 4 giây, kể cả khi đã ra ngoài.`;
  case 17:return `Khi ra khỏi ${screen}${s}, zombie lộ vị trí cho cả đội trong 3 giây.`+(cast==='BrumaX'?' Đạn vẫn không xuyên được bão.':'');
  case 18:return `Bạn và đồng đội chạy nhanh hơn 20% trong 3 giây khi lần đầu băng qua ${screen}${s}.`;
  case 19:return `Khi rời ${screen}${s}, zombie thường bị làm chậm 35% trong 2 giây. Trùm bị làm chậm 15%.`;
  case 20:return `Trong 4 giây sau khi ${s} phát hiện mục tiêu, 3 phát đầu bạn bắn trúng đầu hoặc lõi gây thêm 25 sát thương mỗi phát.`;
  case 21:return `Mục tiêu đầu tiên do ${s} phát hiện làm lộ thêm tối đa 3 zombie trong bán kính 4,5 m suốt 2,5 giây. Hồi 6 giây.`;
  case 22:return `Nếu đội hạ mục tiêu trong 4 giây từ khi ${s} phát hiện nó, giảm 2 giây hồi cho chiêu cơ bản còn chờ lâu nhất. Hồi 5 giây.`;
  case 23:return `${s} đánh dấu mục tiêu vừa phát hiện xuyên vật cản cho cả đội ít nhất 3 giây. Stalker và Alpha không thể ẩn khi bị đánh dấu.`;
  case 24:return `Khi ${s} ${trigger}, phát xung gây 85 sát thương trong bán kính 3,5 m. Thiết bị vẫn hoạt động như thường.`;
  case 25:return `Khi ${s} ${trigger}, làm lộ mọi zombie trong bán kính 6 m quanh điểm kích hoạt suốt 4 giây.`;
  case 26:return `Khi ${s} ${trigger}, giảm 5 giây hồi của lượt đã dùng. Nếu chưa bắt đầu hồi, mức giảm được giữ lại.`;
  case 27:return `Khi ${s} ${trigger}, tạo vùng bán kính 4 m trong 6 giây. Mỗi người bước vào được hồi 15 HP một lần.`;
  case 28:return `Kích hoạt ${s} để xóa làm chậm. Trong 5 giây tiếp theo, hiệu ứng làm chậm mới chỉ kéo dài nửa thời gian.`;
  case 29:return `Trong 5 giây sau khi kích hoạt ${s}, 6 viên đầu tiên bạn bắn trúng zombie gây thêm 15 sát thương mỗi viên.`;
  case 30:return `Khi bật ${s}, đồng đội ít máu nhất trong 8 m nhận lá chắn 35 HP trong 5 giây. Nếu không có ai, bạn nhận lá chắn 20 HP.`;
  case 31:return cast==='MythX'?`Khi bật ${s}, bạn hồi thêm 20 HP trong 4 giây. Chiêu cuối vẫn hoạt động đến hết đợt.`:
    `Khi ${s} hết hiệu lực${cast==='VitraQ'?' hoặc khiên vỡ':''}, bạn hồi 20 HP trong 4 giây. Nhận sát thương không ngắt lần hồi này.`;
  case 32:return `Trong 8 giây sau khi ${s} dựng ${wall}, mọi thành viên cách ${wall} tối đa 3 m chịu ít hơn 18% sát thương cận chiến.`;
  case 33:return `Khi ${s} dựng ${wall}, mỗi zombie cách ${wall} tối đa 2,5 m chịu 65 sát thương một lần.`;
  case 34:return `Trong 10 giây sau khi ${s} dựng ${wall}, cả đội được giảm 25% độ giật và 20% thời gian nạp đạn khi cách ${wall} tối đa 3 m.`;
  case 35:return `Khi ${wall} của ${s} biến mất hoặc bị phá, dải rộng 2 m còn lại trong 4 giây làm chậm zombie thường 35%, trùm 15%.`;
  case 36:return `Mỗi mục tiêu trúng ${line} chịu thêm 35 sát thương. Từ mục tiêu thứ tư, sát thương cộng thêm tăng lên 65.`;
  case 37:return `Khi ${line} trúng ít nhất 3 zombie, tốc độ bắn của bạn tăng 20% trong 5 giây. Một trùm được tính bằng 3 zombie.`;
  case 38:return `Sau 1 giây, mục tiêu đầu tiên trúng ${line} phát xung bán kính 3,5 m, gây 50 sát thương và làm chậm zombie thường 25% trong 2 giây.`;
  case 39:return `Zombie trúng ${line} nhận thêm 8% sát thương trực tiếp từ súng của cả đội trong 5 giây.`;
  case 40:return `Nếu ${s} đã dụ được zombie, khi mồi biến mất, nó gây 95 sát thương trong bán kính 3,5 m quanh vị trí cuối.`;
  case 41:return `Khi ${s} biến mất, zombie thường đang đuổi mồi tiếp tục tìm kiếm tại vị trí cuối thêm 2 giây.`;
  case 42:return `Khi ${s} dụ được mục tiêu đầu tiên, làm lộ tối đa 6 zombie gần mồi nhất trong bán kính 8 m suốt 4 giây.`;
  case 43:return `Khi ${s} thu hút zombie, 5 viên đạn tiếp theo bạn bắn trúng đích trong 6 giây gây thêm 20 sát thương mỗi viên.`;
  case 44:return `Sau 0,5 giây điều khiển ${s}, bạn nhận lá chắn 35 HP cho đến khi thoát góc nhìn. Hồi 15 giây.`;
  case 45:return `Nếu đã phát hiện zombie bằng ${s}, khi thoát bạn chạy nhanh hơn 25% và giảm 35% độ giật trong 4 giây. Hồi 10 giây.`;
  case 46:return `Khi ${s} phát hiện 3 zombie khác nhau trong một lần điều khiển, đồng đội bị thương gần bạn nhất hồi 20 HP. Hồi 15 giây.`;
  case 47:return `Khi thoát góc nhìn của ${s}, gây 45 sát thương lên tối đa 4 zombie vừa thấy trong 2 giây cuối. Hồi 15 giây.`;
  case 48:return `Khi dùng ${s}, giảm 3 giây hồi cho kỹ năng cơ bản khác có thời gian chờ còn lại dài nhất. Hồi 8 giây.`;
  case 49:return `Nếu bắt đầu cứu đồng đội trong 6 giây sau khi dùng ${s}, lần cứu đó chỉ mất 1,25 giây thay vì 2 giây.`;
  case 50:return `Sau khi dùng ${s}, lần thay băng đầu tiên bắt đầu trong 6 giây sẽ ngắn hơn 35%.`;
  case 51:return `Trong 3 giây sau khi bạn dùng ${s}, nếu đồng đội trong 5 m dùng chiêu cơ bản, cả hai nhận lá chắn 20 HP trong 5 giây. Hồi 12 giây.`;
  case 52:return `Khi dùng ${s}, giảm 6 giây hồi cho một lượt của mỗi chiêu Q, C và E. Lượt đang bị thiết bị khóa vẫn phải chờ.`;
  case 53:return `Khi dùng ${s}, bạn và đồng đội còn sống trong bán kính 10 m nhận lá chắn 35 HP trong 6 giây.`;
  case 54:return `Trong 8 giây sau khi dùng ${s}, đạn của bạn gây thêm 18% sát thương lên trùm và 8% lên zombie thường.`;
  case 55:return `Khi dùng ${s}, cả đội được giảm 25% thời gian nạp đạn và tăng 12% tốc độ bắn trong 6 giây.`;
  default:throw Error('Missing skill description '+id);
 }
}
