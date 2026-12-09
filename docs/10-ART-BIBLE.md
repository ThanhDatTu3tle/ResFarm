# Art bible - "Sổ tay của quán nhỏ"

> **Trạng thái (09/12/2026):** chủ dự án đã chốt bảng màu (§2, giữ `ớt` làm màu hành động chính), bỏ emoji khỏi UI
> HTML + làm bộ icon riêng (§4.4), màu riêng từng quán (§3.5), luật độ bão hoà (§3.1 - đang thử ở Xe bánh mì,
> `src/ui/three/calm.ts`). **Chưa chốt: phong cách vẽ cảnh 3D** - chủ dự án thấy vân sáp chỉ như một lớp "filter",
> không đổi được nét và màu, nên đang chọn hướng thay (xem §1b). Mọi việc đồ hoạ / UI về sau phải khớp file này.

File này là **luật thẩm mỹ chung** cho cả cảnh 3D lẫn UI HTML. Mục đích: mọi màn hình trông như do **một người** vẽ,
không phải ghép từ nhiều lượt chỉnh. Chi tiết kỹ thuật dựng hình vẫn ở `03-DO-HOA-3D.md`, theme dialog ở
`09-UI-SO-MENU.md` - file này đứng trên hai file đó: khi mâu thuẫn thì theo file này.

---

## 1. Ý tưởng gốc (một câu)

**Cả game là cuốn sổ tay của chủ quán, vẽ bằng bút sáp trên giấy kem.**

- Cảnh 3D = những trang vẽ màu sáp (đã có: vân sáp `crayonize` + viền lem `CrayonPass` trong `crayon.ts`).
- UI = đồ văn phòng phẩm dán lên trang sổ: **giấy, biển gỗ, băng keo, con dấu, nhãn giá, kẹp giấy** (đã có ở
  dialog Thực đơn - `09-UI-SO-MENU.md`).
- Cảm xúc muốn có: **ấm, chậm, tay làm, hơi lộn xộn dễ thương** - như góc quán quen đầu hẻm, không phải
  chuỗi nhà hàng bóng loáng.

Hai thứ đã có này chính là "chất riêng" của game. Việc còn lại là **kéo mọi thứ khác về theo hai thứ đó**,
không thêm phong cách mới.

### Ba từ khoá (dùng để duyệt mọi thứ mới)

| Từ khoá | Nghĩa là | Không phải là |
| --- | --- | --- |
| **Giấy** | nền kem, mép giấy, dòng kẻ mờ, bóng đổ như tờ giấy dán | kính mờ, gradient bóng, nền trắng tinh |
| **Sáp** | màu đục, hơi phấn, nét lem, bão hoà vừa | màu neon, màu RGB thuần, viền vector sắc lẹm |
| **Tay** | lệch nhẹ (±1–2°), không đều, có dấu vết người làm | căn thẳng tắp, đối xứng tuyệt đối, đồ đúc hàng loạt |

Hỏi trước khi làm bất kỳ màn / model / nút nào: *"Cái này có nằm được trong cuốn sổ vẽ sáp không?"*

### 1b. Phong cách cảnh 3D: **đã chốt gouache (tranh bột màu)** - 09/12/2026

Nhận xét của chủ dự án (09/12/2026): vân sáp (`crayonize`) + viền lem (`CrayonPass`) chỉ là lớp phủ lên trên,
hình khối và màu bên dưới vẫn như cũ, nên không tạo ra "gu" thật. Có thể bỏ.

Đo trên máy bàn ở khổ 956×440, cảnh Xe bánh mì: **bật / tắt sáp không khác nhau rõ** (~22–25 ms / khung cả hai),
nhưng cảnh có **2.651 draw call**. Điện thoại thường chỉ chịu tốt vài trăm. Vậy chỗ giật chính nhiều khả năng
là số draw call, không phải hiệu ứng sáp (trên điện thoại màn hình độ phân giải cao thì lượt hậu kỳ sáp MSAA 4×
vẫn tốn thêm - cần đo trên máy thật).

