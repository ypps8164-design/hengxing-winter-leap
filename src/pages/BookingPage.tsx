import { useEffect, useMemo, useRef, useState } from 'react';
import { BookingForm, type BookingFormValues } from '../components/BookingForm';
import { BookingReceiptCard } from '../components/BookingReceiptCard';
import { Header } from '../components/Header';
import { HeroBanner } from '../components/HeroBanner';
import { ExternalLinkIcon, LockIcon } from '../components/Icons';
import { SlotPicker } from '../components/SlotPicker';
import { StickyFooter } from '../components/StickyFooter';
import { CAMP_DATES, CAMP_INFO } from '../config/campConfig';
import { useBookingStore } from '../hooks/useBookingStore';
import { SlotCapacityExceededError } from '../services/bookingRepository';
import type { BookingRecord, SelectedSlotsByDate } from '../types/booking';
import {
  clearBookingDraft,
  loadBookingDraft,
  pruneFullSlotsFromSelection,
  saveBookingDraft,
} from '../utils/bookingDraftStorage';
import {
  evaluateBookingRules,
  formatDateWithWeekday,
  getGiftEligibility,
  isAnniversaryGiftPeriod,
  isBookingDeadlinePassed,
  parseSlotKey,
} from '../utils/bookingRules';

interface BookingPageProps {
  onNavigate: (path: string) => void;
}

const INITIAL_FORM_VALUES: BookingFormValues = {
  studentName: '',
  parentName: '',
  phone: '',
  goalGroups: [],
  memberType: 'existing',
  newMemberPlan: null,
  needLunch: false,
  lunchDates: [],
  dietaryNotes: '',
  anniversaryGiftClaimed: true,
  shirtSize: '',
  dobokNote: '',
};

