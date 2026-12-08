/**
 * UploadPage.jsx — Electronic Receipt OCR & Manual Expense Workbench
 */

import { useState, useRef, useEffect } from 'react';
import { tripAPI, expenseAPI } from '../../api/client.js';
import {
    Upload, FileImage, RefreshCw, Rocket, CheckCircle,
    Bot, Link2, AlertTriangle, XCircle,
    Store, Hash, Calendar, Receipt, CreditCard, FileText,
    PenLine, Zap, User, Users, Briefcase, ArrowRight, Loader2, ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { compressImage, formatFileSize } from '../../utils/imageCompressor.js';
import { getTxUrl } from '../../utils/explorer.js';
import { getCategoryLabel } from '../../utils/categoryHelper.js';
import './UploadPage.css';

const INVOICE_TYPES = [
    { value: 'food_drink', label: 'Ăn uống' },
    { value: 'transport', label: 'Di chuyển' },
    { value: 'hotel', label: 'Khách sạn' },
    { value: 'office_supplies', label: 'Văn phòng phẩm' },
    { value: 'fuel', label: 'Xăng dầu' },
    { value: 'telecom', label: 'Viễn thông' },
    { value: 'other', label: 'Khác' },
];

export default function UploadPage() {
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [tripId, setTripId] = useState('');
    const [trips, setTrips] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [compressing, setCompressing] = useState(false);
    const [compressionInfo, setCompressionInfo] = useState(null);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');
    const [dragActive, setDragActive] = useState(false);
    const [userNote, setUserNote] = useState('');
    const inputRef = useRef(null);
    const toast = useToast();
    const [activeTab, setActiveTab] = useState('upload');
    const [manualForm, setManualForm] = useState({
        tripId: '', amount: '', invoiceType: 'food_drink',
        storeName: '', taxId: '', invoiceDate: '', userNote: '',
    });
    const [manualSubmitting, setManualSubmitting] = useState(false);
    const [manualResult, setManualResult] = useState(null);

    useEffect(() => {
        tripAPI.list().then((res) => setTrips(res.data || [])).catch(() => {});
    }, []);

    const { user } = useAuth();
    const [tripFilter, setTripFilter] = useState('all');

    const isManagerOrAdmin = user?.role === 'MANAGER' || user?.role === 'ADMIN';
    const myTrips = trips.filter((t) => t.userId === user?.id);
    const otherTrips = trips.filter((t) => t.userId !== user?.id);

    const tripsByEmployee = otherTrips.reduce((acc, t) => {
        const empName = t.user?.name || 'Nhân viên';
        if (!acc[empName]) acc[empName] = [];
        acc[empName].push(t);
        return acc;
    }, {});

    const selectedUploadTrip = trips.find((t) => t.id === tripId);
    const selectedManualTrip = trips.find((t) => t.id === manualForm.tripId);

    const formatTripDate = (d) => (d ? new Date(d).toLocaleDateString('vi-VN') : '');

    const renderTripOptions = (filter) => {
        if (!isManagerOrAdmin) {
            return (
                <>
                    <option value="">— Chọn chuyến công tác —</option>
                    {trips.map((t) => (
                        <option key={t.id} value={t.id}>
                            {t.destination} ({formatTripDate(t.startDate)} - {formatTripDate(t.endDate)})
                        </option>
                    ))}
                </>
            );
        }

        if (filter === 'mine') {
            return (
                <>
                    <option value="">— Chọn chuyến của bạn —</option>
                    {myTrips.length === 0 ? (
                        <option disabled value="">(Bạn chưa có chuyến công tác nào)</option>
                    ) : (
                        myTrips.map((t) => (
                            <option key={t.id} value={t.id}>
                                [Của tôi] {t.destination} ({formatTripDate(t.startDate)} - {formatTripDate(t.endDate)})
                            </option>
                        ))
                    )}
                </>
            );
        }

        if (filter === 'employees') {
            return (
                <>
                    <option value="">— Chọn chuyến của nhân viên —</option>
                    {otherTrips.length === 0 ? (
                        <option disabled value="">(Chưa có chuyến công tác nào của nhân viên)</option>
                    ) : (
                        Object.entries(tripsByEmployee).map(([empName, empTrips]) => (
                            <optgroup key={empName} label={`Nhân viên: ${empName}`}>
                                {empTrips.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        [{empName}] {t.destination} ({formatTripDate(t.startDate)} - {formatTripDate(t.endDate)})
                                    </option>
                                ))}
                            </optgroup>
                        ))
                    )}
                </>
            );
        }

        return (
            <>
                <option value="">— Chọn chuyến công tác —</option>
                {myTrips.length > 0 && (
                    <optgroup label="── Chuyến công tác của tôi ──">
                        {myTrips.map((t) => (
                            <option key={t.id} value={t.id}>
                                [Của tôi] {t.destination} ({formatTripDate(t.startDate)} - {formatTripDate(t.endDate)})
                            </option>
                        ))}
                    </optgroup>
                )}
                {Object.keys(tripsByEmployee).length > 0 && (
                    Object.entries(tripsByEmployee).map(([empName, empTrips]) => (
                        <optgroup key={empName} label={`── Nhân viên: ${empName} ──`}>
                            {empTrips.map((t) => (
                                <option key={t.id} value={t.id}>
                                    [{empName}] {t.destination} ({formatTripDate(t.startDate)} - {formatTripDate(t.endDate)})
                                </option>
                            ))}
                        </optgroup>
                    ))
                )}
            </>
        );
    };

    const renderSelectedTripBadge = (trip) => {
        if (!trip) return null;
        const isMine = trip.userId === user?.id;
        return (
            <div className="trip-summary-pill">
                <div className="trip-summary-pill__top">
                    <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>
                        {trip.destination}
                    </span>
                    {isManagerOrAdmin && (
                        isMine ? (
                            <span className="badge badge-info">
                                <User size={12} aria-hidden="true" /> Chuyến của tôi
                            </span>
                        ) : (
                            <span className="badge badge-warning">
                                <Users size={12} aria-hidden="true" /> {trip.user?.name || 'Nhân viên'}
                            </span>
                        )
                    )}
                </div>
                <div className="trip-summary-pill__meta tabular-nums">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={12} aria-hidden="true" /> {formatTripDate(trip.startDate)} - {formatTripDate(trip.endDate)}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <CreditCard size={12} aria-hidden="true" /> Hạn mức: {Number(trip.budget || 0).toLocaleString('vi-VN')}đ
                    </span>
                    {trip.purpose && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Briefcase size={12} aria-hidden="true" /> {trip.purpose}
                        </span>
                    )}
                </div>
            </div>
        );
    };

    const renderTripFilterPills = () => {
        if (!isManagerOrAdmin) return null;
        return (
            <div className="segmented-tabs">
                <button
                    type="button"
                    className={`segmented-tab ${tripFilter === 'all' ? 'segmented-tab--active' : ''}`}
                    style={{ padding: '2px 8px', fontSize: 11 }}
                    onClick={() => setTripFilter('all')}
                >
                    Tất cả ({trips.length})
                </button>
                <button
                    type="button"
                    className={`segmented-tab ${tripFilter === 'mine' ? 'segmented-tab--active' : ''}`}
                    style={{ padding: '2px 8px', fontSize: 11 }}
                    onClick={() => setTripFilter('mine')}
                >
                    Của tôi ({myTrips.length})
                </button>
                <button
                    type="button"
                    className={`segmented-tab ${tripFilter === 'employees' ? 'segmented-tab--active' : ''}`}
                    style={{ padding: '2px 8px', fontSize: 11 }}
                    onClick={() => setTripFilter('employees')}
                >
                    Nhân viên ({otherTrips.length})
                </button>
            </div>
        );
    };

    const handleFile = async (f) => {
        if (!f) return;
        const allowed = ['image/jpeg', 'image/png', 'image/webp'];
        if (!allowed.includes(f.type)) {
            setError('Chỉ hỗ trợ ảnh JPG, PNG, WEBP');
            return;
        }
        if (f.size > 20 * 1024 * 1024) {
            setError('File quá lớn (tối đa 20MB)');
            return;
        }

        setError('');
        setResult(null);
        setCompressing(true);

        try {
            const { file: optimizedFile, originalSize, compressedSize, isCompressed } = await compressImage(f);
            setFile(optimizedFile);
            setPreview(URL.createObjectURL(optimizedFile));
            if (isCompressed) {
                setCompressionInfo({
                    original: formatFileSize(originalSize),
                    compressed: formatFileSize(compressedSize),
                    percent: Math.round(((originalSize - compressedSize) / originalSize) * 100),
                });
            } else {
                setCompressionInfo(null);
            }
        } catch {
            setFile(f);
            setPreview(URL.createObjectURL(f));
            setCompressionInfo(null);
        } finally {
            setCompressing(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragActive(false);
        handleFile(e.dataTransfer.files[0]);
    };

    const handleUpload = async () => {
        if (!file) return;
        setUploading(true);
        setError('');

        try {
            const formData = new FormData();
            formData.append('invoice', file);
            if (tripId) formData.append('tripId', tripId);
            if (userNote.trim()) formData.append('userNote', userNote.trim());

            const res = await expenseAPI.upload(formData);
            setResult(res.data);
            toast('Hóa đơn đã được xử lý thành công!', 'success');
        } catch (err) {
            setError(err.message || 'Upload thất bại');
            toast(err.message || 'Upload thất bại', 'error');
        } finally {
            setUploading(false);
        }
    };

    const resetForm = () => {
        setFile(null);
        setPreview(null);
        setCompressionInfo(null);
        setResult(null);
        setError('');
        setTripId('');
        setUserNote('');
        if (inputRef.current) inputRef.current.value = '';
    };

    const formatMoney = (val) => {
        if (!val && val !== 0) return '—';
        return Number(val).toLocaleString('vi-VN') + 'đ';
    };

    const ocrData = result?.ocr?.data || {};
    const isDuplicatePolicy =
        result?.policy?.status === 'DUPLICATE' ||
        result?.policy?.checks?.duplicate_ok === false ||
        Boolean(result?.policy?.details?.duplicate_info);
    const policyStatus = isDuplicatePolicy ? 'duplicate' : result?.policy?.status?.toLowerCase();

    const handleManualSubmit = async (e) => {
        e.preventDefault();
        setManualSubmitting(true);
        setError('');
        try {
            const res = await expenseAPI.manual(manualForm);
            setManualResult(res.data);
            toast('Hóa đơn đã được lưu thành công!', 'success');
        } catch (err) {
            setError(err.message || 'Lỗi tạo hóa đơn');
            toast(err.message || 'Lỗi', 'error');
        } finally {
            setManualSubmitting(false);
        }
    };

    const resetManual = () => {
        setManualForm({ tripId: '', amount: '', invoiceType: 'food_drink', storeName: '', taxId: '', invoiceDate: '', userNote: '' });
        setManualResult(null);
        setError('');
    };

    return (
        <div className="upload-page">
            <div className="upload-header">
                <div>
                    <h1>Quét &amp; Nộp hóa đơn</h1>
                    <p>Tải ảnh hóa đơn để Gemini Vision bóc tách hoặc nhập thủ công vào chuyến công tác.</p>
                </div>

                <div className="segmented-tabs" role="tablist" aria-label="Phương thức tạo hóa đơn">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'upload'}
                        className={`segmented-tab ${activeTab === 'upload' ? 'segmented-tab--active' : ''}`}
                        onClick={() => { setActiveTab('upload'); setError(''); }}
                    >
                        <Upload size={14} aria-hidden="true" /> Quét ảnh OCR
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'manual'}
                        className={`segmented-tab ${activeTab === 'manual' ? 'segmented-tab--active' : ''}`}
                        onClick={() => { setActiveTab('manual'); setError(''); }}
                    >
                        <PenLine size={14} aria-hidden="true" /> Nhập thủ công
                    </button>
                </div>
            </div>

            {activeTab === 'manual' ? (
                <div className="card" style={{ maxWidth: 680 }}>
                    {manualResult ? (
                        <div style={{ textAlign: 'center', padding: 28 }}>
                            <CheckCircle size={44} color="var(--color-success)" style={{ marginBottom: 12 }} />
                            <h3 style={{ marginBottom: 8 }}>Hóa đơn đã được lưu!</h3>
                            <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginBottom: 16 }}>
                                Trạng thái:{' '}
                                <span className={`badge ${manualResult.expense?.status === 'PENDING' ? 'badge-warning' : 'badge-success'}`}>
                                    {manualResult.expense?.status === 'PENDING' ? 'Chờ duyệt' : 'Hoàn ứng'}
                                </span>
                            </p>
                            <button className="btn btn-primary" onClick={resetManual}>Nhập hóa đơn khác</button>
                        </div>
                    ) : (
                        <form onSubmit={handleManualSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Thông tin hóa đơn nhập tay</h3>
                            {error && <div className="upload-error" style={{ marginTop: 0 }}>{error}</div>}
                            <div className="form-group">
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 8, flexWrap: 'wrap' }}>
                                    <label style={{ margin: 0 }}>Chuyến công tác <span className="required-star">*</span></label>
                                    {renderTripFilterPills()}
                                </div>
                                <select
                                    className="form-input"
                                    required
                                    value={manualForm.tripId}
                                    onChange={(e) => setManualForm({ ...manualForm, tripId: e.target.value })}
                                >
                                    {renderTripOptions(tripFilter)}
                                </select>
                                {renderSelectedTripBadge(selectedManualTrip)}
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div className="form-group">
                                    <label>Loại hóa đơn <span className="required-star">*</span></label>
                                    <select
                                        className="form-input"
                                        value={manualForm.invoiceType}
                                        onChange={(e) => setManualForm({ ...manualForm, invoiceType: e.target.value })}
                                    >
                                        {INVOICE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Số tiền (VNĐ) <span className="required-star">*</span></label>
                                    <input
                                        className="form-input tabular-nums"
                                        required
                                        placeholder="150.000"
                                        value={manualForm.amount ? Number(manualForm.amount).toLocaleString('vi-VN') : ''}
                                        onChange={(e) => setManualForm({ ...manualForm, amount: e.target.value.replace(/\D/g, '') })}
                                    />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div className="form-group">
                                    <label>Tên cửa hàng / Nhà cung cấp</label>
                                    <input
                                        className="form-input"
                                        placeholder="VD: Grab, Highlands Coffee"
                                        value={manualForm.storeName}
                                        onChange={(e) => setManualForm({ ...manualForm, storeName: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Mã số thuế</label>
                                    <input
                                        className="form-input"
                                        placeholder="VD: 0312345678"
                                        value={manualForm.taxId}
                                        onChange={(e) => setManualForm({ ...manualForm, taxId: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div className="form-group">
                                    <label>Ngày hóa đơn</label>
                                    <input
                                        className="form-input"
                                        type="date"
                                        value={manualForm.invoiceDate}
                                        onChange={(e) => setManualForm({ ...manualForm, invoiceDate: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Ghi chú</label>
                                    <input
                                        className="form-input"
                                        placeholder="Thông tin giải trình thêm"
                                        value={manualForm.userNote}
                                        onChange={(e) => setManualForm({ ...manualForm, userNote: e.target.value })}
                                    />
                                </div>
                            </div>
                            <button type="submit" className="btn btn-primary" disabled={manualSubmitting} style={{ alignSelf: 'flex-start' }}>
                                {manualSubmitting ? (
                                    <><Loader2 size={15} className="spin" aria-hidden="true" /> Đang xử lý...</>
                                ) : (
                                    <><Rocket size={15} aria-hidden="true" /> Lưu hóa đơn</>
                                )}
                            </button>
                        </form>
                    )}
                </div>
            ) : (
                <div className="upload-grid">
                    {/* Left Workbench */}
                    <div className="card">
                        {!result ? (
                            <>
                                <div
                                    className={`upload-zone ${dragActive ? 'upload-zone--active' : ''} ${preview ? 'upload-zone--has-file' : ''}`}
                                    onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                                    onDragLeave={() => setDragActive(false)}
                                    onDrop={handleDrop}
                                    onClick={() => !preview && inputRef.current?.click()}
                                >
                                    <input
                                        ref={inputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        style={{ display: 'none' }}
                                        onChange={(e) => handleFile(e.target.files[0])}
                                    />
                                    {preview ? (
                                        <div className="upload-preview">
                                            <img src={preview} alt="Hóa đơn" />
                                            {compressionInfo && (
                                                <span className="upload-compress-badge">
                                                    <Zap size={12} aria-hidden="true" />
                                                    Tối ưu Full HD: {compressionInfo.original} <ArrowRight size={11} aria-hidden="true" /> {compressionInfo.compressed} (-{compressionInfo.percent}%)
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                className="btn btn-secondary btn-sm upload-change"
                                                onClick={(e) => { e.stopPropagation(); resetForm(); }}
                                            >
                                                <RefreshCw size={13} aria-hidden="true" /> Đổi ảnh
                                            </button>
                                        </div>
                                    ) : (
                                        <div>
                                            <span className="upload-placeholder__icon">
                                                <FileImage size={26} strokeWidth={1.6} aria-hidden="true" />
                                            </span>
                                            <p className="upload-placeholder__text">
                                                Kéo thả ảnh hóa đơn vào đây
                                            </p>
                                            <p className="upload-placeholder__sub">
                                                Hỗ trợ JPG, PNG, WEBP · Tự động nén tối ưu cho AI OCR
                                            </p>
                                        </div>
                                    )}
                                </div>

                                <div className="form-group" style={{ marginTop: 16 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 8, flexWrap: 'wrap' }}>
                                        <label style={{ margin: 0 }}>Chuyến công tác <span className="required-star">*</span></label>
                                        {renderTripFilterPills()}
                                    </div>
                                    <select
                                        className="form-input"
                                        value={tripId}
                                        onChange={(e) => setTripId(e.target.value)}
                                        required
                                    >
                                        {renderTripOptions(tripFilter)}
                                    </select>
                                    {renderSelectedTripBadge(selectedUploadTrip)}
                                </div>

                                <div className="form-group" style={{ marginTop: 12 }}>
                                    <label>Ghi chú giải trình <span style={{ color: 'var(--color-text-muted)', fontWeight: 400 }}>(tùy chọn)</span></label>
                                    <textarea
                                        className="form-input"
                                        placeholder="VD: Tiếp khách đối tác ABC, chi phí ăn trưa 3 người"
                                        value={userNote}
                                        onChange={(e) => setUserNote(e.target.value)}
                                        rows={2}
                                        style={{ resize: 'vertical' }}
                                    />
                                </div>

                                {error && <div className="upload-error">{error}</div>}

                                <button
                                    type="button"
                                    className="btn btn-primary"
                                    style={{ width: '100%', marginTop: 16, justifyContent: 'center', minHeight: 42 }}
                                    onClick={handleUpload}
                                    disabled={!file || !tripId || uploading || compressing}
                                >
                                    {compressing ? (
                                        <><Loader2 size={16} className="spin" aria-hidden="true" /> <span>Đang nén ảnh...</span></>
                                    ) : uploading ? (
                                        <><Loader2 size={16} className="spin" aria-hidden="true" /> <span>Đang phân tích AI OCR...</span></>
                                    ) : (
                                        <><Rocket size={16} aria-hidden="true" /> <span>Upload &amp; Xử lý hóa đơn</span></>
                                    )}
                                </button>
                            </>
                        ) : (
                            <div className="upload-success">
                                <div className="upload-success__icon"><CheckCircle size={44} strokeWidth={1.5} /></div>
                                <h3>Hóa đơn đã được xử lý!</h3>
                                <p className="tabular-nums">AI xử lý trong {result.ocr?.processingTime?.toFixed(1)}s</p>
                                <button type="button" className="btn btn-primary" style={{ marginTop: 16 }} onClick={resetForm}>
                                    <Upload size={15} aria-hidden="true" /> Quét hóa đơn mới
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Right Pane: Inspection Preview / Results */}
                    <div>
                        {result ? (
                            <div className="result-cards">
                                <div className={`card result-policy--${policyStatus}`}>
                                    <div className="result-policy__header">
                                        {policyStatus === 'valid' ? (
                                            <CheckCircle size={20} className="result-policy__icon result-policy__icon--valid" />
                                        ) : (
                                            <XCircle size={20} className="result-policy__icon result-policy__icon--invalid" />
                                        )}
                                        <div>
                                            <div className="result-policy__title">Kết quả đối chiếu chính sách</div>
                                            <div className="result-policy__message">{result.policy?.message}</div>
                                        </div>
                                    </div>
                                    <div className="result-policy__grid">
                                        <div className="result-policy__item">
                                            <span className="result-policy__label">Cấp bậc</span>
                                            <span className="result-policy__value">{result.policy?.details?.role_label || '—'}</span>
                                        </div>
                                        <div className="result-policy__item">
                                            <span className="result-policy__label">Số tiền hóa đơn</span>
                                            <span className="result-policy__value tabular-nums" style={{ color: policyStatus === 'valid' ? 'var(--color-success)' : 'var(--color-danger)' }}>
                                                {formatMoney(result.policy?.details?.actual_amount)}
                                            </span>
                                        </div>
                                        <div className="result-policy__item">
                                            <span className="result-policy__label">Hạn mức/hóa đơn</span>
                                            <span className="result-policy__value tabular-nums">{formatMoney(result.policy?.details?.per_invoice_limit)}</span>
                                        </div>
                                        <div className="result-policy__item">
                                            <span className="result-policy__label">Hạn mức/ngày</span>
                                            <span className="result-policy__value tabular-nums">{formatMoney(result.policy?.details?.daily_limit)}</span>
                                        </div>
                                        <div className="result-policy__item">
                                            <span className="result-policy__label">Tổng chi hôm nay</span>
                                            <span className="result-policy__value tabular-nums" style={{ color: result.policy?.details?.daily_total > result.policy?.details?.daily_limit ? 'var(--color-danger)' : 'inherit' }}>
                                                {formatMoney(result.policy?.details?.daily_total)}
                                            </span>
                                        </div>
                                        {result.policy?.details?.per_trip_limit && (
                                            <div className="result-policy__item">
                                                <span className="result-policy__label">Hạn mức/chuyến</span>
                                                <span className="result-policy__value tabular-nums">{formatMoney(result.policy?.details?.per_trip_limit)}</span>
                                            </div>
                                        )}
                                        <div className="result-policy__item">
                                            <span className="result-policy__label">Trạng thái</span>
                                            <span className={`badge ${policyStatus === 'valid' ? 'badge-success' : policyStatus === 'over_budget' ? 'badge-warning' : 'badge-danger'}`}>
                                                {policyStatus === 'valid' ? 'Hợp lệ' :
                                                    policyStatus === 'duplicate' ? 'Trùng lặp hóa đơn' :
                                                        policyStatus === 'over_budget' ? 'Vượt hạn mức' : 'Không hợp lệ'}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="card">
                                    <h3 className="result-invoice__title">
                                        <Receipt size={16} aria-hidden="true" /> Chứng từ bóc tách AI
                                    </h3>

                                    {result.ocr?.warnings?.length > 0 && (
                                        <div className="upload-warnings">
                                            {result.ocr.warnings.map((w, i) => (
                                                <div key={i} className="upload-warning">
                                                    <AlertTriangle size={12} aria-hidden="true" /> {w}
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="result-invoice__grid">
                                        <div className="result-invoice__row">
                                            <div className="result-invoice__field">
                                                <Store size={14} className="result-invoice__field-icon" />
                                                <span className="result-invoice__field-label">Cửa hàng</span>
                                            </div>
                                            <span className="result-invoice__field-value">{ocrData.store_name || ocrData.seller_name || '—'}</span>
                                        </div>
                                        <div className="result-invoice__row">
                                            <div className="result-invoice__field">
                                                <Hash size={14} className="result-invoice__field-icon" />
                                                <span className="result-invoice__field-label">Mã số thuế</span>
                                            </div>
                                            <span className="result-invoice__field-value tabular-nums">{ocrData.tax_id || ocrData.tax_code || '—'}</span>
                                        </div>
                                        <div className="result-invoice__row">
                                            <div className="result-invoice__field">
                                                <CreditCard size={14} className="result-invoice__field-icon" />
                                                <span className="result-invoice__field-label">Tổng tiền</span>
                                            </div>
                                            <span className="result-invoice__field-value result-invoice__field-value--highlight tabular-nums">
                                                {formatMoney(ocrData.total_amount || ocrData.grand_total)}
                                            </span>
                                        </div>
                                        <div className="result-invoice__row">
                                            <div className="result-invoice__field">
                                                <Calendar size={14} className="result-invoice__field-icon" />
                                                <span className="result-invoice__field-label">Ngày hóa đơn</span>
                                            </div>
                                            <span className="result-invoice__field-value tabular-nums">{ocrData.date || ocrData.invoice_date || '—'}</span>
                                        </div>
                                        <div className="result-invoice__row">
                                            <div className="result-invoice__field">
                                                <FileText size={14} className="result-invoice__field-icon" />
                                                <span className="result-invoice__field-label">Danh mục</span>
                                            </div>
                                            <span className="result-invoice__field-value">{getCategoryLabel(ocrData.invoice_type || ocrData.type)}</span>
                                        </div>
                                    </div>

                                    {ocrData.items && Array.isArray(ocrData.items) && ocrData.items.length > 0 && (
                                        <div className="result-invoice__items">
                                            <div className="result-invoice__items-title">Chi tiết dòng hàng</div>
                                            {ocrData.items.map((item, i) => (
                                                <div key={i} className="result-invoice__item-row">
                                                    <span className="result-invoice__item-name">{item.name || item.description || `Mục ${i + 1}`}</span>
                                                    <span className="result-invoice__item-amount tabular-nums">{formatMoney(item.amount || item.total)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {result.blockchain && (
                                    <div className="card">
                                        <h3 className="result-invoice__title">
                                            <Link2 size={16} aria-hidden="true" /> Ghi nhận Blockchain
                                        </h3>
                                        <div className="result-blockchain__status">
                                            <CheckCircle size={16} className="result-blockchain__check" />
                                            <span>Đã lưu bằng chứng hash lên Linea Sepolia</span>
                                        </div>
                                        <div className="result-blockchain__details">
                                            <div className="result-blockchain__row">
                                                <span className="result-blockchain__label">TX Hash</span>
                                                <a
                                                    href={getTxUrl(result.blockchain.txHash)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="result-blockchain__hash"
                                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                                                >
                                                    <span>{result.blockchain.txHash}</span>
                                                    <ExternalLink size={12} style={{ flexShrink: 0 }} aria-hidden="true" />
                                                </a>
                                            </div>
                                            <div className="result-blockchain__row">
                                                <span className="result-blockchain__label">Expense ID</span>
                                                <span className="result-blockchain__value tabular-nums">#{result.blockchain.expenseId}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="card">
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <span className="kpi-tile__icon"><Bot size={16} aria-hidden="true" /></span>
                                    <div>
                                        <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>Quy trình kiểm duyệt tự động</h3>
                                        <p style={{ fontSize: 12.5, color: 'var(--color-text-muted)', margin: 0 }}>
                                            Sau khi tải ảnh, hệ thống thực hiện 3 bước kiểm tra tức thì.
                                        </p>
                                    </div>
                                </div>
                                <div className="upload-guide-list">
                                    <div className="upload-guide-item">
                                        <span className="upload-guide-item__num">1</span>
                                        <div>
                                            <div style={{ fontSize: 13.5, fontWeight: 600 }}>Bóc tách trường hóa đơn (Gemini OCR)</div>
                                            <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                                                Đọc nhà cung cấp, mã số thuế, ngày chứng từ, từng dòng hàng và tổng tiền VNĐ.
                                            </div>
                                        </div>
                                    </div>
                                    <div className="upload-guide-item">
                                        <span className="upload-guide-item__num">2</span>
                                        <div>
                                            <div style={{ fontSize: 13.5, fontWeight: 600 }}>Đối chiếu chính sách &amp; hạn mức</div>
                                            <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                                                So sánh hạn mức hóa đơn, hạn mức ngày, chuyến công tác và kiểm tra trùng lặp pHash/hóa đơn.
                                            </div>
                                        </div>
                                    </div>
                                    <div className="upload-guide-item">
                                        <span className="upload-guide-item__num">3</span>
                                        <div>
                                            <div style={{ fontSize: 13.5, fontWeight: 600 }}>Chấm điểm rủi ro &amp; lưu vết On-Chain</div>
                                            <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                                                Phát hiện bất thường hóa đơn và lưu chữ ký hash chứng từ lên mạng Linea Sepolia.
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
