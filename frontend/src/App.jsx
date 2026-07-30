import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, BookOpen, PenTool, ShieldCheck, Terminal, Send, Activity, 
  ChevronRight, CheckCircle2, Loader2, Download, FileText, MessageSquare, 
  ChevronDown, ChevronUp, Sparkles, Globe, Cpu, ArrowUp, CornerDownLeft, 
  Plus, Clock, Trash2, History, PanelLeft, X, Layers, AlertCircle, Compass, ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const AGENTS = [
  { id: 'search', name: 'Search Agent', icon: Search, color: '#da7756', desc: 'Web Exploration & Discovery' },
  { id: 'reader', name: 'Reader Agent', icon: BookOpen, color: '#e5a95d', desc: 'Content Extraction & Scrape' },
  { id: 'writer', name: 'Writer Chain', icon: PenTool, color: '#c498f4', desc: 'Report Synthesis & Formatting' },
  { id: 'critic', name: 'Critic Chain', icon: ShieldCheck, color: '#79b986', desc: 'Quality Verification & Audit' },
];

const DEFAULT_PROMPTS = [
  "Latest AI agent frameworks comparison 2026",
  "Delhi protest recent news & updates",
  "Breakthroughs in renewable energy tech",
  "Quantum computing commercial applications"
];

// Custom Markdown Component to force all links to open in a NEW TAB (target="_blank")
const MarkdownLinkRenderer = {
  a: ({ node, href, children, ...props }) => (
    <a 
      href={href} 
      target="_blank" 
      rel="noopener noreferrer" 
      style={{ color: 'var(--accent-terracotta)', textDecoration: 'underline', textUnderlineOffset: '3px' }}
      {...props}
    >
      {children}
    </a>
  )
};