**Chốt hướng A - tranh bột màu (gouache), là kiểu vẽ MẶC ĐỊNH.** Kiểu sáp cũ vẫn bật lại được ở Cài đặt → Màn hình
("Nét màu sáp", tải lại cảnh) hoặc `?look=crayon` (`?look=gouache` để về; nhớ theo máy). Cài đặt:
`crayon.ts` (`look`, khối `gouacheK` trong shader: mặt đứng tối dần về chân, màu loang 2 lớp bằng texture nhiễu
128², bóng ấm ngả tím, pha kem cho màu đục), `toon.ts` (đổ bóng mềm: nấc sáng hơn + lọc tuyến tính), `stage.ts`
(sương ấm theo khoảng cách camera). Không có lượt hậu kỳ. Đo cùng điều kiện: ~23–27 ms / khung, ngang bản sáp -
cả hai đều bị 2.652 draw call chi phối. Ảnh so: `notes/art-trial/xe-banh-mi-gouache.jpg`.

Phần UI "cuốn sổ" (giấy, biển gỗ, băng keo) **giữ nguyên** - không phụ thuộc vào hiệu ứng sáp. Ba từ khoá ở
trên vẫn dùng, với "Sáp" hiểu là *màu đục, bão hoà vừa*, không bắt buộc vân sáp.

---

## 2. Bảng màu gốc (17 màu)

Mọi màu trong UI và cảnh 3D lấy từ bảng này, hoặc là **sắc độ** của nó (pha sáng / tối bằng cách trộn với
`giấy` / `mực`). Các mã dưới đây lấy từ màu đang dùng nhiều nhất trong code, nên đổi sang không làm game
"lạ" đi - chỉ gọn lại.

### Nền và chữ (chiếm ~60% màn hình)

| Tên | Mã | Dùng cho | Đang có ở |
| --- | --- | --- | --- |
| `giấy` | `#F6EAD0` | nền dialog, ruột sổ | ruột Thực đơn |
| `giấy-sáng` | `#FFFAF1` | thẻ, ô nổi trên nền giấy | `--card` |
| `giấy-đậm` | `#ECDCB8` | vạch kẻ, rãnh thanh tiến độ, track thanh cuộn | track cuộn Thực đơn |
| `mực` | `#3B2A1E` | chữ chính | `--text` |
| `mực-nhạt` | `#8A735C` | chữ phụ, chú thích | `--muted` |
| `viền` | `#5E3416` | viền mọi khối UI, nét lem 3D | viền dialog Thực đơn (gộp luôn `#6b2f12` - viền biển gỗ, đang dùng 30 lần) |

### Vật liệu (~30%)

| Tên | Mã | Dùng cho |
| --- | --- | --- |
| `gỗ-sáng` | `#E0A86A` | mặt biển gỗ, tab chưa chọn |
| `gỗ` | `#C98B4F` | viền nút gỗ, khung |
| `gỗ-đậm` | `#8A5A35` | bóng đổ của khối gỗ, chữ khắc |

### Màu nhấn (~10%, mỗi màu MỘT nghĩa)

| Tên | Mã | Nghĩa DUY NHẤT |
| --- | --- | --- |
| `ớt` | `#E2703A` | **hành động chính** (Mua, Thanh toán, Bán, nút ✕). Mỗi màn tối đa 1 nút `ớt` to |
| `ớt-đậm` | `#C2562A` | bóng / trạng thái nhấn của nút `ớt` |
| `nghệ` | `#F2B23E` | **tiền, phần thưởng, đang chọn** (đồng xu, tab đang chọn, sao) |
| `lá` | `#5A9E4B` | **tốt / xong / đang bán** (hài lòng, đủ nguyên liệu, "Đang bán") |
| `gạch` | `#C8483A` | **xấu / thiếu / mất** (hết hàng, khách bực, trừ tiền) |
| `ngọc` | `#3F9A8C` | **đi chỗ khác** (nút chuyển khu, "Xem thử", liên kết) |

