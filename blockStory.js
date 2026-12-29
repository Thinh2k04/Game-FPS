// A prologue set in An's building, on the evening the letter arrives.
export const prologue=[
 ['call','Tìm máy nội đàm đang reo','Nhấc ống nghe','“An hả? Mang chìa khóa lên cho chị.” Tiếng ồn rè đi. Tôi hỏi chị ở tầng nào. “Chị đứng ngay sau cửa thang máy.” Đèn báo tầng bốn sáng đỏ. Tôi đang đứng ở tầng bốn.','behind',null,'Máy màu kem ở vách trái, gần thang máy.'],
 ['book','Kiểm tra sổ trực cuối hành lang','Lật sổ trực','Số phòng nhảy thẳng từ 403 sang 405. Có ai đã xé mất một hàng. Mảnh giấy kẹp ở gáy sổ viết “Cô Hạnh, phòng 402, giữ chìa dự phòng. Đừng tin tiếng người bên trong.”','watch',null,'Đi hết dãy cửa sắt, nhìn xuống chiếc bàn cạnh lối cầu thang.'],
 ['gate402','Tới phòng 402','Gõ cửa 402','Tôi chưa kịp gõ thì chốt cửa tự bật. Mùi dầu gió. Mùi tóc cháy. Chiếc tivi cũ trong nhà đang chiếu cảnh hành lang vừa rồi. Tôi thấy mình trong màn hình, vẫn cầm ống nghe.','door',null,'Tìm tấm biển số 402 ở nửa hành lang gần thang máy.'],
 ['tape','Xem cuộn băng ở phòng 402','Bấm nút tua lại','Có tiếng cô Hạnh dặn trong băng. “Con nhớ nhé, gõ hai tiếng để gọi cửa. Nghỉ một nhịp. Gõ một tiếng để gọi tên. Rồi…” Băng kẹt. Một bàn tay trong màn hình chỉ về đầu giường.','blackout',null,'Tivi đặt sát tường trong phòng 402.'],
 ['fuse','Tìm chiếc hộp bên giường','Cầm cầu chì','Trong hộp có cầu chì quấn chỉ đỏ và chìa khóa tủ điện. Dưới nắp, ai đó viết bằng móng tay “Đừng nhìn qua mắt mèo khi đèn còn sáng.” Sàn nhà vừa lún xuống sau lưng tôi.','behind',null,'Đi vòng qua bàn, tới chiếc hộp đỏ đặt trên ghế cạnh giường.'],
 ['box','Nối điện cho hành lang','Lắp cầu chì','Cả dãy đèn lần lượt bật lên. Tấm biển phòng 405 rơi xuống, để lộ số 404. Ba tiếng gõ vọng ra từ sau cánh cửa vừa đổi số. Trên nền xi măng hiện lên một hàng dấu chân trần.','reply',null,'Tủ điện xám gắn giữa hai phòng. Ra khỏi 402 rồi rẽ trái.'],
 ['gate404','Trả lời tiếng gõ của phòng 404','Gõ trả lời','Tôi gõ lại đủ ba nhịp. Cánh cửa xếp tự rút vào góc tường. Một tiếng thở rất dài lọt qua kẽ cửa. Có ai trong phòng vừa thổi tắt tất cả nến, trừ hai ngọn trên bàn thờ.','door',['Số tiếng gõ ở từng nhịp','213','Băng ghi hai tiếng, rồi một tiếng. Sau khi có điện, đếm ba tiếng đáp lại.'],'Ghép hai nhịp trên băng với nhịp đáp lại lúc có điện. Có thể nghe lại khi mở khóa.'],
 ['altar404','Xem bức ảnh trên bàn thờ','Lật mặt sau ảnh','Trong ảnh là chị em tôi bên giếng làng. Mặt sau có dòng chữ “Tôi đã cho người đàn bà này thuê nhà suốt mười hai năm. Đêm nào cô ta cũng gọi tên An bằng giọng của người chết.” Dưới tấm ảnh có một chiếc răng sữa.','glimpse',null,'Phòng vừa đổi số có bàn thờ với hai cây nến đỏ.'],
 ['bed404','Tìm nguồn tiếng khóc trong phòng','Kéo tấm chăn','Dưới gối là một chiếc máy ghi âm. Tôi bấm dừng. Tiếng khóc vẫn tiếp tục. Nó phát ra từ trong cổ họng tôi. Ngoài hành lang, thang máy mở ra rồi đóng lại mà không có ai bước xuống.','cry',null,'Kiểm tra đầu giường dưới cửa sổ phòng 404.'],
 ['cabinet','Kiểm tra tủ áo phòng 404','Hé cánh tủ','Có một phong thư cột chỉ đỏ trong tủ. Trên bì thư ghi tên tôi và địa chỉ nhà bà ngoại. Dấu bưu điện đề ngày mai. Vừa chạm vào nó tôi nghe tiếng chân chạy đến. Tôi có thể chui ngay vào tủ này.','hunt',null,'Tủ gỗ ở góc trong, phía đối diện giường. Chuẩn bị trốn ngay sau khi lấy thư.'],
 ['lift','Thoát khỏi tầng bốn','Ấn nút thang máy','Cửa khép lại. Tôi xé nửa tờ thư. “An ơi, về nhà lấy áo cho chị. Đêm nay nước lại lên.” Thang máy lao xuống rất lâu. Khi cửa mở, tôi đang đứng trước cổng làng. Trong tay tôi chỉ còn nửa lá thư.','blackout',null,'Trở về chỗ máy nội đàm và đi thêm vài bước đến cánh thang máy.']
]
export const blockSites={
 call:[-1.56,10.4,1.58],book:[-.55,-12.35,1.14],gate402:[-1.76,4,1.44],
 tape:[-8.75,4.13,1.19],fuse:[-6.72,6.92,1.05],box:[-1.55,-.55,1.69],
 gate404:[-1.76,-5,1.4],altar404:[-8.65,-5,1.76],bed404:[-7.95,-7.65,1.03],
 cabinet:[-8.41,-2.15,1.34],lift:[1.25,13.95,1.52]
}
