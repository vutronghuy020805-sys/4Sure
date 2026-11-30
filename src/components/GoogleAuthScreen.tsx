import React, { useState } from 'react';
import { ArrowLeft, BarChart3, Bot, Layers, LoaderCircle, ShieldCheck, ShoppingBag } from 'lucide-react';
import { signInWithGoogle, authErrorMessage } from '../utils/authService';
import logo from '../assets/images/ecompulse_avatar_1787721096722.jpg';
import '../styles/login.css';

function Brand() {
  return <div className="login-brand"><img src={logo} alt="" /><span>EcomPulse <b>AI</b></span></div>;
}

export const GoogleAuthScreen: React.FC<{ language: 'vi' | 'en'; onBackHome?: () => void }> = ({ language, onBackHome }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const t = (vn: string, en: string) => language === 'vi' ? vn : en;
  const handleGoogleLogin = async () => {
    if (loading) return;
    setLoading(true); setError(null);
    try { await signInWithGoogle(); }
    catch (err) { setError(err); }
    finally { setLoading(false); }
  };
  return <div className="login-page" lang={language}>
    <header className="login-header"><Brand />{onBackHome && <button className="login-back" onClick={onBackHome}><ArrowLeft size={20} />{t("Quay lại trang chủ", "Back to home")}</button>}</header>
    <main className="login-layout">
      <section className="login-story">
        <div className="login-badge"><BarChart3 size={16} />{t("NỀN TẢNG PHÂN TÍCH & TỐI ƯU THƯƠNG MẠI ĐIỆN TỬ", "E-COMMERCE ANALYTICS & OPTIMIZATION")}</div>
        <h1>{t("Phân tích thông minh,", "Smarter analytics,")}<br />{t("tăng trưởng bền vững", "sustainable growth")}<br />{t("cùng EcomPulse", "with EcomPulse")} <span>AI</span></h1>
        <p className="login-intro">{t("Biến dữ liệu vận hành thành insight rõ ràng, kiểm soát hiệu quả kinh doanh và đưa ra quyết định nhanh chóng cho gian hàng của bạn.", "Turn operational data into clear insights, understand business performance and make faster decisions for your store.")}</p>
        <div className="login-preview-frame" aria-label={t("Minh họa dashboard với dữ liệu mẫu", "Dashboard illustration with sample data")}>
          <div className="login-preview">
            <div className="login-preview-header"><Brand /><span>{t("Dữ liệu minh họa", "Sample data")}</span></div>
            <div className="login-preview-layout">
              <div className="login-preview-nav" aria-hidden="true">{[[BarChart3,t("Tổng quan", "Overview")],[ShoppingBag,t("Sàn TMĐT", "Channels")],[BarChart3,t("Tài chính", "Finance")],[Layers,t("Báo cáo", "Reports")],[Bot,t("Trợ lý AI", "AI assistant")]].map(([Icon,label],i)=>{ const ItemIcon=Icon as typeof BarChart3; return <div key={i}><ItemIcon size={13}/><span>{label as string}</span></div>; })}</div>
              <div className="login-preview-content">
                <div className="login-metrics"><div><span>{t("Doanh thu thuần", "Net revenue")}</span><strong>1,248,000,000</strong><small>↑ 12.3% {t("kỳ trước", "vs prior")}</small></div><div><span>{t("Lợi nhuận ròng", "Net profit")}</span><strong>182,400,000</strong><small>↑ 16.3% {t("kỳ trước", "vs prior")}</small></div><div><span>{t("Tỷ lệ hoàn COD", "COD returns")}</span><strong>12.4%</strong><small>↓ 2.1% {t("kỳ trước", "vs prior")}</small></div></div>
                <div className="login-charts"><div className="login-line-chart"><strong>{t("Doanh thu & Lợi nhuận", "Revenue & Profit")}</strong><svg viewBox="0 0 240 120" role="img" aria-label={t("Biểu đồ doanh thu minh họa", "Illustrative revenue chart")}><defs><linearGradient id="login-chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#50d5ff" stopOpacity=".45"/><stop offset="100%" stopColor="#50d5ff" stopOpacity="0"/></linearGradient></defs><path d="M0 68 C25 55 40 53 66 59 S100 30 130 37 S176 52 220 26 L220 115 L0 115Z" fill="url(#login-chart-fill)"/><path d="M0 68 C25 55 40 53 66 59 S100 30 130 37 S176 52 220 26" fill="none" stroke="#60dcff" strokeWidth="2"/><path d="M0 111 C45 106 70 111 106 107 S165 111 220 104" fill="none" stroke="#f7ad56" strokeWidth="2"/></svg></div><div className="login-donut-chart"><strong>{t("Cơ cấu theo sàn", "Channel mix")}</strong><div><span className="login-donut"/><small><i/>Shopee: 45.2%</small></div></div></div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="login-card" aria-labelledby="login-heading">
        <Brand />
        <h2 id="login-heading">{t("Đăng nhập vào EcomPulse AI", "Sign in to EcomPulse AI")}</h2>
        <p className="login-card-intro">{t("Truy cập không gian phân tích dữ liệu và ra quyết định cho gian hàng của bạn.", "Access your workspace to analyze data and make decisions for your store.")}</p>
        <div className="login-actions">
          <button id="btn-google-login" className="login-google" disabled={loading} aria-busy={loading} onClick={handleGoogleLogin}>{loading ? <LoaderCircle className="login-spinner" size={24}/> : <svg aria-hidden="true" viewBox="0 0 48 48" width="21" height="21"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.2h6.7c3.9-3.6 6-8.8 6-15.1Z" /><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.2c-1.8 1.2-4.1 1.9-6.8 1.9-5.3 0-9.8-3.6-11.4-8.4H5.7v5.4A20.4 20.4 0 0 0 24 44Z" /><path fill="#FBBC05" d="M12.6 27.4a12.2 12.2 0 0 1 0-7.8v-5.4H5.7a20 20 0 0 0 0 18.6l6.9-5.4Z" /><path fill="#EA4335" d="M24 11.2c3 0 5.6 1 7.7 3l5.8-5.8A19.6 19.6 0 0 0 24 3 20.4 20.4 0 0 0 5.7 14.2l6.9 5.4c1.6-4.8 6.1-8.4 11.4-8.4Z" /></svg>}<span>{loading ? t("Đang kết nối với Google…", "Connecting to Google…") : t("Tiếp tục với Google", "Continue with Google")}</span></button>
          {error != null && <p className="login-error" role="alert">{authErrorMessage(error,language)}</p>}
        </div>
        <div className="login-security"><ShieldCheck size={26}/><p>{t("Bảo mật Local-First · Báo cáo lưu tại trình duyệt. Cloud AI chỉ xử lý số liệu tổng hợp khi bạn đồng ý.", "Local-first privacy · Reports stay in your browser. Cloud AI processes aggregated data only with your consent.")}</p></div>
      </section>
    </main>
  </div>;
};