### Trời (chỉ cảnh 3D)

| Tên | Mã | Ghi chú |
| --- | --- | --- |
| `trời` | `#9FD8F5` | giữ như `SKY_DAY` hiện tại |
| `đêm` | `#18213F` | giữ như `SKY_NIGHT` |

**Ngoại lệ được phép:** 8 màu bàn (`PARTY_COLORS` trong `colors.ts`) và `TAKEOUT_COLOR` - đây là màu *chức năng*
(phân biệt bàn), không theo luật trên. Nhưng không dùng 8 màu này vào việc gì khác.

### Luật dùng màu

1. **60 / 30 / 10.** Một màn hình nhìn lướt phải thấy: giấy + mực là chính, gỗ là khung, màu nhấn chỉ chấm phá.
   Màn nào có hơn ~4 mảng màu nhấn to là sai.
2. **Một màu - một nghĩa.** Không dùng `lá` cho nút mua chỉ vì "nhìn tươi". Người chơi học nghĩa màu sau vài phút;
   dùng lẫn là phá việc học đó.
3. **Không đen, không trắng tinh.** Tối nhất là `mực` / `đêm`, sáng nhất là `giấy-sáng`. Bóng đổ màu `gỗ-đậm` hoặc
   tím xám, không `rgba(0,0,0,…)`.
4. **Không màu mới ngoài bảng.** Cần sắc độ khác thì pha từ bảng (`color-mix(in oklab, var(--ớt) 70%, var(--giấy))`),
   không gõ mã hex mới.

---

## 3. Cảnh 3D

### 3.1 Độ bão hoà theo diện tích - luật quan trọng nhất

Cảnh hiện tại "ồn" vì **mặt lớn quá rực**: tường cam, sàn gạch bông vàng hoa văn dày, cửa xanh đậm, tất cả cùng
độ rực, nên mắt không biết nhìn đâu và UI bị chìm.

| Loại bề mặt | Độ bão hoà (HSL S) | Độ sáng (HSL L) | Ví dụ |
| --- | --- | --- | --- |
| **Mặt lớn** (sàn, tường, mặt đất, đường) | ≤ 35% | 55–80% | tường vôi vàng nhạt, sàn gạch kem |
| **Đồ vừa** (bàn ghế, tủ, quầy, xe) | ≤ 45% | 40–75% | gỗ, nhựa đỏ đã "phai" |
| **Điểm nhấn nhỏ** (bảng hiệu, đèn lồng, món ăn, quần áo) | ≤ 75% | tuỳ | đèn lồng đỏ, áo khách |
| **Thứ bấm được / cần chú ý** | được rực nhất cảnh | - | bong bóng khách, món trên quầy line |

Hệ quả: **người, món ăn, bong bóng tự nổi lên** trên nền dịu mà không cần viền hay mũi tên.

### 3.2 Hoa văn

- Hoa văn trên mặt lớn (gạch bông, lát vỉa hè) có **độ tương phản thấp**: chênh độ sáng giữa nền và hoa văn
  ≤ 10%. Nhìn xa phải thấy *một mảng màu*, nhìn gần mới thấy hoa văn.
- Mỗi khu tối đa **một** bề mặt có hoa văn nổi bật.

### 3.3 Ánh sáng và giờ trong ngày

- Bóng đổ **ấm** ban ngày (nâu tím nhạt), **xanh tím** ban đêm - không bóng xám đen. (`HemisphereLight` mặt đất
  `#d9c9a0` đang đúng hướng.)
- Mỗi giờ có một "tông giấy" riêng: sáng = kem tươi, trưa = sáng gắt nhẹ, chiều = cam mật ong, tối = xanh tím +
  đèn vàng ấm. Giờ đẹp nhất của game nên là **chiều tối lúc đèn quán bật**.
- Đèn trong cảnh chỉ dùng **vàng ấm** (`nghệ` pha `giấy`). Không đèn trắng lạnh, không đèn màu (trừ biển LED quảng cáo).