export function BookingPage({ onNavigate }: BookingPageProps) {
  const { state, repository } = useBookingStore();

  const initialDraft = useMemo(() => loadBookingDraft(INITIAL_FORM_VALUES), []);
  const [selectedSlots, setSelectedSlots] = useState<SelectedSlotsByDate>(
    () => initialDraft?.selectedSlots ?? {},
  );
  const [activeDate, setActiveDate] = useState<string>(
    () => initialDraft?.activeDate ?? CAMP_DATES[0].date,
  );
  const [formValues, setFormValues] = useState<BookingFormValues>(
    () => initialDraft?.formValues ?? INITIAL_FORM_VALUES,
  );
  const [draftRestoredNotice, setDraftRestoredNotice] = useState<boolean>(
    () => initialDraft !== null,
  );
  const [prunedSlotNotice, setPrunedSlotNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedBooking, setCompletedBooking] = useState<BookingRecord | null>(null);

  // 每 30 秒重新校對台灣時間（UTC+8），確保跨過 1/10 或 1/20 23:59 時畫面自動更新
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const deadlinePassed = isBookingDeadlinePassed(now);
  const isAnniversaryActive = isAnniversaryGiftPeriod(now);

  const evaluation = useMemo(() => evaluateBookingRules(selectedSlots), [selectedSlots]);

  // 持續自動儲存草稿，並於切換外部連結／背景化（visibilitychange / pagehide）時強制寫入，確保查完時數返回不遺失
  const latestDraftRef = useRef({ selectedSlots, activeDate, formValues, completedBooking });
  latestDraftRef.current = { selectedSlots, activeDate, formValues, completedBooking };

  useEffect(() => {
    if (completedBooking) return;
    saveBookingDraft({
      selectedSlots,
      activeDate,
      formValues,
      updatedAt: new Date().toISOString(),
    });
  }, [selectedSlots, activeDate, formValues, completedBooking]);

  useEffect(() => {
    const flushDraft = () => {
      const snap = latestDraftRef.current;
      if (snap.completedBooking) return;
      saveBookingDraft({
        selectedSlots: snap.selectedSlots,
        activeDate: snap.activeDate,
        formValues: snap.formValues,
        updatedAt: new Date().toISOString(),
      });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushDraft();
    };
    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // 若草稿中某些時段於離開期間被他人搶滿（5/5），自動剔除並提示家長，其餘已選時段與資料完整保留
  useEffect(() => {
    if (completedBooking) return;
    const { cleanedSlots, removedKeys } = pruneFullSlotsFromSelection(
      selectedSlots,
      state.slotOccupancy,
    );
    if (removedKeys.length > 0) {
      setSelectedSlots(cleanedSlots);
      const readable = removedKeys
        .map((k) => {
          const { date, slotId } = parseSlotKey(k);
          return `${formatDateWithWeekday(date)} ${slotId}`;
        })
        .join('、');
      setPrunedSlotNotice(
        `提醒：以下原選時段剛已額滿（5/5），系統已自動為您移除並保留其餘草稿：${readable}`,
      );
    }
  }, [state.slotOccupancy, selectedSlots, completedBooking]);

  // 同步跨午休訂餐日期清單：移除已取消 12:00–13:00 的日期，並在已勾選代訂時自動補上新跨午休日期
  useEffect(() => {
    setFormValues((prev) => {
      const eligibleSet = new Set(evaluation.lunchEligibleDates);
      if (evaluation.lunchEligibleDates.length === 0) {
        if (!prev.needLunch && prev.lunchDates.length === 0) return prev;
        return { ...prev, needLunch: false, lunchDates: [] };
      }

      const pruned = prev.lunchDates.filter((d) => eligibleSet.has(d));
      if (!prev.needLunch) {
        if (pruned.length === prev.lunchDates.length) return prev;
        return { ...prev, lunchDates: pruned };
      }

      const merged = Array.from(new Set([...pruned, ...evaluation.lunchEligibleDates])).sort();
      if (
        merged.length === prev.lunchDates.length &&
        merged.every((d, i) => d === prev.lunchDates[i])
      ) {
        return prev;
      }
      return { ...prev, lunchDates: merged };
    });
  }, [evaluation.lunchEligibleDates]);

  const handleToggleSlot = (date: string, slotId: string) => {
    setErrorMessage(null);
    setPrunedSlotNotice(null);
    setSelectedSlots((prev) => {
      const current = prev[date] ?? [];
      const exists = current.includes(slotId);
      const nextDaySlots = exists
        ? current.filter((id) => id !== slotId)
        : [...current, slotId];

      if (nextDaySlots.length === 0) {
        const clone = { ...prev };
        delete clone[date];
        return clone;
      }
      return { ...prev, [date]: nextDaySlots };
    });
  };

  const handleClearDate = (date: string) => {
    setSelectedSlots((prev) => {
      const clone = { ...prev };
      delete clone[date];
      return clone;
    });
  };

  const handleResetDraft = () => {
    clearBookingDraft();
    setSelectedSlots({});
    setFormValues(INITIAL_FORM_VALUES);
    setActiveDate(CAMP_DATES[0].date);
    setDraftRestoredNotice(false);
    setPrunedSlotNotice(null);
    setErrorMessage(null);
  };

  const handleFormChange = <K extends keyof BookingFormValues>(
    field: K,
    value: BookingFormValues[K],
  ) => {
    setErrorMessage(null);
    setFormValues((prev) => ({ ...prev, [field]: value }));
  };

  const handleStickyAction = () => {
    if (evaluation.totalHours === 0) {
      document.getElementById('slot-picker-section')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      document.getElementById('booking-form-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSubmit = async () => {
    setErrorMessage(null);

    // 送出瞬間再次以嚴格台灣時間（UTC+8）檢查截止與贈品期
    const submitTime = new Date();
    setNow(submitTime);
    if (isBookingDeadlinePassed(submitTime)) {
      setErrorMessage('排課已於台灣時間 2027/01/20 23:59 截止，請洽官方 LINE@ 專人協助。');
      return;
    }

    const giftActiveNow = isAnniversaryGiftPeriod(submitTime);

    if (evaluation.totalHours === 0) {
      setErrorMessage('請先於上方選擇至少一個上課時段。');
      document.getElementById('slot-picker-section')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (!formValues.studentName.trim()) {
      setErrorMessage('請填寫學員姓名。');
      return;
    }
    if (!formValues.parentName.trim()) {
      setErrorMessage('請填寫家長稱呼。');
      return;
    }
    if (!formValues.phone.trim()) {
      setErrorMessage('請填寫聯絡電話。');
      return;
    }
    if (formValues.goalGroups.length === 0) {
      setErrorMessage('請至少勾選一項目標分組。');
      return;
    }
    if (formValues.memberType === 'new' && !formValues.newMemberPlan) {
      setErrorMessage('請選擇儲值或專案報價方案。');
      return;
    }

    const giftEligibility = getGiftEligibility(
      formValues.memberType,
      formValues.newMemberPlan,
      evaluation.isProjectPromoEligible,
    );
    if (
      giftActiveNow &&
      giftEligibility.eligible &&
      formValues.anniversaryGiftClaimed &&
      !formValues.shirtSize
    ) {
      setErrorMessage('請選擇週年慶贈品短 T 尺寸。');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await repository.createBookingAtomic({
        studentName: formValues.studentName,
        parentName: formValues.parentName,
        phone: formValues.phone,
        goalGroups: formValues.goalGroups,
        memberType: formValues.memberType,
        newMemberPlan: formValues.memberType === 'new' ? formValues.newMemberPlan : null,
        selectedSlots,
        needLunch: formValues.needLunch,
        lunchDates: formValues.needLunch ? formValues.lunchDates : [],
        dietaryNotes: formValues.dietaryNotes,
        anniversaryGiftClaimed:
          giftActiveNow && giftEligibility.eligible && formValues.anniversaryGiftClaimed,
        shirtSize: formValues.shirtSize,
        dobokNote: formValues.dobokNote,
        submittedAt: submitTime,
      });

      clearBookingDraft();
      setDraftRestoredNotice(false);
      setPrunedSlotNotice(null);
      setCompletedBooking(created);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof SlotCapacityExceededError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('送出預約時發生錯誤，請稍後再試。');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartNewBooking = () => {
    clearBookingDraft();
    setCompletedBooking(null);
    setSelectedSlots({});
    setFormValues(INITIAL_FORM_VALUES);
    setActiveDate(CAMP_DATES[0].date);
    setDraftRestoredNotice(false);
    setPrunedSlotNotice(null);
    setErrorMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-shell">
      <Header mode="parent" onNavigate={onNavigate} />

      <main className="page-container">
        {completedBooking ? (
          <BookingReceiptCard
            booking={completedBooking}
            onStartNewBooking={handleStartNewBooking}
          />
        ) : (
          <>
            <HeroBanner isAnniversaryActive={isAnniversaryActive} />

            {deadlinePassed ? (
              <section className="card" style={{ textAlign: 'center', padding: '28px 20px' }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 16,
                    background: 'var(--brand-orange-soft)',
                    color: 'var(--brand-orange)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 12,
                  }}
                >
                  <LockIcon size={24} />
                </div>
                <h2 className="section-title" style={{ marginBottom: 8 }}>
                  排課已截止，請洽 LINE@ 專人協助
                </h2>
                <p className="section-desc" style={{ marginBottom: 18 }}>
                  線上排課已於 {CAMP_INFO.deadlineDisplay}（台灣時間）截止。如需查詢候補名額或調整時段，請直接聯繫官方 LINE@ 專人協助。
                </p>
                <a
                  href={CAMP_INFO.lineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-full"
                >
                  <span>開啟官方 LINE@ 專人協助</span>
                  <ExternalLinkIcon size={16} />
                </a>
              </section>
            ) : (
              <>
                {draftRestoredNotice && (
                  <div
                    id="draft-restored-banner"
                    className="rule-banner"
                    style={{
                      marginTop: 0,
                      marginBottom: 12,
                      background: '#FFFFFF',
                      border: '1px solid var(--border-strong)',
                      color: 'var(--ink-secondary)',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                    role="status"
                  >
                    <span>💾 已自動為您保留先前的選課草稿，可繼續完成預約。</span>
                    <button
                      type="button"
                      className="clear-day-btn"
                      onClick={handleResetDraft}
                    >
                      重設草稿
                    </button>
                  </div>
                )}

                {prunedSlotNotice && (
                  <div className="alert-error" role="alert">
                    {prunedSlotNotice}
                  </div>
                )}

                <SlotPicker
                  activeDate={activeDate}
                  onChangeActiveDate={setActiveDate}
                  selectedSlots={selectedSlots}
                  slotOccupancy={state.slotOccupancy}
                  evaluation={evaluation}
                  onToggleSlot={handleToggleSlot}
                  onClearDate={handleClearDate}
                />

                <BookingForm
                  values={formValues}
                  evaluation={evaluation}
                  isAnniversaryActive={isAnniversaryActive}
                  errorMessage={errorMessage}
                  isSubmitting={isSubmitting}
                  onChange={handleFormChange}
                  onSubmit={handleSubmit}
                />
              </>
            )}
          </>
        )}

        <footer className="footer-credit">
          <div>
            {CAMP_INFO.organizer}｜{CAMP_INFO.address}
          </div>
          <div style={{ marginTop: 4 }}>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/admin');
              }}
            >
              教練管理後台
            </a>
          </div>
        </footer>
      </main>

      {!completedBooking && !deadlinePassed && (
        <StickyFooter evaluation={evaluation} onActionClick={handleStickyAction} />
      )}
    </div>
  );
}
