import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Users, Bell, FileText, Shield,
  Bug, Crosshair, Search, ClipboardList, FileBarChart2,
  ChevronLeft, ChevronRight, ShieldCheck
} from 'lucide-react';
import './Sidebar.css';
import logo from '../assets/logo.png';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, exact: true },
  { section: 'Monitoring' },
  { to: '/agents', label: 'Agents', icon: Users },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/fim', label: 'File Integrity', icon: FileText },
  { section: 'Threat Intelligence' },
  { to: '/vulnerabilities', label: 'Vulnerabilities', icon: Bug },
  { to: '/mitre', label: 'MITRE ATT&CK', icon: Crosshair },
  { to: '/hunting', label: 'Threat Hunting', icon: Search },
  { section: 'Compliance' },
  { to: '/sca', label: 'Security Assessment', icon: ClipboardList },
  { section: 'Reports' },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="brand-icon">
          <img src={logo} alt="Ram Antivirus" className="brand-logo-img" />
        </div>
        {!collapsed && (
          <div className="brand-text">
            <span className="brand-name">RAM ANTIVIRUS</span>
            <span className="brand-sub">SOC Platform</span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        {NAV.map((item, i) => {
          if (item.section) {
            return collapsed ? (
              <div key={i} className="nav-divider" />
            ) : (
              <div key={i} className="nav-section-label">{item.section}</div>
            );
          }

          const Icon = item.icon;
          const isActive = item.exact
            ? location.pathname === item.to
            : location.pathname.startsWith(item.to) && item.to !== '/';

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`nav-item ${isActive ? 'active' : ''}`}
              title={collapsed ? item.label : undefined}
            >
              <Icon size={16} className="nav-icon" />
              {!collapsed && <span className="nav-label">{item.label}</span>}
              {isActive && !collapsed && <div className="nav-indicator" />}
            </NavLink>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <button
        className="sidebar-toggle"
        onClick={() => setCollapsed(c => !c)}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>
    </aside>
  );
}