### 3.4 Hình khối (bổ sung cho công thức "đồ làm tay" ở `03-DO-HOA-3D.md` §1b)

- Giữ 4 luật đã có: lấy đồ thật làm chuẩn, ghép như thợ, lệch có kiểm soát, vân vẽ tay.
- **Không cạnh sắc ở thứ người chạm vào** (mép bàn, ghế, quầy): bo hoặc vát.
- **Tỉ lệ chibi chỉ cho sinh vật** (người, thú). Đồ vật giữ tỉ lệ thật hơi phóng đại chi tiết đặc trưng.
- Mỗi model có **một chi tiết "kể chuyện"** (vết sứt, đôi đũa xoè, cái ghế kê lệch) - đây là chỗ "gu" nằm.

### 3.5 Màu riêng từng quán

Mỗi quán có **một bộ 3 màu nhấn** cho bảng hiệu, đèn lồng, vải, quần áo nhân viên. Mặt lớn vẫn theo 3.1.
UI **không đổi theo quán** (UI là cuốn sổ của chủ quán, dùng chung).

| Quán | Nhấn 1 | Nhấn 2 | Nhấn 3 | Không khí |
| --- | --- | --- | --- | --- |
| Việt (`vn`) | vàng vôi | xanh cửa chớp | đỏ gạch | phố cũ, tường vôi, gạch bông |
| Nhật (`jp`) | chàm (indigo) | son (vermilion) | gỗ sồi sáng | gỗ mộc, noren, đèn lồng giấy |
| Hàn (`kr`) | đỏ pojangmacha | xanh lá soju | inox / đen | lều bạt đêm, bóng đèn tròn |
| Ốc (`oc`) | xanh nhựa | đỏ nhựa | vàng dây đèn | vỉa hè tối, đèn dây ấm |

(Mã cụ thể sẽ chốt khi làm lần lượt từng quán - xem mục 8.)

---

### 3.6 Dựng model: "đồ chơi đúc" (thử trên bàn ghế nhựa, 09/12/2026)

Mẫu đầu tiên: bàn + ghế nhựa quán lề đường (`buildPlasticTable`, `buildPlasticChair` trong `furniture.ts`, công cụ ở
`softshape.ts`). Ảnh so: `notes/art-trial/ban-nhua-gan-truoc.jpg` / `ban-nhua-gan-sau.jpg`. Sáu nguyên tắc rút ra:

1. **Dày hơn đời thật ~1.5 lần.** Chân, mặt, diềm dày lên để đọc được từ camera trên cao; vật mỏng đúng tỉ lệ
   thật nhìn trong game thành nét chỉ.
2. **Mọi cạnh vát bo** (`slab`, `plate` có `b`). Mép vát bắt sáng thành viền sáng tự nhiên, thay cho nét viền vẽ
   thêm. Góc nhìn từ trên xuống bo to (bán kính 0.07–0.11 m).
3. **Ít mảnh, mảnh to.** Một chi tiết to thay cho nhiều chi tiết mảnh: lưng ghế 3 lỗ khoét thay 4 nan; mặt bàn
   nổi một bậc thay gân 4 mm và logo. Chi tiết nhỏ hơn ~3 cm thì bỏ.
4. **Sáng tối vẽ sẵn vào model** (`Parts.build({ top })` + `shadedMesh`): tối dần về chân (72%), mặt úp xuống
   tối (62%), mặt ngửa sáng (106%), phần nổi sáng hơn một nấc (`tone(1.1)`). Đây là thứ làm model "có khối" chứ
   không phải lớp lọc phủ lên cả màn hình. Vật liệu dùng chung đối tượng màu với vật liệu gốc nên đổi nội thất
   vẫn ăn màu.
5. **Một vật = 1–2 mesh.** Gộp mảnh theo vật liệu ngay lúc dựng (`Parts`), cache hình theo kích thước. Ghế:
   16 mesh → 1, bàn ~25 → 2.
6. **Lệch nhẹ cho có hồn.** Giữ `seeded` jitter ở cấp nhóm (xoay vài độ, dời vài cm), không làm méo hình.

