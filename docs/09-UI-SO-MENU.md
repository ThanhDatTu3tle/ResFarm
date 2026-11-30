# Theme "Sổ menu" (dialog Thực đơn)

Phong cách đã chốt cho dialog **Thực đơn** (tháng 11/2026), thử trên mobile ngang (iPhone 16 Pro Max 956×440) thấy ổn.
Dùng làm mẫu khi làm lại các bảng khác (Siêu thị, Kho, Đơn hàng…) thành dialog cùng kiểu. Có thể còn chỉnh vài chỗ.

## Ở đâu trong code

- HTML: `src/ui/panels/menu.ts` (`menuPanel.modal = true`, `dishTop()`, thẻ `haveCard` / `learnCard`, tab `menuTab`).
- Panel nào có `modal: true` (`Panel` trong `src/ui/panels/types.ts`) thì `#drawer` thêm class `.modal` (app.ts) và tiêu đề
  thành biển gỗ `.plank` (không icon).
- CSS: cuối `src/style.css`, từ dòng chú thích `/* ---------- Thực đơn: dialog lớn giữa màn hình`. Các khối sau ghi đè
  khối trước (làm qua nhiều lượt chỉnh) - khi tách ra dùng chung thì gộp lại thành một khối `.modal`.
- Ảnh món: `dishIconUrl()` trong `src/ui/three/itemicons.ts` - chụp model 3D (`makeDish`) một lần, đặt trên đĩa sứ ngà
  `#e8d6ae` viền `#c9a06a`, cache data URL. Món chưa có model thì emoji.

## Bố cục

- Dialog 90vw × 90vh giữa màn hình, nền phía sau tối `rgba(30,20,10,.45)`, không khung gỗ ngoài (tiết kiệm chiều cao).
- Ruột: giấy kem `#f6ead0`, viền `3px #5e3416`, bo 18px, bóng trong nhẹ.
- Tiêu đề: **biển gỗ** `.plank` nổi nửa trên mép dialog: gỗ cam `#e0763a → #b94f22`, viền `#6b2f12`, 2 đinh bạc hai đầu,
  chữ HOA màu kem viền nâu, nghiêng −1°. Nút ✕ tròn cam `#e2703a` viền kem, lấn ra góc phải.
- Tab kiểu bìa hồ sơ (bo 14px trên): chưa chọn gỗ nâu `#d9a46a → #b9783f` chữ kem; đang chọn vàng `#ffd56b → #f2a93b` chữ nâu,
  nhô lên 2px; gờ dưới hàng tab `3px #c99a5b`. Số món = badge tròn cam viền kem (`.tab-count`), không icon.
- Lưới 4 thẻ / hàng, chỉ cuộn dọc; thanh cuộn mảnh 6px, thumb `#b9783f`, track `#ecdcb8`. Không cuộn ngang.

## Thẻ món (tờ giấy)

- Nền giấy có dòng kẻ mờ (`repeating-linear-gradient` 22px) + gradient `#fffdf6 → #fbf2dc`, bo 4px, bóng nâu nhẹ;
  nghiêng xen kẽ −0.6° / +0.5°.
- **Tên món trên miếng băng keo** dán mép trên (sọc vàng 45°, nghiêng ±2°, quá dài thì "…").
- Hàng trên: ảnh món to bên trái (cao 110px); cột phải: mác giá (nhãn đầu nhọn `#e9d7b0`, chữ 18px, giá mùa gạch giá gốc),
  số phần còn nấu được (tab Món đang có), nhãn Hợp mùa. **Không hiện thời gian nấu.**
- Dưới: chip nguyên liệu (có / cần); bấm chip → popup nguồn nguyên liệu nổi đè lên thẻ (không kéo dài thẻ; thẻ đang mở popup
  `z-index: 20` vì thẻ nghiêng tạo lớp xếp riêng).
- Nút to dưới cùng: "Đang bán" (xanh `#5fae57`) / "Bán lại" / "Học món · giá" / "🔒 Cấp N".
- Món sắp hết nguyên liệu lên đầu, viền đỏ + dòng thiếu gì. Tạm ngưng: thẻ mờ + nhãn trên ảnh. Chưa đủ cấp: ảnh xám.

## Màu chính

| Vai trò | Màu |
| --- | --- |
| Giấy ruột | `#f6ead0` |
| Viền / chữ nâu đậm | `#5e3416` |
| Gỗ nâu (tab) | `#d9a46a → #b9783f` |
| Vàng (tab chọn) | `#ffd56b → #f2a93b` |
| Cam (biển, nút ✕, badge) | `#e2703a`, đậm `#c2562a` |
| Băng keo | `#ffeeaa` / `#ffe28c` |
| Đĩa sứ ngà | `#e8d6ae` |
