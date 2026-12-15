import type { Game } from '../../sim/game';

/** Trạng thái thuần giao diện (không lưu vào save). */
export interface UiState {
  /** Khu 3D đang xem (id của Area). */
  area: string;
  /** Panel đang mở trong ngăn kéo (id của Panel), null = đóng. */
  drawer: string | null;
  /** 0 = tạm dừng. */
  speed: number;
  selectedSlot: string | null;
  /** Sạp vừa bấm ngoài chợ; null = panel chợ hiện mọi sạp. */
  selectedStall: string | null;
  /** Đang ở chế độ kéo-thả sắp xếp bàn ghế trong quán. */
  editLayout: boolean;
  /** Đang bấm "Xem trước" trong chế độ sắp xếp: ẩn lưới + nét chọn để xem quán trông ra sao. */
  editPreview: boolean;
  /** Bảng Cài đặt (nút bánh răng) đang mở - game tạm dừng trong lúc mở. */
  settings: boolean;
  /**
   * Bảng Nông trại chỉ hiện một loại ô (SlotType) hoặc một loại cối (MillType) - khi người chơi bấm vào ô / cối / chỗ mở rộng
   * trong cảnh 3D. null = hiện tất cả (mở từ nút Nông trại).
   */
  farmFocus: string | null;
  /** Tooltip nguồn nguyên liệu đang mở (bấm tag nguyên liệu): bảng Đơn hàng "<id đơn>:<id nguyên liệu>", Thực đơn "m-<id món>:<id nguyên liệu>". */
  itemTip?: string | null;
  /** Bàn (id) hoặc đồ trang trí (uid) đang chọn ở chế độ sắp xếp - thanh trên cùng hiện nút xoay / cất / bán. */
  editSelected: string | null;
  /** Chế độ chụp ảnh: ẩn hết bảng biểu, chỉ còn cảnh 3D + nút chụp. */
  photo: boolean;
  /** Đang mở bảng chi tiết nhiệm vụ. */
  questOpen: boolean;
  /** Bảng gọi món cho cả đội ở chợ: đang mở không, đang chọn cho ai, chỉ hiện thực đơn của hàng nào (null = mọi hàng). */
  mealOpen: boolean;
  mealWho: string | null;
  mealStall: string | null;
  /** Đang xem bên trong quầy nào ở chợ (khu 'stall'), và món đang chọn mua trong quầy. */
  stallView: string | null;
  buyItem: string | null;
  /** Đang mở hướng dẫn chơi (số trang), null = đóng. */
  guide: number | null;
  /** Cuốn lịch (nút 📅 trên đồng hồ): số mùa lệch so với mùa hiện tại đang xem, null = đóng. Mở lịch thì game tạm dừng. */
  calendar: number | null;
  /** Hộp đổi tên quán đang mở (giữ tên lúc mở làm giá trị ban đầu), null = đóng. Thay cho window.prompt (điện thoại / app cài lên
   *  màn hình chính / trình duyệt trong Zalo, Messenger hay chặn hộp prompt nên bấm không thấy gì). */
  rename: string | null;
  /** Hộp đổi tên đang đổi tên gì: quán (biển hiệu) hay chủ quán (tên trên đầu nhân vật). */
  renameKind: 'shop' | 'owner';
  /**
   * Nội thất đang xem trước trong quán ở bảng Siêu thị, mỗi loại (sàn / tường / bàn ghế) một món (DecorDef id) - xem cùng lúc
   * để phối màu; chưa mua, chỉ tô lại màu; đóng bảng là thôi.
   */
  decorPreview?: Partial<Record<string, string>> | null;
  /** Đang ở màn xem trước nội thất toàn quán (ẩn HUD + bảng Siêu thị, chỉ còn cảnh 3D và thanh xem trước). */
  decorView?: boolean;
  /** Màu xe đang xem thử ở bảng bên phải của xe (chưa mua): ô → chỉ số mẫu; null = không xem thử. */
  cartPreview?: Partial<Record<'awning' | 'body' | 'cloth', number>> | null;
  /** Tab đang xem ở dialog Thực đơn: món đang có / món chưa học. */
  menuTab?: 'have' | 'learn';
  /** Món (id) đang được nhấn trong tab Món chưa học: vừa mở khóa, bấm "Xem thử" ở thông báo. */
  menuFocus?: string[] | null;
  /** Tab đang mở ở dialog Siêu thị (đồ trang trí, thú cưng, bàn, sàn / tường / bàn ghế, thiết bị, nâng hạng). */
  shopTab?: string;
  /** Tab đang mở ở dialog Kho (một nhóm nguyên liệu, hoặc 'gifts' = quà / đồ trang trí cất kho). */
  invTab?: string;
}

/**
 * Một bảng trong ngăn kéo bên phải. Thêm panel mới: viết file trong thư mục này rồi thêm vào mảng `panels` ở index.ts.
 * render() phải là hàm thuần: chỉ đọc game.state, trả về HTML; tương tác qua cmd()/ui() trong dom.ts.
 */
export interface Panel {
  id: string;
  label: string;
  icon: string;
  /** Số hiện trên nút mở panel (0 = ẩn). */
  badge?(game: Game): number;
  /** Hiện thành dialog lớn giữa màn hình (thay cho ngăn kéo bên phải). */
  modal?: boolean;
  render(game: Game, ui: UiState): string;
}