Các model khác làm lại theo đúng 6 điều này, mỗi lần một nhóm (người → món ăn → xe đẩy → nhà cửa), có ảnh trước /
sau.

**Nhóm 2 - nhân vật (09/12/2026, `person.ts` `bodyParts`):** thân áo, ống quần, tay áo là khối tiện (`lathe`) có
sáng tối vẽ sẵn: gấu áo hơi loe + eo + ngực + vai tròn thay viên thuốc trơn (đọc ra "áo" và "quần"), ống quần to ở
đùi thuôn về cổ chân, đầu tay áo bo tròn, bàn tay tròn to kiểu găng, giày đế dày bo cạnh. Giữ nguyên khớp, kích
thước bao ngoài và thứ tự mesh (`leg.children[0]` = ống quần) nên quần áo / phụ kiện khách quen không phải sửa.
Viền sáng người dùng `toonRim(màu, shaded)`. Ảnh: `notes/art-trial/nhan-vat-truoc.jpg` / `nhan-vat-sau.jpg`
(trang `lineup.html?gan=3.5&x=1`).

**Tóc + mặt (09/12/2026):** mỗi kiểu tóc gộp thành một khối có sáng tối vẽ sẵn (`HairKit` / `hairShape` trong
person.ts, cache theo kiểu; dây buộc / nơ là mesh riêng màu `accent`); mái chia 2–5 lọn dài, dẹt, chồng lên nhau
(`bangs`) thay cho một mảng dẹt, chừa trán cho lông mày. Mặt: mắt hạt đậu to hơn có 2 đốm sáng, thêm lông mày
(màu tóc sẫm hơn, tóc bạc thì xám - `browColor`, đuôi hơi rủ cho mặt hiền), má hồng rộng hơn. Ảnh:
`notes/art-trial/nhan-vat-toc-mat.jpg`.

## 4. UI

### 4.1 Họ vật liệu (chỉ dùng 6 thứ này)

| Vật liệu | Dùng cho | Hình |
| --- | --- | --- |
| **Tờ giấy** | nền dialog, thẻ, thanh hướng dẫn | nền `giấy`, viền `viền` 2–3px, bóng `gỗ-đậm` lệch xuống 2–3px |
| **Biển gỗ** | tiêu đề dialog, nút chuyển khu | gỗ `gỗ-sáng → gỗ` có vân, 2 đinh, chữ khắc |
| **Băng keo** | tên món / tên đồ trên thẻ | dải vàng sọc chéo, nghiêng ±2° |
| **Con dấu** | trạng thái (Đang bán, Đã mua, Mới!) | viền tròn / chữ nhật mực đỏ hoặc xanh, hơi mờ, nghiêng |
| **Nhãn giá** | giá tiền | nhãn giấy cắt góc + đồng xu `nghệ` |
| **Nút sáp** | nút hành động | khối bo tròn màu nhấn, viền `viền`, bóng đặc lệch xuống (kiểu nút "nổi" hiện tại), bấm thì lún |

Không có: kính mờ (glassmorphism), gradient bóng bẩy kiểu iOS, bóng mờ đen lớn, viền 1px xám.

### 4.2 Thang kích thước (design token)

| Token | Giá trị | Thay cho |
| --- | --- | --- |
| Bo góc | `--r-s 6px` · `--r-m 12px` · `--r-l 18px` · `--r-pill 999px` | 10 giá trị đang dùng (6, 8, 9, 10, 12, 14, 16, 18, 50%, 999) |
| Viền | `--b-thin 2px` · `--b-thick 3px` | |
| Bóng | `--lift-1 0 2px 0` · `--lift-2 0 4px 0` (màu `gỗ-đậm`) + `--shadow-pop` cho dialog | |
| Khoảng cách | 4 · 8 · 12 · 16 · 24 | |
| Vùng bấm | ≥ 44px | (`06-KINH-NGHIEM-THIET-KE.md` §2) |

