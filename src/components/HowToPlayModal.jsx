import React, { useEffect } from 'react';
import {
  X,
  ShoppingBasket,
  Users,
  CupSoda,
  BookOpen,
  Sparkles,
  MessageCircleHeart,
} from 'lucide-react';

const GUIDE_CARDS = [
  {
    stepNum: '1',
    title: '1. Đi chợ sáng cùng cô Khánh (Ms. Khanh)',
    description: (
      <>
        Chọn lượng nguyên liệu tươi và khéo léo dùng tiếng Anh thương lượng giá tốt trước khi mở cửa.
      </>
    ),
    icon: ShoppingBasket,
    cardStyle: 'bg-mint-50/95 border-mint-200',
    iconBoxStyle: 'bg-white border-mint-300 text-mint-600',
    badgeStyle: 'bg-mint-500 text-white',
  },
  {
    stepNum: '2',
    title: '2. Đón khách & Giao đơn BobaGo',
    description: (
      <>
        Chạm vào các bạn học sinh tại bàn hoặc shipper{' '}
        <strong className="font-bold text-blush-600">Jayden</strong> khi có đơn giao gấp; trả lời
        đúng câu hỏi tiếng Anh để mở khóa nguyên liệu pha chế.
      </>
    ),
    icon: Users,
    cardStyle: 'bg-blush-50/90 border-blush-200',
    iconBoxStyle: 'bg-white border-blush-300 text-blush-500',
    badgeStyle: 'bg-blush-500 text-white',
  },
  {
    stepNum: '3',
    title: '3. Trổ tài tại Quầy Pha Chế',
    description: (
      <>
        Đong đúng cỡ ly (S/M/L), rót cốt trà, thêm đá/đường và topping chuẩn công thức khách gọi để
        nhận xu thưởng và giữ chuỗi đúng giờ.
      </>
    ),
    icon: CupSoda,
    cardStyle: 'bg-cream-100/95 border-amber-200',
    iconBoxStyle: 'bg-white border-amber-300 text-amber-600',
    badgeStyle: 'bg-amber-500 text-white',
  },
  {
    stepNum: '4',
    title: '4. Giải mã Menu Lab & Góc Tự Học',
    description: (
      <>
        Tích lũy xu và vượt qua thử thách{' '}
        <strong className="font-bold text-sky-700">3 câu hỏi liên tiếp</strong> để mở khóa thêm trà
        sữa/topping mới, hoặc ghé kệ{' '}
        <strong className="font-bold text-sky-700">Self-Learning</strong> luyện nghe &amp; đọc hiểu
        tự do.
      </>
    ),
    icon: BookOpen,
    cardStyle: 'bg-sky-50/95 border-sky-200',
    iconBoxStyle: 'bg-white border-sky-300 text-sky-600',
    badgeStyle: 'bg-sky-500 text-white',
  },
];

