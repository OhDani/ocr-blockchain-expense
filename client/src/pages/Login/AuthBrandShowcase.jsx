/**
 * AuthBrandShowcase.jsx — Enterprise Journey & Connected Technology Canvas
 * Multi-layered vector illustration with subtle floating, parallax & hover depth.
 */
import { useRef, useState } from 'react';
import { Plane, ScanLine, ShieldCheck, Coins } from 'lucide-react';

export default function AuthBrandShowcase({
    networkLabel = 'Linea Sepolia L2',
    eyebrow = 'Corporate Travel & Treasury',
    headline = 'Hành trình công tác, minh bạch từng giao dịch',
    description = 'Kết nối liền mạch từ lịch trình di chuyển doanh nghiệp, bóc tách hóa đơn AI đến thanh toán on-chain.',
    footerLeft = 'FlexiTrip v1.0.0',
    footerRight = 'Audit-Ready · On-Chain Proof',
}) {
    const panelRef = useRef(null);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [activeNode, setActiveNode] = useState(null);

    const handleMouseMove = (e) => {
        if (!panelRef.current) return;
        const rect = panelRef.current.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        setOffset({
            x: Math.max(-1, Math.min(1, nx * 2)),
            y: Math.max(-1, Math.min(1, ny * 2)),
        });
    };

    const handleMouseLeave = () => {
        setOffset({ x: 0, y: 0 });
        setActiveNode(null);
    };

    return (
        <aside
            ref={panelRef}
            className="auth-brand-panel"
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
                '--px': offset.x.toFixed(3),
                '--py': offset.y.toFixed(3),
            }}
        >
            {/* Top Bar */}
            <div className="auth-brand__top">
                <div className="auth-brand__logo">
                    <img src="/assets/logo.png" alt="FlexiTrip" />
                    <span className="auth-brand__wordmark">Flexi<span>Trip</span></span>
                </div>
                <span className="auth-brand__network">
                    <span className="auth-brand__network-dot" aria-hidden="true" />
                    {networkLabel}
                </span>
            </div>

            {/* Editorial Title + Interactive Enterprise Journey Canvas */}
            <div className="auth-brand__center">
                <div className="auth-brand__eyebrow">{eyebrow}</div>
                <h2 className="auth-brand__headline">{headline}</h2>
                <p className="auth-brand__desc">{description}</p>

                <div className="journey-stage" aria-hidden="true">
                    {/* Layer 1: Architectural Meridian Arcs & Flight Transit SVG */}
                    <svg
                        className="journey-svg"
                        viewBox="0 0 460 230"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <defs>
                            <linearGradient id="routeGrad" x1="28" y1="168" x2="424" y2="54" gradientUnits="userSpaceOnUse">
                                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.25" />
                                <stop offset="50%" stopColor="#2DD4BF" stopOpacity="0.95" />
                                <stop offset="100%" stopColor="#10B981" stopOpacity="0.4" />
                            </linearGradient>
                            <linearGradient id="horizonGlow" x1="230" y1="140" x2="230" y2="230" gradientUnits="userSpaceOnUse">
                                <stop offset="0%" stopColor="#0F766E" stopOpacity="0.22" />
                                <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
                            </linearGradient>
                        </defs>

                        {/* Horizon subtle latitude rings */}
                        <path d="M-20 218 C 110 154, 350 154, 480 218" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
                        <path d="M10 230 C 130 174, 330 174, 450 230" stroke="url(#horizonGlow)" strokeWidth="28" />
                        <ellipse cx="235" cy="148" rx="195" ry="74" stroke="rgba(45,212,191,0.1)" strokeDasharray="4 6" />

                        {/* Connecting enterprise transit arcs */}
                        <path
                            d="M 54 156 C 125 68, 210 132, 260 94 C 312 55, 362 98, 408 62"
                            stroke="rgba(45,212,191,0.22)"
                            strokeWidth="2"
                        />
                        <path
                            className="journey-route-beam"
                            d="M 54 156 C 125 68, 210 132, 260 94 C 312 55, 362 98, 408 62"
                            stroke="url(#routeGrad)"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeDasharray="64 260"
                        />

                        {/* Secondary return audit curve */}
                        <path
                            d="M 54 156 Q 230 212 408 62"
                            stroke="rgba(148,163,184,0.16)"
                            strokeWidth="1.2"
                            strokeDasharray="3 5"
                        />

                        {/* Hub Coordinate Dots */}
                        <circle cx="54" cy="156" r="5" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
                        <circle cx="260" cy="94" r="5.5" fill="#0F172A" stroke="#2DD4BF" strokeWidth="2.2" />
                        <circle cx="408" cy="62" r="5" fill="#0F172A" stroke="#10B981" strokeWidth="2" />

                        {/* Coordinate Labels */}
                        <text x="42" y="180" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">HUB · SGN</text>
                        <text x="236" y="122" fill="#5EEAD4" fontSize="10" fontFamily="JetBrains Mono, monospace">AI · AUDIT</text>
                        <text x="360" y="45" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">LINEA · L2</text>
                    </svg>

                    {/* Layer 2: Interactive Floating Parallax Nodes */}
                    <div
                        className={`journey-node journey-node--a ${activeNode === 'trip' ? 'journey-node--hovered' : ''}`}
                        onMouseEnter={() => setActiveNode('trip')}
                    >
                        <span className="journey-node__icon journey-node__icon--sky">
                            <Plane size={14} />
                        </span>
                        <div className="journey-node__text">
                            <span className="journey-node__title">Lịch trình công tác</span>
                            <span className="journey-node__meta">Đa điểm đến · Hạn mức tự động</span>
                        </div>
                    </div>

                    <div
                        className={`journey-node journey-node--b ${activeNode === 'ocr' ? 'journey-node--hovered' : ''}`}
                        onMouseEnter={() => setActiveNode('ocr')}
                    >
                        <span className="journey-node__icon journey-node__icon--teal">
                            <ScanLine size={14} />
                        </span>
                        <div className="journey-node__text">
                            <span className="journey-node__title">Quét OCR &amp; Rủi ro AI</span>
                            <span className="journey-node__meta">Gemini 2.5 Flash · Chống trùng lặp</span>
                        </div>
                        <span className="journey-node__badge">
                            <ShieldCheck size={11} /> 0/100
                        </span>
                    </div>

                    <div
                        className={`journey-node journey-node--c ${activeNode === 'chain' ? 'journey-node--hovered' : ''}`}
                        onMouseEnter={() => setActiveNode('chain')}
                    >
                        <span className="journey-node__icon journey-node__icon--emerald">
                            <Coins size={14} />
                        </span>
                        <div className="journey-node__text">
                            <span className="journey-node__title">Thanh toán tức thì</span>
                            <span className="journey-node__meta">Smart Contract vVND · Minh bạch</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="auth-brand__footer">
                <span>{footerLeft}</span>
                <span>{footerRight}</span>
            </div>
        </aside>
    );
}