### 4.3 Chữ

- Một font: **Mali** (giữ). Đậm 700–800 cho số và tiêu đề, 500 cho chữ thường.
- Số tiền, số đếm dùng `font-variant-numeric: tabular-nums` để không nhảy khi đổi.
- Tiêu đề biển gỗ: CHỮ HOA, giãn chữ nhẹ. Còn lại chữ thường.

### 4.4 Icon

- **Bỏ emoji trong UI** (thanh dưới, cột nút phải, tiêu đề, bảng). Emoji hiện khác nhau trên từng máy
  (iOS / Android / Windows) và là thứ làm game trông "đại trà" nhất.
- Thay bằng **một bộ icon vẽ sáp**: nét `viền` dày đều, tô 1–2 màu từ bảng, hơi lệch. Gốc đã có ở `src/ui/icons`
  và trang `icons.html`.
- Emoji **vẫn được** dùng tạm trong cảnh 3D cho nội dung chưa có model (`emojiSprite`), như quy ước cũ.

### 4.5 HUD - một "nhà"

Mọi khối HUD dùng **cùng một kiểu**: tờ giấy `giấy-sáng`, viền `viền` 2px, bóng `--lift-1`. Khác nhau chỉ ở hình
(viên thuốc / tròn) và màu nhấn bên trong.

---

## 5. Chuyển động

| Token | Thời gian | Easing | Dùng cho |
| --- | --- | --- | --- |
| `tap` | 80 ms | ease-out | nút lún khi bấm |
| `pop` | 220 ms | `easeOutBack` | thẻ, icon, đồng xu xuất hiện |
| `sheet` | 320 ms | `easeOutBack` nhẹ | dialog mở (từ dưới lên, hơi xoay về 0°) |
| `drift` | 2–4 s | sin | đồ lơ lửng, bong bóng khách lắc nhẹ |

- Mọi thứ **xuất hiện** đều có nảy; mọi thứ **biến mất** thì nhanh, không nảy (≤ 150 ms).
- Không chuyển động tuyến tính cho UI.
- Tôn trọng `prefers-reduced-motion`: giảm còn fade.

**Nhân vật 3D (09/12/2026, `motionOf` trong person.ts - tự áp dụng cho mọi người ở mọi khu):**
- Quay người mượt (~0.2 s, `TURN_RATE`): các khu vẫn đặt thẳng `g.rotation.y`, gốc bên trong xoay bù rồi đuổi theo; đang đi mà rẽ thì nghiêng người vào khúc cua.
- Nhịp bước theo vận tốc đo được (chuẩn 4.2 m/s = `REF_SPEED`, kẹp 0.45–1.8×), bước dài / ngắn theo tốc độ - hết trượt chân.
- Bắt đầu đi: ngả người tới lấy đà ~0.35 s. Dừng / ngồi xuống / đứng dậy: thân co giãn tắt dần (`wobble` trong ease.ts).
- Không thêm khuỷu tay / đầu gối: khớp tròn cứng là chất "tượng đồ chơi".

---

## 6. Âm thanh (tóm tắt, chi tiết để sau)

Cùng tinh thần "tay làm": tiếng gỗ, giấy, chuông nhỏ, đồng xu leng keng. Không tiếng điện tử chói.

---

## 7. Kiểm tra trước khi xong một việc đồ hoạ / UI

1. Chụp ở **956×440** (iPhone ngang) - khổ chính của game.
2. Nheo mắt nhìn ảnh: có thấy ngay chỗ cần bấm không? Nếu thấy tường / sàn trước thì mặt lớn đang quá rực.
3. Đếm màu: có mã hex nào ngoài bảng mục 2 không?
4. Có emoji nào trong UI HTML mới không?
5. Đặt cạnh dialog Thực đơn: hai cái có giống "cùng một cuốn sổ" không?
6. Thử ban đêm (`?ff=720`) và trời mưa (`?weather=rain`).

---

## 8. Hiện trạng và thứ tự sửa

Kiểm tra ngày 09/12/2026 ở khổ 956×440:

| Chỗ | Vấn đề | Luật bị phạm |
| --- | --- | --- |
| `src/style.css` | 5.482 dòng, **227 mã hex khác nhau** (riêng màu "trắng kem" đã có cả chục mã gần giống nhau: `#fffaf0`, `#fff3dc`, `#fff3d6`, `#fffdf8`, `#fbf3e2`…), 10 mức bo góc, nhiều khối ghi đè nhau | §2.4, §4.2 |
| HUD | 4 kiểu khối khác nhau: thẻ cấp / tiền nền trắng, cột nút phải tròn nâu sẫm, thanh dưới viên thuốc kèm emoji, thanh hướng dẫn hộp trắng trơn | §4.5, §4.4 |
| Hoá đơn bữa tối | thẻ trắng phẳng kiểu app, khác hẳn dialog Thực đơn | §4.1 |
| Quán Việt | tường cam rực + sàn gạch bông vàng hoa văn dày + cửa xanh đậm cùng độ rực | §3.1, §3.2 |
| Khu chợ | xe trên đường dùng màu cơ bản rực (đỏ, vàng, xanh ngọc), nền đất phẳng một màu | §3.1 |
| Dialog Thực đơn, Siêu thị | **đạt** - đây là mẫu chuẩn | - |
| Màn mở đầu, màn tải | gần đạt (giấy kem, logo viền đậm) | - |

### Thứ tự làm (mỗi bước một nhánh + PR, chụp trước / sau)

1. **Token:** thêm bảng màu + thang ở mục 2, 4.2 vào `:root` của `style.css` (tên tiếng Anh theo quy ước code,
   ví dụ `--paper`, `--ink`, `--chili`, `--turmeric`, `--leaf`, `--brick`, `--jade`). Chưa đổi giao diện.
2. **Gom CSS:** thay dần 227 mã hex bằng token, gộp các khối `.modal` ghi đè thành một (việc `09-UI-SO-MENU.md`
   đã ghi chú). Kiểm tra bằng ảnh chụp trước / sau: không được khác biệt lớn.
3. **HUD một nhà** (§4.5) + hoá đơn / tổng kết theo họ vật liệu (§4.1).
4. **Bộ icon riêng** thay emoji ở thanh dưới và cột phải (nét theo phong cách cảnh 3D đã chọn ở §1b).
5. **Dịu mặt lớn 3D** (§3.1–3.2): bắt đầu từ quán Việt, rồi chợ, rồi các quán khác; chốt 3 màu nhấn từng quán (§3.5).
6. **Token chuyển động** (§5) vào `ease.ts` / `juice.ts` và CSS.

---

## 9. Quyết định của chủ dự án (09/12/2026)

| Câu hỏi | Trả lời |
| --- | --- |
| Ý tưởng gốc "sổ tay màu sáp" | UI cuốn sổ: giữ. Vân sáp cảnh 3D: **chưa đạt** (như filter, có thể bỏ) - đang chọn hướng khác (§1b) |
| Bảng 17 màu, `ớt` là màu hành động chính | **Đồng ý** |
| Bỏ emoji khỏi UI HTML, làm bộ icon riêng | **Đồng ý** |
| Thử làm dịu mặt lớn 3D trên một quán | **Đồng ý, thử ở Xe bánh mì** (quán Việt). Bản thử: `src/ui/three/calm.ts` (`CALM_CARTS = ['banhmi']`): tường vôi, mái bạt, bàn ghế nhựa, bàn quầy line. Ảnh trước / sau trong `notes/art-trial/` |
| Màu riêng từng quán §3.5 | **Đồng ý** |
| Phong cách vẽ cảnh 3D (§1b) | **Gouache (tranh bột màu)**, làm mặc định; kiểu sáp giữ làm tuỳ chọn trong Cài đặt |
| Làm lại model từ một mẫu | Mẫu đầu: **bàn ghế nhựa**, rút ra 6 nguyên tắc "đồ chơi đúc" (§3.6) |