export default function HowToPlayModal({ onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      data-testid="how-to-play-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-2.5 sm:p-4 overflow-x-hidden"
      onClick={() => onClose?.()}
    >
      <div
        className="w-full max-w-[460px] max-h-[88vh] flex flex-col rounded-[28px] bg-gradient-to-b from-cream-50 via-mint-50/45 to-cream-50 border-4 border-mint-300 shadow-2xl overflow-hidden animate-customer-sit"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Compact Header Strip */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-gradient-to-r from-mint-100 via-cream-50 to-blush-100 border-b border-mint-200 shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-mint-300 px-2.5 py-1 text-[11px] font-bold text-mint-700 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-mint-600 shrink-0" />
            <span>Mở Đầu Cốt Truyện &amp; Cẩm Nang Chủ Quán</span>
          </span>

          <button
            type="button"
            data-testid="how-to-play-close-btn"
            onClick={() => onClose?.()}
            aria-label="Đóng hướng dẫn"
            className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-full bg-white text-slate-500 hover:text-slate-700 border border-mint-200 shadow-xs flex items-center justify-center active:scale-90 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Story Prologue + 4 Comic Cards */}
        <div className="flex-1 min-h-0 overflow-y-auto thin-scroll p-3 sm:p-4 space-y-3">
          {/* Story Prologue Invitation / Poke Speech Card */}
          <div
            data-testid="how-to-play-prologue"
            className="rounded-2xl bg-gradient-to-br from-mint-100/90 via-cream-50 to-blush-100/80 border-2 border-mint-300 p-3 shadow-pixar-sm space-y-2.5"
          >
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-white border-2 border-mint-300 p-1 shadow-sm shrink-0 flex items-center justify-center overflow-hidden">
                <img
                  src="/poke/poke-wave.png"
                  alt="Chú mèo Poke đội nón xanh MintMilk"
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-blush-100 border border-blush-200 px-2 py-0.5 text-[10.5px] font-bold text-blush-700">
                  <MessageCircleHeart className="w-3 h-3 shrink-0" />
                  <span>Thư mời từ Mèo Poke</span>
                </span>
                <h2
                  id="how-to-play-title"
                  className="font-display text-base sm:text-lg font-bold text-slate-800 leading-snug"
                >
                  Chào mừng đến với MintMilk Boba Lab! 🧋
                </h2>
              </div>
            </div>

            <div className="relative rounded-2xl bg-white/95 border border-mint-200 px-3 py-2.5 shadow-xs">
              <p className="text-[12.5px] sm:text-[13px] font-semibold text-slate-700 leading-relaxed italic">
                &ldquo;Chú mèo <strong className="font-bold text-mint-700">Poke</strong> vừa nhượng
                lại cho bạn tiệm trà sữa <strong className="font-bold text-mint-700">MintMilk</strong>{' '}
                nhỏ xinh nằm ngay góc phố học đường! Tuy nhiên, để quán trở thành thương hiệu{' '}
                <strong className="font-bold text-blush-600">Boba Legend</strong> nức tiếng, mọi
                công thức bí truyền đều cần được giải mã bằng tri thức tiếng Anh. Bạn đã sẵn sàng
                vừa trổ tài pha chế, vừa chinh phục tiếng Anh để đưa MintMilk vươn tầm chưa?&rdquo;
              </p>
            </div>
          </div>

          {/* Section Title */}
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display text-xs sm:text-sm font-bold text-mint-800 tracking-wide uppercase">
              Cẩm nang 4 bước làm chủ quán
            </h3>
            <span className="text-[11px] font-bold text-blush-500">4 bước dễ nhớ</span>
          </div>

          {/* 4 Pastel Comic-Style Guide Cards */}
          <div className="space-y-2.5">
            {GUIDE_CARDS.map((card) => {
              const CardIcon = card.icon;
              return (
                <div
                  key={card.stepNum}
                  data-testid={`how-to-play-step-${card.stepNum}`}
                  className={`rounded-2xl border-2 p-3 shadow-pixar-sm flex items-start gap-3 transition-transform ${card.cardStyle}`}
                >
                  <div className="relative shrink-0">
                    <div
                      className={`w-11 h-11 rounded-2xl border-2 flex items-center justify-center shadow-xs ${card.iconBoxStyle}`}
                    >
                      <CardIcon className="w-5 h-5" />
                    </div>
                    <span
                      className={`absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center border-2 border-white shadow-xs ${card.badgeStyle}`}
                    >
                      {card.stepNum}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <h4 className="font-display text-[13px] sm:text-sm font-bold text-slate-800 leading-snug">
                      {card.title}
                    </h4>
                    <p className="text-[12px] sm:text-[12.5px] font-medium text-slate-600 leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Bottom CTA */}
        <div className="px-3.5 sm:px-4 py-3 bg-white/95 border-t border-mint-200 shrink-0">
          <button
            type="button"
            data-testid="how-to-play-start-btn"
            onClick={() => onClose?.()}
            className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-emerald-500 via-mint-500 to-teal-500 hover:from-emerald-600 hover:via-mint-600 hover:to-teal-600 text-white font-display text-sm sm:text-base font-bold shadow-[0_5px_0_rgba(16,185,129,0.28),0_10px_20px_rgba(16,185,129,0.22)] border-2 border-white/85 flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <span>✨ Nhận Tiệm &amp; Khai Trương Ngay!</span>
          </button>
        </div>
      </div>
    </div>
  );
}
