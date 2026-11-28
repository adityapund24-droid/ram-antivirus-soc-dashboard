import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Overview from './pages/Overview';
import Agents from './pages/Agents';
import Alerts from './pages/Alerts';
import FIM from './pages/FIM';
import Vulnerabilities from './pages/Vulnerabilities';
import MitreAttack from './pages/MitreAttack';
import ThreatHunting from './pages/ThreatHunting';
import SCA from './pages/SCA';
import Reports from './pages/Reports';

import './App.css';

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-layout">
        <Sidebar />
        <main className="app-main">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/agents" element={<Agents />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/fim" element={<FIM />} />
            <Route path="/vulnerabilities" element={<Vulnerabilities />} />
            <Route path="/mitre" element={<MitreAttack />} />
            <Route path="/hunting" element={<ThreatHunting />} />
            <Route path="/sca" element={<SCA />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
