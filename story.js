import {crossing} from './crossing.js'
import {prologue} from './blockStory.js'
export const chapters=['Căn hộ bị xóa tên','Thư người chết','Giờ mất điện','Đài không sóng','Đêm vỡ đê','Xóm người đã khuất','Đáy giếng','Lễ gọi tên','Ngôi nhà năm 1986','Bến nước ngược','Ghế trống trên đò','Người sống dưới bia','Nét chữ tay trái']
export const intro='Khu tập thể Bình An, tháng Bảy năm 1998. Tôi tên An. Chị Lan mất tích từ mười hai năm trước. Đêm thứ bảy sau đám tang bà ngoại, nội đàm ngoài hành lang reo lúc 2 giờ 13. Đầu dây bên kia là giọng chị. Tôi bước ra khỏi thang máy ở tầng bốn.'
// chapter, site, objective, action, discovered text, encounter, puzzle
// Encounters: knock, behind, watch, glimpse, hang, fall, face, blackout, hunt, final.
const original=[
[0,'letter','Đọc thư trên bàn trái nhà tổ','Mở phong thư','Trên bàn là nửa lá thư còn lại. “An, đừng gọi tên chị trước khi thắp nhang. Hãy nhìn kỹ tấm ảnh trên bàn thờ.” Mực còn ướt. Từ buồng bên, có tiếng kéo cắt vải.','knock'],
[0,'altar','Xem di ảnh ở gian giữa','Lau mặt kính','Sau lớp bụi là hình hai chị em đứng bên giếng. Người ta đã dùng kim cào mất mặt chị. Ở mép ảnh, bà viết “Ngày Lan đi, đồng hồ trong bếp ngừng chạy.”','glimpse'],
[0,'gate','Thử rời làng qua cổng phía nam','Đẩy cánh cổng','Tôi vừa đi qua cổng này mười phút trước. Bây giờ nó khóa từ bên ngoài, ổ khóa đã gỉ như thể nhiều năm chưa ai mở. Qua khe gỗ, có người cũng đang ghé mắt nhìn vào.','watch'],
[0,'bed0','Tìm chìa khóa cổng trong buồng của bà','Vén màn','Không có chìa khóa. Chiếu vẫn còn ấm và lõm hình một người nằm nghiêng. Trên gối, một sợi tóc dài ướt sũng. Bà tôi tóc bạc, cắt ngắn. Phía sau lưng tôi, ván sàn vừa lún xuống.','behind'],
[1,'kitchen','Tìm sổ của bà ở nhà bếp phía tây','Lật sổ nấu ăn','“Đêm mười sáu, nước đã ngập đến bậc cửa. Kim ngắn vừa qua mười một. Kim dài chỉ xuống đất. Lan bảo nó còn phải khâu nốt cái áo cho em.” Một tờ giấy ghi giờ ấy bằng bốn chữ số trên hộp cầu dao.'],
[1,'power','Khôi phục điện ở cuối bếp','Mở hộp cầu dao','Bóng đèn bếp sáng lên. Một tiếng chân trần lội nước chạy qua hiên rồi dừng ngay ngoài cửa. Chiếc đài ở nhà may phía đông bỗng tự bật.','blackout',['Đồng hồ dừng lúc mấy giờ đêm?','2330','Nhập giờ theo hệ 24 giờ. Kim dài ở số 6.','Đổi giờ đêm sang hệ 24 giờ, rồi ghép với phút.']],
[1,'bed1','Kiểm tra giường trong buồng bếp','Kéo chăn','Dưới chăn là chiếc kéo của chị. Cán kéo khắc tên tôi. Trong khe lưỡi kẹt một cánh hoa giấy và mảnh vải thêu ba chữ “Đừng ra đò”. Cửa bếp bắt đầu rung.','hunt'],
[1,'altar','Về nhà tổ xem lại di ảnh','Soi đèn vào ảnh','Tấm ảnh đã thay đổi. Bên giếng chỉ còn một mình tôi, sáu tuổi, đang nắm tay một khoảng trống. Mặt kính nhỏ nước. Giọt nước không chảy từ khung ảnh. Nó rơi từ trên xà nhà.','hang'],
[2,'radio','Tìm chiếc đài ở nhà may phía đông','Vặn núm đài','Trong tiếng rè có tiếng cô phát thanh viên xã đọc tên những người mất tích. “Nguyễn Thị Lan, mười chín tuổi…” Bản tin lặp lại. Muốn nghe đoạn sau phải dò đúng tần số.','knock'],
[2,'kitchen','Có tiếng bát vỡ dưới bếp','Nhặt mảnh bát','Bốn cái bát được dọn ra bàn, ba bát đã ăn hết. Bát thứ tư đầy nước giếng, dưới đáy có một chiếc răng sữa. Tôi cúi xuống nhặt mảnh vỡ. Có người đang nằm dưới gầm bàn, nhìn tôi từ nãy đến giờ.','fall'],
[2,'sew','Đọc phiếu nhận áo trên bàn trái','Xem phiếu nhận áo','Tên khách là tôi. Ngày hẹn lấy áo là hôm nay. Mặt sau có ba con số viết từ phải sang trái, 7 · 0 · 9. Dưới cùng là dòng chữ “Đọc từ phía kim đâm vào vải, bên phải.”'],
[2,'radio','Dò đúng tần số trên đài','Dò sóng','“An ơi, nếu em nghe thấy chị thì đừng lên đò. Trong buồng có cái áo chị khâu dở. Xem trong túi đi.” Một giọng khác thì thầm cùng lúc với chị. Giọng của tôi năm sáu tuổi.','face',['Tần số không có dấu phẩy','907','Đọc dãy 7 · 0 · 9 từ phải sang trái.','Thử nhìn dãy số từ phía bên kia mặt kính.']],
[2,'bed2','Lục túi áo trong buồng nhà may','Lấy chìa khóa','Một chìa đồng và mảnh báo cũ. “Sập cầu gỗ đêm mười sáu. Một bé gái được cứu sống. Người cứu em chưa được tìm thấy.” Có bàn tay vừa nắm lấy cổ chân tôi.','hunt'],
[3,'chest','Mở rương trong buồng nhà tổ','Tra chìa đồng','Ổ khóa mở, nhưng chiếc rương còn buộc một sợi chỉ đỏ qua ba vòng số. Bên cạnh là hình chiếc đò, bát cơm và cây nhang. Tôi đã thấy những ký hiệu này ở đâu đó.','knock'],
[3,'letter','Tìm hình chiếc đò trong thư','Soi thư dưới đèn','Một con đò chở bốn người in chìm trong giấy. Tên tôi bị gạch đi ba lần. Người lái đò không có bóng. Tôi nhớ mình từng gọi ông ta là cha.'],
[3,'power','Xem ký hiệu bát cơm trong bếp','Đếm bát cúng','Hai bát cơm úp ngược trên bếp lạnh. Dưới một chiếc bát, bà giấu tờ khai tử bỏ trống tên. “Có đứa sẽ về, nhưng không biết là đứa nào.”','glimpse'],
[3,'bed1','Kiểm tra gầm giường trong buồng bếp','Cúi xuống nhìn','Dưới gầm có vết móng tay cào vào ván, chi chít từng nhóm năm vạch. Người cào đã nằm ở đây rất lâu. Vạch cuối cùng còn mới. Bụi gỗ vẫn đang rơi.','glimpse'],
[3,'altar','Đếm nhang trước di ảnh','Kiểm tra lư hương','Ba chân nhang còn đỏ. Không có ai ở nhà suốt bảy ngày. Tôi nhìn xuống nền gạch. Hai hàng dấu chân ướt của người lớn và trẻ con cùng đi về phía rương.','behind'],
[3,'chest','Tháo chỉ đỏ trên rương','Mở khóa số','Bên trong là nhật ký của cha và một cuộn dây thừng. “Tôi khóa cổng để ngăn con bé chạy theo chị. Đến khi nghe Lan gọi dưới giếng, tôi cứ nghĩ là tiếng nước.”','blackout',['Đò · Bát · Nhang','423','Bốn khách, hai bát cơm, ba chân nhang.','Soi lại lá thư, sổ bếp và lư hương. Đếm vật tương ứng với từng chữ.']],
[4,'well','Thả dây xuống giếng cạnh sân tây','Kéo gàu nước','Trong gàu là chiếc vòng bạc tôi làm mất đêm lũ. Dưới đáy giếng, có người ngẩng mặt lên. Tôi nhận ra đôi mắt của mình.','face'],
[4,'graveStone','Đọc bia đá ở nghĩa địa','Phủi rêu trên bia','Tôi chớp mắt. Giếng đã biến mất. Bia đá trước mặt đề “Xóm Bãi, sau trận lũ năm 1986”. Dòng dưới khắc ba chữ cái đầu của ba cái tên. Từ trái sang phải, Hạnh, Lợi, Sen. Đó là những người đã lên đò đêm ấy.','knock'],
[4,'graveWest','Tìm mộ bà Hạnh bên cây khô','Nhặt mảnh sành','Trên mảnh bát vỡ khắc số 8. Bà Hạnh bán xôi ở đầu cầu. Bà chưa bao giờ biết bơi. Dưới lớp đất có tiếng gõ đáp lại khi tôi đặt mảnh bát xuống.','watch'],
[4,'graveEast','Tìm mộ ông Lợi sau hàng bia','Nhổ cỏ trên mộ','Một mái chèo gãy có khắc số 5. Tấm bia ghi ông Lợi đã chết trước ngày vỡ đê hai tuần. Vậy mà chính ông đã chèo đò đêm ấy.','hunt'],
[4,'graveBack','Đọc tên cô Sen ở cuối bãi','Mở hộp tro','Một chiếc nhẫn cưới, hai vé đò giống hệt nhau. Trong lòng nhẫn là số 1. Trên tấm vé thứ hai có chữ ký của bà ngoại. Người lớn đã âm thầm mặc cả với người chết.','behind'],
[4,'graveShrine','Mở cửa miếu để trở về','Xoay ba đĩa đá','Trong miếu có bóng chị. Chị lấy tay che mắt tôi, giống như hồi chúng tôi còn chơi trốn tìm. Lúc mở mắt ra, tôi lại đứng trước giếng.','blackout',['Ba số theo thứ tự khắc trên bia','851','Hạnh giữ số 8. Lợi giữ số 5. Sen giữ số 1.','Dùng thứ tự tên trên bia chung, không dùng thứ tự đi qua mộ.']],
[4,'bed0','Tìm chiếc vòng còn lại ở buồng nhà tổ','Lật gối','Vòng bạc thứ hai khắc chữ Lan. Khi chạm hai chiếc vòng vào nhau tôi nhớ ra. Chính tôi đã trèo qua cổng chạy ra giếng. Chị buộc sợi chỉ quanh tay tôi rồi nhảy xuống.','hunt'],
[4,'radio','Nghe bản tin cuối ở nhà may','Bật lại đài','“Đính chính bản tin. Người được cứu đã ngừng thở trong tám phút.” Giọng bà chen vào. “Bà xin mượn con đò tám phút. Mỗi phút đổi lấy một năm của Lan.”','knock'],
[4,'well','Trèo xuống giếng tìm Lan','Bám dây thừng','Dây thừng của cha vừa đủ dài. Xuống đến nửa chừng, tôi nhận ra thành giếng không còn là đá. Đó là tường gạch, có cửa sổ, có móc treo áo. Dưới giếng là một ngôi nhà. Phía trên, có ai đó kéo nắp giếng đóng lại.','blackout'],
[5,'wellRope','Lần theo sợi dây dưới đáy giếng','Kéo sợi dây','Đầu dây bên kia buộc vào cổ tay một chiếc áo trẻ con. Tôi giật nhẹ. Từ trong bóng tối, có người giật lại hai cái. Hồi nhỏ, hai cái nghĩa là “chị ở sau lưng em”.','behind'],
[5,'wellCradle','Tìm nơi có tiếng ru ở góc tây bắc','Nhìn vào nôi','Chiếc nôi tre tự đung đưa. Trên thành nôi có sáu vạch dao, mỗi vạch cho một tuổi của tôi. Trong nôi là một con búp bê rơm mặc áo của tôi, ngực còn phập phồng.','hang'],
[5,'wellMirror','Soi tấm gương ở góc đông bắc','Lau mặt gương','Trong gương, tôi vẫn sáu tuổi. Đồng hồ trên cổ tay đứa bé dừng ở phút thứ tám. Nó mấp máy môi. Tôi đọc được. “Đừng quay lại. Bà ấy đang đứng cạnh chị kìa.” Tôi không có đứa em nào cả.','face'],
[5,'wellBones','Kiểm tra vật trôi ở ngách phía đông','Vớt lên','Một đôi dép nhựa, cỡ người lớn, dây quai buộc bằng chỉ đỏ. Trên đế khắc mười chín vạch. Chị Lan chưa kịp khắc vạch thứ hai mươi. Nước quanh chân tôi bỗng rút về một phía.','hunt'],
[5,'wellLoom','Đến khung cửi ở giữa mê cung','Chạm vào sợi chỉ','Hàng nghìn sợi chỉ đỏ căng từ khung cửi lên trần. Mỗi sợi buộc một cái tên trong làng. Sợi của tôi được nối lại tám lần, mối nối nào cũng dính máu. Có người đang dệt ở phía bên kia tấm vải.','glimpse'],
[5,'wellDoor','Mở cửa đá để thoát khỏi giếng','Xoay vòng số','Cửa đá nứt ra. Một bàn tay túm lấy tóc tôi từ phía sau, nhưng một bàn tay khác lạnh hơn đẩy tôi về phía ánh sáng. Giọng chị vỡ ra trong nước. “Chạy đi An. Chị giữ nó lại.”','fall',['Tuổi em · Tuổi chị · Số phút tôi đã chết','6198','Sáu vạch trên nôi, mười chín vạch trên dép, phút thứ tám trong gương.','Số vạch trên dép gồm hai chữ số. Giữ cả hai khi ghép mã.']],
[6,'kitchen','Tìm lời khấn trong sổ bếp','Gỡ hai trang dính nhau','“Bốn năm trước đã hết hạn. Bà đem bốn năm đời mình đổi tiếp cho con. Nay bà không còn gì. Trả vòng cho chị đi, An. Nhớ thắp nhang trước khi gọi tên.”'],
[6,'altar','Thắp nhang tại nhà tổ','Châm lửa','Khói nhang quấn thành sợi chỉ vắt ngang sân. Lần đầu tiên tôi thấy mặt chị trong di ảnh. Chị không nhìn tôi. Chị đang nhìn thứ đứng sau lưng tôi.','face'],
[6,'well','Trả vòng bạc cho Lan dưới giếng','Gọi tên chị','“Chị đây.” Một bàn tay lạnh buốt đỡ lấy chiếc vòng. “Cái thứ theo em về nhà không phải chị. Nó là người lái đò. Hãy nhớ lại đêm đó đi. Nhớ cho đúng.” Nước giếng trào qua miệng, cuốn tôi ngã xuống. Khi tôi ngoi lên, sân nhà đã ngập.','blackout'],
[7,'pastAltar','Vào nhà tổ xem hôm nay là ngày nào','Đọc tờ lịch','Ngày 16 tháng 7 năm 1986. Bàn thờ chưa có ảnh bà. Khung ảnh để trống, lau sạch sẽ, như thể cả nhà đang chờ xem đêm nay sẽ đặt ai vào đó.','knock'],
[7,'pastBed0','Tìm đứa bé đang khóc trong buồng','Kéo chăn xuống','Tôi nhìn thấy chính mình, sáu tuổi, giả vờ ngủ. Nó mở một mắt và chỉ ngón tay lên trần nhà. “Suỵt. Nó nghe thấy chị đấy.”','hang'],
[7,'pastKitchen','Nghe lén bà nói chuyện dưới bếp','Áp tai vào vách','“Lấy đứa lớn đi. Để đứa bé lại cho tôi.” Giọng bà ráo hoảnh. Người lái đò cười, tiếng cười như nước chảy vào chum. “Bà hứa rồi đấy nhé. Đứa nào lên đò trước, ta lấy đứa ấy.”','glimpse'],
[7,'pastPower','Tìm chìa khóa cổng cha giấu cuối bếp','Mò trong hộp sắt','Hộp sắt chỉ có một mảnh giấy của cha. “Khóa số cổng là ngày và tháng của đêm nay, để ngày mai không ai mở được nữa.” Bên ngoài, đê vỡ. Cả làng cùng hét lên một lượt rồi im bặt.','hunt'],
[7,'pastSew','Đến gặp Lan ở nhà may','Gọi chị','Chị ngồi quay lưng, vẫn khâu. “Chị biết bà hứa gì rồi. Chị khâu tay áo dài một chút, để mười hai năm nữa em vẫn mặc vừa.” Chị quay lại. Người đang mỉm cười với tôi không có mặt.','face'],
[7,'pastGate','Mở cổng làng cho dân chạy lũ','Bấm khóa số','Cổng mở, nhưng bên ngoài không còn ai để cứu. Hàng chục người đứng thẳng dưới nước, mắt mở, tóc dập dềnh. Tất cả cùng quay đầu nhìn về phía giếng.','watch',['Ngày và tháng của đêm nay','167','Tờ lịch ở nhà tổ ghi ngày 16 tháng 7.','Đọc lịch ở nhà tổ. Bỏ năm và không thêm số 0 trước tháng.']],
[7,'pastWell','Chạy đến giếng trước khi quá muộn','Nhìn xuống giếng','Đứa bé đã rơi xuống. Lan nhảy theo, buộc chỉ đỏ vào tay nó rồi đẩy nó lên. Không ai đẩy chị. Không ai bắt chị. Chị nhìn tôi, tôi của mười hai năm sau, và nói rất khẽ. “Lần này nhớ mặc áo ấm nhé.”','final'],
[8,'sew','Lấy áo đã khâu xong ở nhà may','Mặc áo','Tà áo vừa vặn như thể chị vẫn đo vai tôi mỗi năm. Trong túi có một mẩu chỉ cuối cùng. Tôi có thể cắt nó, hoặc mang theo nó qua cổng. Bên ngoài, trời chuyển sang màu máu.','final'],
[8,'gate','Đến cổng làng phía nam','Bước qua cổng','Cánh cửa này xưa nay mở ra đường cái, đêm nay nó dẫn xuống một bến sông. Người lái đò vẫy tôi từ bên kia. Con thuyền của ông ta vẫn còn thiếu một hành khách.','blackout'],
[8,'riverPier','Đọc nội quy ở bến đò','Xem bảng gỗ','“Muốn đò quay đầu, hãy rung chuông theo nhịp sông. Nhớ thứ tự dòng chảy, từ nguồn qua cầu về bến.” Phía thượng nguồn, đèn đỏ vừa sáng.'],
[8,'riverWest','Kiểm tra cọc neo thượng nguồn','Tháo dây buộc','Có ba nút thắt. Tôi tháo nút cuối và nghe tiếng chân chạy trên mặt nước. Chiếc đò thứ nhất rỗng không, chỉ có mùi xôi mới đồ.','hunt'],
[8,'riverBridge','Đếm cọc còn lại trên cầu','Đọc dòng chữ trên gỗ','Nhịp cầu gãy chỉ còn hai chiếc cọc có tên người. Lan và An. Một trong hai cái tên đang bị nước xóa đi.','behind'],
[8,'riverEast','Tìm vé ở hạ nguồn','Lấy lại vé đò','Sáu lỗ bấm trên vé. Người lái đò ghé sát tai tôi. “Bà mày trả bằng năm, còn mày định trả bằng gì?” Tôi nắm chặt chiếc kéo.','face'],
[11,'riverBell','Rung chuông gọi đò quay lại','Gióng chuông','Từng tiếng chuông đẩy dòng nước chảy ngược. Người lái đò biến mất dưới cầu. Từ dưới lòng thuyền vẳng lên tiếng chị gọi tôi.','final',['Nguồn · Cầu · Bến','326','Ba nút thắt, hai cọc cầu, sáu lỗ bấm.','Đếm nút dây, cọc còn tên và lỗ trên vé theo chiều nước chảy.']],
[11,'riverEnd','Lên con đò cuối ở đầu cầu','Nắm tay chị','Phía bên kia là bến đò lúc rạng sáng. Chị Lan đứng ở đầu cầu. Sợi chỉ trên tay tôi vẫn nối với cổ tay chị. Nếu tôi cắt nó, liệu chị có được tự do?']
]
export const story=[...prologue.map(row=>[0,...row]),...original.flatMap(([ch,...rest])=>[...(rest[0]==='riverBell'?crossing:[]),[ch+1,...rest]])]
export const endings=[
'Kéo khép lại. Chị mỉm cười rồi bước xuống con đò trống. Lần này không có ai chèo. Khi mặt trời lên, nước trong giếng đã cạn. Dưới đáy là một đôi dép nhựa và hai chiếc vòng bạc. Tôi mang chúng về chôn cạnh bà. Đêm ấy, lần đầu tiên sau mười hai năm, tôi ngủ mà không nghe tiếng nước.',
'Tôi giữ lấy sợi chỉ. Chị nắm tay tôi đi qua cầu. Chúng tôi cùng về đến nhà đúng lúc trời sáng. Bà ngoại đang ngồi vá áo ngoài hiên. Tờ lịch trên tường ghi ngày mười sáu tháng Bảy, 1986. Trời bắt đầu mưa. Từ trong bếp, có đứa bé gọi tên tôi.',
'Tám con búp bê rơm trong túi tôi cùng cựa mình. Tám phút, tám năm, tám mối nối. Tôi xếp chúng lên mạn đò và người lái đò cúi xuống đếm. Đủ. Lần đầu tiên hắn không cười. Sợi chỉ tự tuột khỏi cổ tay hai chị em. Lan bước lên bờ, tóc vẫn ướt, tay ấm dần trong tay tôi. Sau lưng chúng tôi, con đò rời bến với đúng một hành khách. Bà ngồi quay lưng lại, mặc chiếc áo tôi chưa từng thấy bà mặc, và không ngoảnh đầu.'
]
export const endingNames=['Bến vắng','Vòng lặp','Người trở về']
// Straw dolls hidden off the path. All eight open the third ending.
export const dolls=[
['home',-20,14,'“Phút thứ nhất. Em không thấy lạnh nữa.”'],
['home',20,14,'“Phút thứ hai. Có người gọi tên em bằng giọng của bà.”'],
['home',8,-14,'“Phút thứ ba. Chị buộc chỉ vào tay em, buộc hai vòng.”'],
['grave',-17,-13,'“Phút thứ tư. Ông Lợi hỏi em có tiền đò không.”'],
['grave',17,11,'“Phút thứ năm. Em bảo em không có. Chị bảo chị có.”'],
['well',17.6,11,'“Phút thứ sáu. Chị đưa cho ông ta cái bóng của chị.”'],
['well',-17.6,2.2,'“Phút thứ bảy. Em được đẩy lên. Chị thì không.”'],
['river',0,11,'“Phút thứ tám. Em thở. Ở dưới, chị ngừng.”']
]