// ResearchOS Brand Logo
const ResearchOSLogo = ({ size = 22, color = "#da7756" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
  </svg>
);

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

// Derive dynamic recommendations based on user's search history
const getRecommendationsFromHistory = (historyItems) => {
  if (!historyItems || historyItems.length === 0) {
    return DEFAULT_PROMPTS.map(text => ({ text, isRecent: false }));
  }

  const recentTopics = [];
  historyItems.forEach(item => {
    const trimmed = item.topic.trim();
    if (trimmed && !recentTopics.some(r => r.text.toLowerCase() === trimmed.toLowerCase())) {
      recentTopics.push({ text: trimmed, isRecent: true });
    }
  });

  const result = [...recentTopics];
  DEFAULT_PROMPTS.forEach(d => {
    if (result.length < 5 && !result.some(r => r.text.toLowerCase() === d.toLowerCase())) {
      result.push({ text: d, isRecent: false });
    }
  });

  return result.slice(0, 5);
};

// Generate follow-up suggestions for completed topics
const getFollowUpSuggestions = (topic) => {
  if (!topic) return [];
  return [
    `Deep dive into ${topic} key findings`,
    `Recent updates & future outlook for ${topic}`,
    `Comparative analysis and alternatives for ${topic}`
  ];
};

function App() {
  const [topic, setTopic] = useState('');
  const [status, setStatus] = useState('idle'); // idle, running, complete, error
  const [currentStep, setCurrentStep] = useState(null);
  const [results, setResults] = useState(null);
  const [logs, setLogs] = useState([]);
  const [showRawSearch, setShowRawSearch] = useState(false);
  const [showScraped, setShowScraped] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  
  // Sidebar Interactive State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeSidebarTab, setActiveSidebarTab] = useState('history'); // 'history', 'agents', 'logs'
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // LocalStorage Search History
  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('research_history_v1');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const logEndRef = useRef(null);

  const addLog = (msg, type = 'info') => {
    setLogs(prev => [...prev, { msg, type, time: new Date().toLocaleTimeString() }]);
  };

  useEffect(() => {
    if (activeSidebarTab === 'logs') {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, activeSidebarTab]);

  const handleRun = async (overrideTopic) => {
    const targetTopic = (typeof overrideTopic === 'string' ? overrideTopic : topic).trim();
    if (!targetTopic) return;
    if (typeof overrideTopic === 'string') setTopic(targetTopic);
    
    setStatus('running');
    setErrorMessage('');
    setLogs([]);
    setResults(null);
    setShowRawSearch(false);
    setShowScraped(false);
    
    addLog(`Initializing ResearchOS pipeline for: "${targetTopic}"`, 'system');
    
    try {
      setCurrentStep('search');
      addLog('Deploying Search Agent (Web Exploration)...', 'info');
      
      const response = await fetch('http://localhost:8000/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: targetTopic }),
      });
      
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}: Failed to reach backend engine.`);
      }
      
      setCurrentStep('reader');
      addLog('Deploying Reader Agent (Scraping & Extracting Data)...', 'info');
      
      const data = await response.json();
      
      setCurrentStep('writer');
      addLog('Deploying Writer Chain (Synthesizing Research Report)...', 'info');
      
      setCurrentStep('critic');
      addLog('Deploying Critic Chain (Quality Assessment & Fact Check)...', 'info');

      addLog('Research pipeline execution completed successfully.', 'success');
      setResults(data);
      setStatus('complete');
      setCurrentStep(null);

      // Save to History
      const newHistoryItem = {
        id: Date.now().toString(),
        topic: targetTopic,
        date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        results: data
      };
      setHistory(prev => {
        const updated = [newHistoryItem, ...prev.filter(h => h.topic.toLowerCase() !== targetTopic.toLowerCase())].slice(0, 30);
        try { localStorage.setItem('research_history_v1', JSON.stringify(updated)); } catch (e) {}
        return updated;
      });
    } catch (err) {
      addLog(`Error: ${err.message}`, 'error');
      setErrorMessage(err.message);
      setStatus('error');
      setCurrentStep(null);
    }
  };

  const handleSelectHistory = (item) => {
    setTopic(item.topic);
    setResults(item.results);
    setStatus('complete');
  };

  const handleDeleteHistoryItem = (e, id) => {
    e.stopPropagation();
    setHistory(prev => {
      const updated = prev.filter(h => h.id !== id);
      try { localStorage.setItem('research_history_v1', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
  };

  const handleClearAllHistory = () => {
    setHistory([]);
    try { localStorage.removeItem('research_history_v1'); } catch (e) {}
  };

  const handleNewResearch = () => {
    setTopic('');
    setResults(null);
    setStatus('idle');
    setCurrentStep(null);
    setErrorMessage('');
  };

  // Recommendations derived dynamically from recent searches
  const recommendationList = getRecommendationsFromHistory(history);
  const followUpList = results ? getFollowUpSuggestions(topic) : [];

  // Filtered History Items
  const filteredHistory = history.filter(item => 
    item.topic.toLowerCase().includes(historySearchQuery.toLowerCase().trim())
  );

  return (
    <div className="app-container" style={{ display: 'flex', height: '100vh', width: '100vw', background: 'var(--bg-color)', color: 'var(--text-primary)' }}>
      <div className="grid-bg" />

      {/* ── Functional Sidebar ── */}
      <motion.aside 
        animate={{ width: isSidebarOpen ? 280 : 68 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        style={{ 
          minWidth: isSidebarOpen ? 280 : 68,
          borderRight: '1px solid var(--border-color)', 
          background: 'var(--sidebar-bg)',
          padding: '16px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          zIndex: 10,
          userSelect: 'none',
          overflow: 'hidden'
        }}
      >
        {/* Sidebar Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px', minHeight: '32px' }}>
          {isSidebarOpen ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} onClick={handleNewResearch}>
              <ResearchOSLogo size={20} color="var(--accent-terracotta)" />
              <span className="research-serif" style={{ fontSize: '20px', fontWeight: 600, letterSpacing: '-0.3px', color: '#ece6dd' }}>
                Research<span style={{ color: 'var(--accent-terracotta)' }}>OS</span>
              </span>
            </div>
          ) : (
            <div style={{ cursor: 'pointer', paddingLeft: '4px' }} onClick={() => setIsSidebarOpen(true)}>
              <ResearchOSLogo size={22} color="var(--accent-terracotta)" />
            </div>
          )}
          
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '6px', display: 'flex', alignItems: 'center' }}
            className="icon-hover"
            title={isSidebarOpen ? "Collapse Sidebar" : "Expand Sidebar"}
          >
            <PanelLeft size={18} />
          </button>
        </div>

        {/* New Research Button */}
        <button
          onClick={handleNewResearch}
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'var(--card-bg)',
            color: 'var(--text-primary)',
            fontSize: '13px',
            fontWeight: 500,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isSidebarOpen ? 'flex-start' : 'center',
            gap: '10px',
            transition: 'all 0.15s ease',
          }}
          className="sidebar-new-btn"
          title="New Research Query"
        >
          <Plus size={18} color="var(--accent-terracotta)" />
          {isSidebarOpen && <span>New Research</span>}
        </button>

        {/* Sidebar Nav Tabs Selector */}
        {isSidebarOpen && (
          <div style={{
            display: 'flex',
            background: 'rgba(0, 0, 0, 0.25)',
            padding: '3px',
            borderRadius: '8px',
            border: '1px solid var(--border-color)'
          }}>
            <button
              onClick={() => setActiveSidebarTab('history')}
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: '6px',
                border: 'none',
                background: activeSidebarTab === 'history' ? 'rgba(218, 119, 86, 0.15)' : 'transparent',
                color: activeSidebarTab === 'history' ? 'var(--accent-terracotta)' : 'var(--text-muted)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                transition: 'all 0.15s'
              }}
            >
              <History size={13} />
              <span>Recents ({history.length})</span>
            </button>

            <button
              onClick={() => setActiveSidebarTab('agents')}
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: '6px',
                border: 'none',
                background: activeSidebarTab === 'agents' ? 'rgba(218, 119, 86, 0.15)' : 'transparent',
                color: activeSidebarTab === 'agents' ? 'var(--accent-terracotta)' : 'var(--text-muted)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                transition: 'all 0.15s'
              }}
            >
              <Cpu size={13} />
              <span>Agents</span>
            </button>

            <button
              onClick={() => setActiveSidebarTab('logs')}
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: '6px',
                border: 'none',
                background: activeSidebarTab === 'logs' ? 'rgba(218, 119, 86, 0.15)' : 'transparent',
                color: activeSidebarTab === 'logs' ? 'var(--accent-terracotta)' : 'var(--text-muted)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                transition: 'all 0.15s'
              }}
            >
              <Terminal size={13} />
              <span>Logs</span>
            </button>
          </div>
        )}

        {/* Tab Contents */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', minHeight: 0 }}>
          {isSidebarOpen ? (
            activeSidebarTab === 'history' ? (
              /* History / Recents Tab */
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                {/* Search Bar inside Sidebar */}
                <div style={{ marginBottom: '8px', position: 'relative' }}>
                  <input
                    type="text"
                    placeholder="Search recents..."
                    value={historySearchQuery}
                    onChange={(e) => setHistorySearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'rgba(0, 0, 0, 0.2)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '6px',
                      padding: '6px 28px 6px 10px',
                      fontSize: '12px',
                      color: 'var(--text-primary)',
                      outline: 'none'
                    }}
                  />
                  {historySearchQuery ? (
                    <X 
                      size={14} 
                      onClick={() => setHistorySearchQuery('')} 
                      style={{ position: 'absolute', right: '8px', top: '7px', color: 'var(--text-muted)', cursor: 'pointer' }} 
                    />
                  ) : (
                    <Search size={13} style={{ position: 'absolute', right: '8px', top: '8px', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  )}
                </div>

                {/* Recents Items */}
                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {filteredHistory.length === 0 ? (
                    <div style={{ padding: '24px 8px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                      <Clock size={20} style={{ marginBottom: '8px', opacity: 0.5 }} />
                      <p>{historySearchQuery ? 'No matching queries' : 'No history recorded yet'}</p>
                    </div>
                  ) : (
                    filteredHistory.map((item) => {
                      const isSelected = results && topic.toLowerCase() === item.topic.toLowerCase();
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleSelectHistory(item)}
                          className={`sidebar-recent-item ${isSelected ? 'selected' : ''}`}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ 
                              fontSize: '12px', 
                              fontWeight: isSelected ? 600 : 400,
                              color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}>
                              {item.topic}
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>
                              {item.date}
                            </div>
                          </div>

                          <button
                            onClick={(e) => handleDeleteHistoryItem(e, item.id)}
                            className="delete-recent-btn"
                            title="Delete entry"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {history.length > 0 && (
                  <button
                    onClick={handleClearAllHistory}
                    style={{
                      marginTop: '8px',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      fontSize: '11px',
                      cursor: 'pointer',
                      textAlign: 'center',
                      padding: '6px',
                      opacity: 0.7,
                      transition: 'opacity 0.15s'
                    }}
                    className="icon-hover"
                  >
                    Clear History
                  </button>
                )}
              </div>
            ) : activeSidebarTab === 'agents' ? (
              /* Agents Pipeline Tab */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {AGENTS.map((agent) => {
                  const isActive = currentStep === agent.id;
                  const isDone = results && status === 'complete';
                  return (
                    <div key={agent.id} style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: isActive ? `${agent.color}15` : 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid',
                      borderColor: isActive ? agent.color : isDone ? `${agent.color}40` : 'var(--border-color)',
                      transition: 'all 0.2s ease',
                      position: 'relative'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ 
                          width: '28px', height: '28px', borderRadius: '6px', 
                          background: `${agent.color}20`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                          <agent.icon size={15} color={agent.color} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{agent.name}</div>
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{isActive ? 'Processing...' : agent.desc}</div>
                        </div>
                        {isActive && (
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: agent.color, boxShadow: `0 0 8px ${agent.color}` }} className="pulse-star" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Real-time Logs Tab */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontFamily: 'var(--font-mono)', fontSize: '11px' }}>
                {logs.length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', fontSize: '11px', textAlign: 'center', padding: '20px 0' }}>
                    No execution logs yet
                  </div>
                ) : (
                  logs.map((l, i) => (
                    <div key={i} style={{ 
                      padding: '6px 8px', 
                      borderRadius: '4px', 
                      background: 'rgba(0,0,0,0.2)',
                      color: l.type === 'error' ? '#f87171' : l.type === 'success' ? '#4ade80' : l.type === 'system' ? '#38bdf8' : 'var(--text-secondary)',
                      lineHeight: '1.4'
                    }}>
                      <span style={{ opacity: 0.5, marginRight: '6px' }}>[{l.time}]</span>
                      {l.msg}
                    </div>
                  ))
                )}
                <div ref={logEndRef} />
              </div>
            )
          ) : (
            /* Icon-only Collapsed Mode Navigation */
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', paddingTop: '10px' }}>
              <button 
                onClick={() => { setIsSidebarOpen(true); setActiveSidebarTab('history'); }} 
                className="icon-hover"
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '8px', borderRadius: '6px' }}
                title="Search History"
              >
                <History size={18} />
              </button>

              <button 
                onClick={() => { setIsSidebarOpen(true); setActiveSidebarTab('agents'); }} 
                className="icon-hover"
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '8px', borderRadius: '6px' }}
                title="Agents Pipeline"
              >
                <Cpu size={18} />
              </button>

              <button 
                onClick={() => { setIsSidebarOpen(true); setActiveSidebarTab('logs'); }} 
                className="icon-hover"
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '8px', borderRadius: '6px' }}
                title="Logs Console"
              >
                <Terminal size={18} />
              </button>
            </div>
          )}
        </div>

        {/* Sidebar Footer System Status */}
        <div style={{ 
          paddingTop: '12px', 
          borderTop: '1px solid var(--border-color)', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: isSidebarOpen ? 'space-between' : 'center'
        }}>
          {isSidebarOpen ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#4ade80', boxShadow: '0 0 8px #4ade80' }} />
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 500 }}>System Active</span>
            </div>
          ) : (
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#4ade80', boxShadow: '0 0 8px #4ade80' }} title="System Active" />
          )}
        </div>
      </motion.aside>

      {/* ── Main Canvas ── */}
      <main style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column', 
        height: '100vh', 
        position: 'relative',
        overflow: 'hidden',
        background: 'var(--bg-color)'
      }}>
        
        {/* Top Header Bar */}
        <header style={{ 
          height: '52px', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          padding: '0 24px',
          borderBottom: '1px solid var(--border-color)',
          zIndex: 5
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {!isSidebarOpen && (
              <button 
                onClick={() => setIsSidebarOpen(true)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '6px', display: 'flex', alignItems: 'center' }}
                className="icon-hover"
                title="Expand Sidebar"
              >
                <PanelLeft size={18} />
              </button>
            )}
            <span style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>
              ResearchOS · Multi-Agent Autonomous Research System
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ 
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '4px 10px', borderRadius: '12px',
              background: 'rgba(218, 119, 86, 0.1)', border: '1px solid rgba(218, 119, 86, 0.25)',
              fontSize: '11px', color: 'var(--accent-terracotta)', fontWeight: 600
            }}>
              <Globe size={12} />
              <span>Web Search + Scraper Active</span>
            </div>
          </div>
        </header>

        {/* Results / Content Workspace */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px 48px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ width: '100%', maxWidth: '840px', display: 'flex', flexDirection: 'column', gap: '32px' }}>

            <AnimatePresence mode="wait">
              {results ? (
                /* Report Document View */
                <motion.div 
                  key="results"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '40px' }}
                >
                  {/* Topic Title */}
                  <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
                    <h1 className="research-serif" style={{ fontSize: '32px', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '6px' }}>
                      {topic}
                    </h1>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Synthesized by ResearchOS 4-Agent Pipeline</span>
                  </div>

                  {/* Main Research Report Card */}
                  <div style={{ 
                    background: 'var(--card-bg)', 
                    borderRadius: '16px', 
                    padding: '36px', 
                    border: '1px solid var(--border-color)',
                    boxShadow: '0 8px 30px rgba(0,0,0,0.3)'
                  }}>
                    <div style={{ 
                      display: 'flex', alignItems: 'center', gap: '10px', 
                      color: 'var(--accent-terracotta)', fontSize: '11px', fontWeight: 700, 
                      letterSpacing: '2px', textTransform: 'uppercase', marginBottom: '24px' 
                    }}>
                      <ResearchOSLogo size={16} color="var(--accent-terracotta)" />
                      Research Report
                    </div>
                    
                    <div className="report-markdown" style={{ fontSize: '15px', lineHeight: 1.8, color: '#ece6dd' }}>
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MarkdownLinkRenderer}>
                        {results.report}
                      </ReactMarkdown>
                    </div>
                  </div>

                  {/* Critic Feedback Card */}
                  <div style={{ 
                    background: 'rgba(38, 37, 34, 0.6)', 
                    borderRadius: '14px', 
                    padding: '28px', 
                    border: '1px solid rgba(196, 152, 244, 0.2)'
                  }}>
                    <div style={{ 
                      display: 'flex', alignItems: 'center', gap: '8px', 
                      color: 'var(--accent-purple)', fontSize: '11px', fontWeight: 700, 
                      letterSpacing: '2px', textTransform: 'uppercase', marginBottom: '16px' 
                    }}>
                      <ShieldCheck size={16} />
                      Critic Quality Review
                    </div>
                    <div className="feedback-markdown" style={{ fontSize: '14px', lineHeight: 1.7, color: '#d8c5f2' }}>
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MarkdownLinkRenderer}>
                        {results.feedback}
                      </ReactMarkdown>
                    </div>
                  </div>

                  {/* Follow-up Recommendations Section */}
                  {followUpList.length > 0 && (
                    <div style={{ 
                      background: 'rgba(255, 255, 255, 0.02)', 
                      borderRadius: '12px', 
                      padding: '20px 24px', 
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        <Compass size={15} color="var(--accent-terracotta)" />
                        <span>Recommended Follow-up Research</span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {followUpList.map((suggestionText, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleRun(suggestionText)}
                            className="research-chip"
                          >
                            <Sparkles size={12} color="var(--accent-terracotta)" />
                            <span>{suggestionText}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Raw Data Expanders */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '4px' }}>
                    <Expander title="Raw Web Search Data" icon={Search} isOpen={showRawSearch} onToggle={() => setShowRawSearch(!showRawSearch)}>
                      <pre style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', padding: '12px' }}>{results.search_results}</pre>
                    </Expander>
                    <Expander title="Scraped Source Contents" icon={BookOpen} isOpen={showScraped} onToggle={() => setShowScraped(!showScraped)}>
                      <pre style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', padding: '12px' }}>{results.scraped_content}</pre>
                    </Expander>
                  </div>
                </motion.div>

              ) : status === 'running' ? (
                /* Active Processing State */
                <div key="loader" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '120px 0', gap: '24px' }}>
                  <ResearchOSLogo size={48} color="var(--accent-terracotta)" />
                  <div style={{ textAlign: 'center' }}>
                    <p className="research-serif" style={{ fontSize: '24px', color: 'var(--text-primary)', marginBottom: '8px' }}>
                      Investigating "{topic}"
                    </p>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                      Search, Reader, Writer, and Critic agents processing query...
                    </p>
                  </div>
                </div>

              ) : status === 'error' ? (
                /* Error Banner */
                <div key="error" style={{ padding: '24px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#fca5a5', marginTop: '40px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 600, marginBottom: '8px' }}>
                    <AlertCircle size={18} />
                    <span>Research Execution Failed</span>
                  </div>
                  <p style={{ fontSize: '13px', opacity: 0.9 }}>{errorMessage}</p>
                </div>

              ) : (
                /* Idle Hero Screen */
                <div key="hero" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingTop: '100px', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}>
                    <ResearchOSLogo size={36} color="var(--accent-terracotta)" />
                    <h1 className="research-serif" style={{ fontSize: '40px', fontWeight: 400, color: 'var(--text-primary)', letterSpacing: '-0.5px' }}>
                      {getGreeting()}
                    </h1>
                  </div>
                  <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginBottom: '32px', textAlign: 'center', maxWidth: '520px' }}>
                    Enter any topic below to run automated web exploration, content extraction, report synthesis, and critic verification.
                  </p>
                </div>
              )}
            </AnimatePresence>

          </div>
        </div>

        {/* ── Main Input Box Footer with Dynamic History Recommendations ── */}
        <div style={{ 
          padding: '16px 32px 28px 32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '14px',
          zIndex: 20
        }}>
          
          {/* Dynamic Recommendations derived from Recent Searches */}
          {status === 'idle' && !results && (
            <motion.div 
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
                maxWidth: '820px',
                width: '100%',
                marginBottom: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500 }}>
                {history.length > 0 ? (
                  <>
                    <History size={12} color="var(--accent-terracotta)" />
                    <span>Recommended from your recent searches</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={12} color="var(--accent-terracotta)" />
                    <span>Suggested Research Topics</span>
                  </>
                )}
              </div>

              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                justifyContent: 'center',
                width: '100%'
              }}>
                {recommendationList.map((rec, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleRun(rec.text)}
                    className={`research-chip ${rec.isRecent ? 'recent-rec' : ''}`}
                    title={rec.isRecent ? 'From recent search history' : 'Suggested recommendation'}
                  >
                    {rec.isRecent ? (
                      <Clock size={12} color="var(--accent-terracotta)" />
                    ) : (
                      <Sparkles size={12} color="var(--accent-amber)" />
                    )}
                    <span>{rec.text}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Clean Functional Search Box */}
          <div style={{ maxWidth: '820px', width: '100%' }}>
            <div style={{
              background: '#2b2927',
              borderRadius: '20px',
              border: isFocused ? '1px solid rgba(218, 119, 86, 0.4)' : '1px solid rgba(255, 255, 255, 0.08)',
              boxShadow: isFocused 
                ? '0 12px 36px rgba(0, 0, 0, 0.4), 0 0 20px rgba(218, 119, 86, 0.12)' 
                : '0 8px 24px rgba(0, 0, 0, 0.3)',
              padding: '16px 18px 12px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              transition: 'all 0.2s ease'
            }}>
              {/* Text Input Area */}
              <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-start' }}>
                <textarea
                  rows={2}
                  placeholder="Ask ResearchOS to investigate any topic..."
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleRun();
                    }
                  }}
                  disabled={status === 'running'}
                  style={{
                    width: '100%',
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#ece6dd',
                    fontSize: '15px',
                    fontFamily: 'inherit',
                    fontWeight: 400,
                    lineHeight: '1.5',
                    resize: 'none',
                    minHeight: '44px',
                    maxHeight: '160px',
                    paddingRight: topic ? '30px' : '0'
                  }}
                />
                {topic && status !== 'running' && (
                  <X 
                    size={16} 
                    onClick={() => setTopic('')}
                    style={{ position: 'absolute', right: '0', top: '4px', color: 'var(--text-muted)', cursor: 'pointer' }} 
                  />
                )}
              </div>

              {/* Action Bar */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '6px',
                borderTop: '1px solid rgba(255, 255, 255, 0.04)'
              }}>
                {/* Left Active Engine Indicators */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '5px',
                    padding: '3px 8px', borderRadius: '6px',
                    background: 'rgba(255, 255, 255, 0.04)', border: '1px solid var(--border-color)',
                    fontSize: '11px', color: 'var(--text-muted)'
                  }}>
                    <Cpu size={12} />
                    <span>Llama 3.3 70B Engine</span>
                  </div>
                </div>

                {/* Right Action Button & Shortcut Hint */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', opacity: 0.6, display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <CornerDownLeft size={10} /> Enter to send
                  </span>

                  <button
                    onClick={() => handleRun()}
                    disabled={status === 'running' || !topic.trim()}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      border: 'none',
                      background: topic.trim() && status !== 'running' ? 'var(--accent-terracotta)' : 'rgba(255, 255, 255, 0.08)',
                      color: topic.trim() && status !== 'running' ? '#181715' : 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: status === 'running' || !topic.trim() ? 'not-allowed' : 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    title="Execute Research Query"
                  >
                    {status === 'running' ? (
                      <Loader2 className="spin" size={16} color="var(--accent-terracotta)" />
                    ) : (
                      <ArrowUp size={18} strokeWidth={2.5} />
                    )}
                  </button>
                </div>
              </div>

            </div>
          </div>

          <p style={{ textAlign: 'center', fontSize: '11px', color: 'var(--text-muted)', opacity: 0.6 }}>
            ResearchOS AI Agent Pipeline · Powered by Llama 3.3 70B & Tavily API
          </p>
        </div>
      </main>

      <style>{`
        .spin { animation: spin 1.5s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        
        .pulse-star { animation: pulse 2s ease-in-out infinite; }
        @keyframes pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.6; transform: scale(0.95); } }

        .sidebar-new-btn:hover {
          background: rgba(255, 255, 255, 0.06) !important;
          border-color: rgba(218, 119, 86, 0.3) !important;
        }

        .sidebar-recent-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 10px;
          border-radius: 6px;
          font-size: 13px;
          color: var(--text-secondary);
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .sidebar-recent-item:hover, .sidebar-recent-item.selected {
          background: rgba(255, 255, 255, 0.05);
          color: var(--text-primary);
        }
        .sidebar-recent-item.selected {
          background: rgba(218, 119, 86, 0.12);
          border: 1px solid rgba(218, 119, 86, 0.25);
        }

        .delete-recent-btn {
          opacity: 0;
          background: none;
          border: none;
          color: var(--text-muted);
          cursor: pointer;
          padding: 2px;
          border-radius: 4px;
          transition: opacity 0.15s ease, color 0.15s ease;
        }
        .sidebar-recent-item:hover .delete-recent-btn {
          opacity: 1;
        }
        .delete-recent-btn:hover {
          color: #ef4444;
        }

        .icon-hover:hover {
          background: rgba(255, 255, 255, 0.06) !important;
          color: var(--text-primary) !important;
        }

        .research-chip {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.06);
          border-radius: 20px;
          padding: 6px 14px;
          color: var(--text-secondary);
          font-size: 12px;
          font-weight: 450;
          cursor: pointer;
          transition: all 0.15s ease;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .research-chip:hover {
          background: rgba(218, 119, 86, 0.12);
          border-color: rgba(218, 119, 86, 0.3);
          color: var(--text-primary);
        }
        .research-chip.recent-rec {
          background: rgba(218, 119, 86, 0.06);
          border-color: rgba(218, 119, 86, 0.15);
        }

        .report-markdown h1, .report-markdown h2, .report-markdown h3 { 
          font-family: var(--font-serif); 
          margin: 24px 0 14px 0; 
          color: var(--text-primary);
          font-weight: 500;
        }
        .report-markdown h1 { font-size: 26px; }
        .report-markdown h2 { font-size: 20px; }
        .report-markdown h3 { font-size: 17px; }
        .report-markdown p { margin-bottom: 16px; }
        .report-markdown ul, .report-markdown ol { margin-bottom: 20px; padding-left: 20px; }
        .report-markdown li { margin-bottom: 6px; }
        .report-markdown strong { color: var(--accent-terracotta); font-weight: 600; }
        .report-markdown blockquote { 
          border-left: 3px solid var(--accent-terracotta); 
          padding-left: 16px; 
          color: var(--text-secondary); 
          margin: 18px 0;
          font-style: italic;
        }
        .report-markdown a { color: var(--accent-terracotta); text-decoration: underline; text-underline-offset: 3px; }
        .report-markdown a:hover { text-decoration: underline; opacity: 0.85; }
      `}</style>
    </div>
  );
}

function Expander({ title, icon: Icon, children, isOpen, onToggle }) {
  return (
    <div style={{ border: '1px solid var(--border-color)', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.02)', overflow: 'hidden' }}>
      <button 
        onClick={onToggle}
        style={{ width: '100%', padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-primary)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Icon size={16} color="var(--text-muted)" />
          <span style={{ fontSize: '13px', fontWeight: 500 }}>{title}</span>
        </div>
        {isOpen ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
      </button>
      {isOpen && (
        <div style={{ padding: '0 20px 20px 20px', borderTop: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.15)' }}>
          {children}
        </div>
      )}
    </div>
  );
}

export default App;
