import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { MyParcels } from './pages/MyParcels';
import { RegisterParcel } from './pages/RegisterParcel';
import { VerifyParcel } from './pages/VerifyParcel';
import { PayTax } from './pages/PayTax';
import { SellLand } from './pages/SellLand';
import { FileDispute } from './pages/FileDispute';
import { DigitalWill } from './pages/DigitalWill';
import { Whistleblower } from './pages/Whistleblower';
import { Login } from './pages/Login';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="parcels" element={<MyParcels />} />
            <Route path="register" element={<RegisterParcel />} />
            <Route path="verify" element={<VerifyParcel />} />
            <Route path="tax" element={<PayTax />} />
            <Route path="sell" element={<SellLand />} />
            <Route path="dispute" element={<FileDispute />} />
            <Route path="will" element={<DigitalWill />} />
            <Route path="whistleblower" element={<Whistleblower />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
