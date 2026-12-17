import { useMemo, useState } from 'react';
import { Header } from '../components/Header';
import { DownloadIcon, EditIcon, TrashIcon } from '../components/Icons';
import { AdminPinGate } from '../components/admin/AdminPinGate';
import { DailyOpsTab } from '../components/admin/DailyOpsTab';
import { EditBookingModal } from '../components/admin/EditBookingModal';
import { SlotMatrixTab } from '../components/admin/SlotMatrixTab';
import { TodoQuotesTab } from '../components/admin/TodoQuotesTab';
import { ADMIN_CONFIG, CAMP_DATES } from '../config/campConfig';
import { useBookingStore } from '../hooks/useBookingStore';
import type { BookingRecord, UpdateBookingInput } from '../types/booking';
import {
  exportBookingsToCsv,
  formatCompactTimeRanges,
  formatDateWithWeekday,
  getPlanDisplayLabel,
} from '../utils/bookingRules';

interface AdminPageProps {
  onNavigate: (path: string) => void;
}

type AdminTab = 'matrix' | 'daily' | 'todos' | 'list';

export function AdminPage({ onNavigate }: AdminPageProps) {
  const { state, repository } = useBookingStore();
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(ADMIN_CONFIG.SESSION_STORAGE_KEY) === '1';
  });
  const [activeTab, setActiveTab] = useState<AdminTab>('matrix');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingBooking, setEditingBooking] = useState<BookingRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const stats = useMemo(() => {
    const totalBookings = state.bookings.length;
    const totalHours = state.bookings.reduce((sum, b) => sum + b.totalHours, 0);
    const totalLunchBoxes = state.bookings.reduce(
      (sum, b) => sum + (b.needLunch ? b.lunchDates.length : 0),
      0,
    );
    const pendingQuotesOrTopUps = state.bookings.filter(
      (b) =>
        b.adminStatus !== 'confirmed' &&
        (b.isProjectPromoEligible || b.memberType === 'new' || b.anniversaryGiftClaimed),
    ).length;
    return { totalBookings, totalHours, totalLunchBoxes, pendingQuotesOrTopUps };
  }, [state.bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return state.bookings;
    return state.bookings.filter(
      (b) =>
        b.studentName.toLowerCase().includes(q) ||
        b.parentName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q),
    );
  }, [state.bookings, searchQuery]);

  const handleExportCsv = () => {
    const csvContent = exportBookingsToCsv(state.bookings);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    link.href = url;
    link.download = `hengxing-winter-2027-bookings-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`已匯出 ${state.bookings.length} 筆預約資料（UTF-8 BOM CSV）`);
  };

  const handleDeleteBooking = async (booking: BookingRecord) => {
    const ok = window.confirm(
      `確定要刪除「${booking.studentName}」（${booking.id}，共 ${booking.totalHours}H）的預約嗎？刪除後名額將立即釋放。`,
    );
    if (!ok) return;
    await repository.deleteBookingAtomic(booking.id);
    showToast(`已刪除 ${booking.studentName} 的預約並釋出名額`);
  };

  const handleSaveEdit = async (id: string, patch: UpdateBookingInput) => {
    await repository.updateBookingAtomic(id, patch);
    showToast('已更新預約資料');
  };

  const handleToggleStatus = async (booking: BookingRecord) => {
    const nextStatus = booking.adminStatus === 'confirmed' ? 'pending' : 'confirmed';
    await repository.updateBookingAtomic(booking.id, { adminStatus: nextStatus });
    showToast(
      nextStatus === 'confirmed'
        ? `已將 ${booking.studentName} 標記為已核對`
        : `已將 ${booking.studentName} 標回待處理`,
    );
  };

  const handleSeedDemo = async () => {
    if (!repository.seedDemoBookings) return;
    if (
      state.bookings.length > 0 &&
      !window.confirm('載入示範資料將會覆蓋目前本機的測試資料，確定要繼續嗎？')
    ) {
      return;
    }
    await repository.seedDemoBookings();
    showToast('已載入 5 筆示範預約（含 1/21 10:00 額滿 5/5 與專案優惠案例）');
  };

  const handleClearAll = async () => {
    if (!repository.clearAllBookings) return;
    if (!window.confirm('確定要清空所有本機預約資料嗎？此操作無法復原。')) return;
    await repository.clearAllBookings();
    showToast('已清空所有測試預約資料');
  };

  const handleLock = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(ADMIN_CONFIG.SESSION_STORAGE_KEY);
    }
    setUnlocked(false);
  };

  return (
    <div className="app-shell">
      <Header mode="admin" onNavigate={onNavigate} />

      <main className="admin-container">
        {!unlocked ? (
          <AdminPinGate onUnlock={() => setUnlocked(true)} />
        ) : (
          <>
            {/* 頂部工具列 */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 14,
              }}
            >
              <div>
                <h1 className="section-title" style={{ fontSize: 20 }}>
                  教練管理後台（2027 寒假自主訓練）
                </h1>
                <p className="section-desc">
                  資料模式：{repository.providerName === 'local' ? 'localStorage MVP 模擬資料庫' : 'Firebase Firestore'}
                </p>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  id="admin-export-csv-btn"
                  className="btn btn-primary btn-sm"
                  onClick={handleExportCsv}
                >
                  <DownloadIcon size={15} />
                  <span>匯出 CSV（Excel 不亂碼）</span>
                </button>
                {ADMIN_CONFIG.SHOW_DEMO_TOOLS &&
                  repository.providerName === 'local' &&
                  repository.seedDemoBookings && (
                    <button
                      type="button"
                      id="admin-seed-demo-btn"
                      className="btn btn-outline btn-sm"
                      onClick={handleSeedDemo}
                    >
                      載入示範資料
                    </button>
                  )}
                {ADMIN_CONFIG.SHOW_DEMO_TOOLS &&
                  repository.providerName === 'local' &&
                  repository.clearAllBookings &&
                  state.bookings.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={handleClearAll}
                    >
                      清空資料
                    </button>
                  )}
                <button type="button" className="btn btn-outline btn-sm" onClick={handleLock}>
                  鎖定登出
                </button>
              </div>
            </div>

            {/* KPI 統計卡片 */}
            <div className="admin-kpi-grid">
              <div className="admin-kpi-card">
                <div className="admin-kpi-label">總預約人數（筆）</div>
                <div className="admin-kpi-num">{stats.totalBookings}</div>
              </div>
              <div className="admin-kpi-card">
                <div className="admin-kpi-label">總預約時數</div>
                <div className="admin-kpi-num" style={{ color: 'var(--brand-orange)' }}>
                  {stats.totalHours}H
                </div>
              </div>
              <div className="admin-kpi-card">
                <div className="admin-kpi-label">總代訂便當數</div>
                <div className="admin-kpi-num">{stats.totalLunchBoxes} 份</div>
              </div>
              <div className="admin-kpi-card">
                <div className="admin-kpi-label">待報價／待核對儲值</div>
                <div className="admin-kpi-num" style={{ color: 'var(--gold-accent)' }}>
                  {stats.pendingQuotesOrTopUps}
                </div>
              </div>
            </div>

            {/* 分頁切換 */}
            <div className="admin-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'matrix'}
                className={`admin-tab ${activeTab === 'matrix' ? 'admin-tab--active' : ''}`}
                onClick={() => setActiveTab('matrix')}
              >
                總覽矩陣表
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'daily'}
                className={`admin-tab ${activeTab === 'daily' ? 'admin-tab--active' : ''}`}
                onClick={() => setActiveTab('daily')}
              >
                每日執行清單
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'todos'}
                className={`admin-tab ${activeTab === 'todos' ? 'admin-tab--active' : ''}`}
                onClick={() => setActiveTab('todos')}
              >
                專案報價與儲值待辦
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'list'}
                className={`admin-tab ${activeTab === 'list' ? 'admin-tab--active' : ''}`}
                onClick={() => setActiveTab('list')}
              >
                全部預約管理（{state.bookings.length}）
              </button>
            </div>

            {activeTab === 'matrix' && (
              <SlotMatrixTab
                state={state}
                onEditBooking={setEditingBooking}
                onDeleteBooking={handleDeleteBooking}
              />
            )}

            {activeTab === 'daily' && <DailyOpsTab bookings={state.bookings} />}

            {activeTab === 'todos' && (
              <TodoQuotesTab
                bookings={state.bookings}
                onToggleStatus={handleToggleStatus}
                onEditBooking={setEditingBooking}
              />
            )}

            {activeTab === 'list' && (
              <section className="card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                    marginBottom: 14,
                  }}
                >
                  <h2 className="section-title" style={{ fontSize: 16.5 }}>
                    全部預約名單（可修改／刪除）
                  </h2>
                  <input
                    type="search"
                    className="text-input"
                    style={{ maxWidth: 280, minHeight: 40, fontSize: 14 }}
                    placeholder="搜尋學員、家長、電話或編號..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {filteredBookings.length === 0 ? (
                  <p className="section-desc" style={{ textAlign: 'center', padding: '20px 0' }}>
                    {state.bookings.length === 0
                      ? ADMIN_CONFIG.SHOW_DEMO_TOOLS && repository.providerName === 'local'
                        ? '目前尚無預約資料，可點選上方「載入示範資料」快速體驗後台功能。'
                        : '目前尚無學員預約資料。'
                      : '找不到符合搜尋條件的預約。'}
                  </p>
                ) : (
                  <div className="form-stack" style={{ gap: 10 }}>
                    {filteredBookings.map((b) => (
                      <div
                        key={b.id}
                        style={{
                          padding: 14,
                          borderRadius: 14,
                          border: '1px solid var(--border-light)',
                          background: 'var(--bg-page)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: 10,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div>
                            <strong style={{ fontSize: 16 }}>{b.studentName}</strong>
                            <span style={{ fontSize: 13, color: 'var(--ink-muted)', marginLeft: 8 }}>
                              {b.parentName}・{b.phone}・{b.id}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <span
                              className={`tag ${
                                b.adminStatus === 'confirmed' ? 'tag--success' : 'tag--orange'
                              }`}
                            >
                              {b.adminStatus === 'confirmed' ? '已核對' : '待處理'}
                            </span>
                            {b.isProjectPromoEligible && (
                              <span className="tag tag--gold">🎉 專案優惠資格</span>
                            )}
                            <span className="tag tag--neutral">
                              {b.totalHours}H / {b.selectedDaysCount}天
                            </span>
                          </div>
                        </div>

                        <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                          <strong>方案：</strong>
                          {getPlanDisplayLabel(
                            b.memberType,
                            b.newMemberPlan,
                            b.isProjectPromoEligible,
                          )}{' '}
                          ｜ <strong>目標：</strong>
                          {b.goalGroups.join('、')}
                        </div>

                        <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                          <strong>排課：</strong>
                          {CAMP_DATES.filter((d) => (b.selectedSlots[d.date]?.length ?? 0) > 0)
                            .map(
                              (d) =>
                                `${formatDateWithWeekday(d.date)} ${formatCompactTimeRanges(
                                  b.selectedSlots[d.date],
                                )} (${b.selectedSlots[d.date].length}H)`,
                            )
                            .join('；')}
                        </div>

                        {b.needLunch && b.lunchDates.length > 0 && (
                          <div style={{ fontSize: 12.5, color: 'var(--success-text)' }}>
                            🍱 代訂午餐：{b.lunchDates.map(formatDateWithWeekday).join('、')}
                            {b.dietaryNotes ? `（備註：${b.dietaryNotes}）` : ''}
                          </div>
                        )}

                        {b.anniversaryGiftClaimed && (
                          <div style={{ fontSize: 12.5, color: 'var(--gold-text)' }}>
                            🎁 贈品：{b.anniversaryGiftSummary}（短 T：{b.shirtSize}
                            {b.dobokNote ? `／道服：${b.dobokNote}` : ''}）
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setEditingBooking(b)}
                          >
                            <EditIcon size={14} />
                            <span>修改預約</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => handleDeleteBooking(b)}
                          >
                            <TrashIcon size={14} />
                            <span>刪除預約</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}

        {editingBooking && (
          <EditBookingModal
            booking={editingBooking}
            allBookings={state.bookings}
            onSave={handleSaveEdit}
            onClose={() => setEditingBooking(null)}
          />
        )}

        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}
