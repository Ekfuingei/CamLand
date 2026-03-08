import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Approvals } from './pages/Approvals';
import { Parcels } from './pages/Parcels';
import { Transactions } from './pages/Transactions';
import { Disputes } from './pages/Disputes';
import { ParcelsMap } from './pages/ParcelsMap';
import { Reports } from './pages/Reports';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="parcels" element={<Parcels />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="disputes" element={<Disputes />} />
          <Route path="map" element={<ParcelsMap />} />
          <Route path="reports" element={<Reports />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
