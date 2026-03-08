import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Header } from './components/Header';
import { Search } from './pages/Search';
import { VerifyFromQR } from './pages/VerifyFromQR';
import { QRGenerator } from './pages/QRGenerator';

function Layout() {
  const { t } = useTranslation();
  return (
    <div className="verify-layout">
      <Header />
      <main className="verify-main">
        <Outlet />
      </main>
      <footer className="verify-footer">
        <p>{t('footer.tagline')}</p>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Search />} />
          <Route path="/verify" element={<VerifyFromQR />} />
          <Route path="/verify/generate" element={<QRGenerator />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
