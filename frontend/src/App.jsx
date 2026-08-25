import { useState } from 'react'
import StatusBar   from './components/StatusBar.jsx'
import CanaryTab   from './components/CanaryTab.jsx'
import ScannerTab  from './components/ScannerTab.jsx'
import BreachTab   from './components/BreachTab.jsx'
import VaultTab    from './components/VaultTab.jsx'

const TABS = [
  { id: 'canary',  label: '🪤 Canary'      },
  { id: 'scanner', label: '🔍 Scanner'     },
  { id: 'breach',  label: '🚨 Breach Watch' },
  { id: 'vault',   label: '🗃 Vault'        },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('canary')

  return (
    <div className="app">
      <StatusBar />

      <nav className="tab-nav">
        {TABS.map(tab => (
          <button
            key={tab.id}
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="tab-content">
        {activeTab === 'canary'  && <CanaryTab  />}
        {activeTab === 'scanner' && <ScannerTab />}
        {activeTab === 'breach'  && <BreachTab  />}
        {activeTab === 'vault'   && <VaultTab   />}
      </main>
    </div>
  )
}
