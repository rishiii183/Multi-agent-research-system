import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, BookOpen, PenTool, ShieldCheck, Terminal, Send, Activity, 
  ChevronRight, CheckCircle2, Loader2, Download, FileText, MessageSquare, 
  ChevronDown, ChevronUp, Sparkles, Globe, Cpu, ArrowUp, CornerDownLeft, 
  Plus, Clock, Trash2, History, PanelLeft, X, Layers, AlertCircle, Compass, 
  ExternalLink, ArrowRight, Info, Network, GitCommit, Layers3, Menu
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const AGENTS = [
  { 
    id: 'search', 
    name: 'Search Agent', 
    icon: Search, 
    color: '#da7756', 
    desc: 'Web Exploration & Discovery',
    stepNumber: 1,
    whatItDoes: 'Explores live web search engines using Tavily API to discover authoritative news, technical papers, and articles matching your research query.',
    howItConnects: 'Triggered first by your query. It gathers relevant web links & metadata payloads and routes them directly to the Reader Agent for extraction.',
    inputData: 'User research query string',
    outputData: 'Target web URLs & raw search result snippets',
    upstream: 'User Directive',
    downstream: 'Reader Agent'
  },
  { 
    id: 'reader', 
    name: 'Reader Agent', 
    icon: BookOpen, 
    color: '#e5a95d', 
    desc: 'Content Extraction & Scrape',
    stepNumber: 2,
    whatItDoes: 'Visits target URLs provided by Search Agent, extracts full-text HTML content, strips out ads/navigation noise, and parses text into clean structured data blocks.',
    howItConnects: 'Receives web links from Search Agent. Once content is scraped & parsed, it passes structured knowledge blocks to the Writer Chain.',
    inputData: 'Target URLs from Search Agent',
    outputData: 'Full-text parsed article content & knowledge blocks',
    upstream: 'Search Agent',
    downstream: 'Writer Chain'
  },
  { 
    id: 'writer', 
    name: 'Writer Chain', 
    icon: PenTool, 
    color: '#c498f4', 
    desc: 'Report Synthesis & Formatting',
    stepNumber: 3,
    whatItDoes: 'Processes scraped knowledge blocks using Llama 3.3 70B LLM engine to synthesize a structured executive report with headings, key insights, and clear markdown.',
    howItConnects: 'Consumes raw content blocks from Reader Agent. Synthesizes a draft report and hands it off to the Critic Chain for quality verification.',
    inputData: 'Scraped text blocks & research topic',
    outputData: 'Draft structured markdown research report',
    upstream: 'Reader Agent',
    downstream: 'Critic Chain'
  },
  { 
    id: 'critic', 
    name: 'Critic Chain', 
    icon: ShieldCheck, 
    color: '#79b986', 
    desc: 'Quality Verification & Audit',
    stepNumber: 4,
    whatItDoes: 'Audits the synthesized report against raw web data, verifying factuality, logical coherence, missing angles, and overall quality standards.',
    howItConnects: 'Receives the draft report from Writer Chain. Performs quality assurance, attaches critic feedback, and finalizes output for the user.',
    inputData: 'Draft report + original web source data',
    outputData: 'Verified final report + Critic audit notes',
    upstream: 'Writer Chain',
    downstream: 'Final Output Canvas'
  },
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

// Dia / ResearchOS Brand Logo
const DiaResearchLogo = ({ size = 26 }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 6C7.58172 6 4 9.58172 4 14C4 18.4183 7.58172 22 12 22C16.4183 22 20 18.4183 20 14C20 9.58172 16.4183 6 12 6Z" fill="#ece6dd" />
      <path d="M18 10C18 7.79086 19.7909 6 22 6C24.2091 6 26 7.79086 26 10V22C26 24.2091 24.2091 26 22 26C19.7909 26 18 24.2091 18 22V10Z" fill="#da7756" />
    </svg>
    <span className="research-serif" style={{ fontSize: '24px', fontWeight: 600, letterSpacing: '-0.4px', color: '#ece6dd' }}>
      ResearchOS
    </span>
  </div>
);


// Mobile detection hook
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = React.useState(() => window.innerWidth <= breakpoint);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= breakpoint);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [breakpoint]);
  return isMobile;
}

function App() {
  const [topic, setTopic] = useState('');
  const [searchedTopic, setSearchedTopic] = useState('');
  const [status, setStatus] = useState('idle'); // idle, running, complete, error
  const [currentStep, setCurrentStep] = useState(null);
  const [results, setResults] = useState(null);
  const [logs, setLogs] = useState([]);
  const [showRawSearch, setShowRawSearch] = useState(false);
  const [showScraped, setShowScraped] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  
  // Sidebar Interactive State
  const isMobile = useIsMobile();
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth > 768);
  const [activeSidebarTab, setActiveSidebarTab] = useState('history'); // 'history', 'agents', 'logs'
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Agent Details Modal State
  const [selectedAgentDetails, setSelectedAgentDetails] = useState(null);
  const [expandedAgentId, setExpandedAgentId] = useState(null);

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
  const contentRef = useRef(null);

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
    setSearchedTopic(targetTopic);
    setTopic('');
    
    // Scroll content area to top so user sees the loading state
    contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    
    addLog(`Initializing ResearchOS pipeline for: "${targetTopic}"`, 'system');
    
    try {
      setCurrentStep('search');
      addLog('Deploying Search Agent (Web Exploration)...', 'info');
      
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/api/research`, {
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
    setTopic('');
    setSearchedTopic(item.topic);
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


  // Filtered History Items
  const filteredHistory = history.filter(item => 
    item.topic.toLowerCase().includes(historySearchQuery.toLowerCase().trim())
  );

  // For history sidebar: check if a result is currently selected
  const isHistoryItemSelected = (item) => {
    return results && searchedTopic.toLowerCase() === item.topic.toLowerCase();
  };

  return (
    <div className="app-container" style={{ display: 'flex', height: '100vh', width: '100vw', background: 'var(--bg-color)', color: 'var(--text-primary)', overflow: 'hidden' }}>
      <div className="grid-bg" />

      {/* Mobile sidebar backdrop */}
      {isMobile && isSidebarOpen && (
        <div className="mobile-sidebar-backdrop" onClick={() => setIsSidebarOpen(false)} />
      )}

      {/* ── Functional Sidebar ── */}
      <motion.aside 
        animate={{ 
          width: isSidebarOpen ? 280 : 0,
          paddingLeft: isSidebarOpen ? 12 : 0,
          paddingRight: isSidebarOpen ? 12 : 0
        }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className={isMobile ? (isSidebarOpen ? 'mobile-sidebar-overlay' : 'mobile-sidebar-hidden') : ''}
        style={{ 
          minWidth: isSidebarOpen ? 280 : 0,
          borderRight: isSidebarOpen ? '1px solid var(--border-color)' : 'none', 
          background: 'var(--sidebar-bg)',
          paddingTop: '16px',
          paddingBottom: '16px',
          display: isMobile && !isSidebarOpen ? 'none' : 'flex',
          flexDirection: 'column',
          gap: isSidebarOpen ? '16px' : '0px',
          zIndex: isMobile ? 50 : 10,
          userSelect: 'none',
          overflow: 'hidden'
        }}
      >
        {/* Sidebar Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px', minHeight: '32px' }}>
          {isSidebarOpen ? (
            <div style={{ cursor: 'pointer' }} onClick={handleNewResearch}>
              <DiaResearchLogo size={22} />
            </div>
          ) : (
            <div style={{ cursor: 'pointer', paddingLeft: '4px' }} onClick={() => setIsSidebarOpen(true)}>
              <DiaResearchLogo size={22} />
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
            borderRadius: '10px',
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
                      const isSelected = results && searchedTopic.toLowerCase() === item.topic.toLowerCase();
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
              /* Interactive Agents Tab (Tap agent for details & connections) */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', padding: '0 4px 4px 4px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>Tap any agent for architecture & connections</span>
                  <Info size={12} color="var(--accent-terracotta)" />
                </div>

                {AGENTS.map((agent) => {
                  const isActive = currentStep === agent.id;
                  const isDone = results && status === 'complete';
                  const isExpanded = expandedAgentId === agent.id;

                  return (
                    <div 
                      key={agent.id} 
                      onClick={() => {
                        setSelectedAgentDetails(agent);
                        setExpandedAgentId(isExpanded ? null : agent.id);
                      }}
                      style={{
                        padding: '12px',
                        borderRadius: '10px',
                        background: isActive ? `${agent.color}18` : isExpanded ? 'rgba(255,255,255,0.04)' : 'rgba(255, 255, 255, 0.02)',
                        border: '1px solid',
                        borderColor: isActive ? agent.color : isExpanded ? `${agent.color}80` : isDone ? `${agent.color}40` : 'var(--border-color)',
                        cursor: 'pointer',
                        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                        position: 'relative'
                      }}
                      className="agent-card-interactive"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ 
                          width: '32px', height: '32px', borderRadius: '8px', 
                          background: `${agent.color}25`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <agent.icon size={16} color={agent.color} />
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{agent.name}</span>
                            <span style={{ fontSize: '9px', fontWeight: 700, color: agent.color, background: `${agent.color}15`, padding: '1px 5px', borderRadius: '4px' }}>
                              STEP {agent.stepNumber}
                            </span>
                          </div>
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>{isActive ? 'Processing...' : agent.desc}</div>
                        </div>

                        {isActive ? (
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: agent.color }} className="pulse-star" />
                        ) : (
                          <ChevronRight size={14} color="var(--text-muted)" style={{ opacity: 0.6 }} />
                        )}
                      </div>

                      {/* Expandable Quick Connection Preview */}
                      {isExpanded && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '11px', color: 'var(--text-secondary)' }}
                        >
                          <p style={{ lineHeight: '1.4', marginBottom: '8px' }}>{agent.whatItDoes}</p>
                          
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.2)', padding: '6px 8px', borderRadius: '6px' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>{agent.upstream}</span>
                            <ArrowRight size={10} color={agent.color} />
                            <span style={{ fontWeight: 600, color: agent.color }}>{agent.name}</span>
                            <ArrowRight size={10} color={agent.color} />
                            <span style={{ color: 'var(--text-secondary)' }}>{agent.downstream}</span>
                          </div>

                          <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'flex-end' }}>
                            <span style={{ fontSize: '10px', color: 'var(--accent-terracotta)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                              View full details <ExternalLink size={10} />
                            </span>
                          </div>
                        </motion.div>
                      )}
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
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#4ade80' }} />
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 500 }}>System Active</span>
            </div>
          ) : (
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#4ade80' }} title="System Active" />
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
        background: 'transparent'
      }}>
        
        {/* Top Header Bar */}
        <header className="mobile-header" style={{ 
          height: '56px', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          padding: '0 28px',
          borderBottom: '1px solid var(--border-color)',
          zIndex: 5
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {!isSidebarOpen && (
              <button 
                onClick={() => setIsSidebarOpen(true)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '6px', display: 'flex', alignItems: 'center' }}
                className="icon-hover"
                title="Open Sidebar"
              >
                <Menu size={20} />
              </button>
            )}
            <span className="mobile-header-text" style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>
              {isMobile ? 'ResearchOS' : 'ResearchOS · Autonomous Multi-Agent Intelligence'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => setSelectedAgentDetails(AGENTS[0])}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: isMobile ? '6px 12px' : '8px 20px', borderRadius: '999px',
                background: '#464646', border: 'none',
                fontSize: isMobile ? '12px' : '15px', color: '#ff9c59', fontWeight: 500,
                cursor: 'pointer', fontFamily: 'var(--font-sans)',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)'
              }}
              className="icon-hover mobile-arch-btn"
            >
              <Network size={isMobile ? 16 : 18} strokeWidth={2.5} color="#ff9c59" />
              {!isMobile && <span>4-Agent Architecture</span>}
            </button>
          </div>
        </header>

        {/* Results / Content Workspace */}
        <div ref={contentRef} className="mobile-content" style={{ flex: 1, overflowY: 'auto', padding: isMobile ? '16px 16px' : '24px 48px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ width: '100%', maxWidth: '840px', display: 'flex', flexDirection: 'column', gap: isMobile ? '20px' : '32px' }}>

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
                    <h1 className="research-serif mobile-report-title" style={{ fontSize: isMobile ? '24px' : '36px', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '6px' }}>
                      {searchedTopic}
                    </h1>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Synthesized by ResearchOS 4-Agent Pipeline</span>
                  </div>

                  {/* Main Research Report Card */}
                  <div className="mobile-report-card" style={{ 
                    background: 'var(--card-bg)', 
                    borderRadius: isMobile ? '14px' : '20px', 
                    padding: isMobile ? '20px' : '36px', 
                    border: '1px solid var(--border-color)',
                    boxShadow: '0 8px 30px rgba(0,0,0,0.3)'
                  }}>
                    <div style={{ 
                      display: 'flex', alignItems: 'center', gap: '10px', 
                      color: 'var(--accent-terracotta)', fontSize: '11px', fontWeight: 700, 
                      letterSpacing: '2px', textTransform: 'uppercase', marginBottom: '24px' 
                    }}>
                      <Globe size={15} color="var(--accent-terracotta)" />
                      Research Report
                    </div>
                    
                    <div className="report-markdown" style={{ fontSize: '15px', lineHeight: 1.8, color: '#ece6dd' }}>
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MarkdownLinkRenderer}>
                        {results.report}
                      </ReactMarkdown>
                    </div>
                  </div>

                  {/* Critic Feedback Card */}
                  <div className="mobile-critic-card" style={{ 
                    background: 'rgba(38, 37, 34, 0.6)', 
                    borderRadius: isMobile ? '12px' : '16px', 
                    padding: isMobile ? '18px' : '28px', 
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
                  <DiaResearchLogo size={48} />
                  <div style={{ textAlign: 'center' }}>
                    <p className="research-serif" style={{ fontSize: '28px', color: 'var(--text-primary)', marginBottom: '8px' }}>
                      Investigating "{searchedTopic}"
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
                /* Dia Hero Display Screen */
                <div key="hero" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingTop: isMobile ? '60px' : '110px', width: '100%' }}>
                  <div style={{ marginBottom: '24px' }}>
                    <DiaResearchLogo size={isMobile ? 30 : 38} />
                  </div>

                  <h1 className="mobile-hero-title" style={{ 
                    fontSize: isMobile ? '32px' : '46px', 
                    fontWeight: 450, 
                    color: 'var(--text-primary)', 
                    letterSpacing: '-1px',
                    textAlign: 'center',
                    fontFamily: 'var(--font-sans)'
                  }}>
                    Start Your Research
                  </h1>
                </div>
              )}
            </AnimatePresence>

          </div>
        </div>

        {/* ── Floating Input Box Footer (Theme Matched) ── */}
        <div className="mobile-input-footer" style={{ 
          padding: isMobile ? '12px 12px 16px 12px' : '16px 32px 28px 32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isMobile ? '10px' : '14px',
          zIndex: 20
        }}>
          
          {/* Floating Search Box Card (Dark Theme Matched) */}
          <div style={{ maxWidth: '760px', width: '100%', position: 'relative' }}>
            <div className="mobile-input-card" style={{
              background: '#262422',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: isMobile ? '18px' : '24px',
              boxShadow: isFocused 
                ? '0 20px 50px rgba(0, 0, 0, 0.5), 0 0 0 2px rgba(218, 119, 86, 0.4)' 
                : '0 16px 40px rgba(0, 0, 0, 0.35)',
              padding: isMobile ? '12px 14px 10px 14px' : '16px 20px 14px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: isMobile ? '10px' : '14px',
              transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
            }}>
              {/* Top Row: Search Icon + Input Textarea */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Search size={18} color="var(--accent-terracotta)" style={{ flexShrink: 0 }} />
                <textarea
                  rows={1}
                  placeholder="Hey ResearchOS..."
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
                    fontSize: '16px',
                    fontFamily: 'inherit',
                    fontWeight: 450,
                    lineHeight: '1.4',
                    resize: 'none',
                    minHeight: '28px',
                    maxHeight: '140px',
                    paddingRight: topic ? '24px' : '0'
                  }}
                />
                {topic && status !== 'running' && (
                  <X 
                    size={16} 
                    onClick={() => setTopic('')}
                    style={{ color: 'var(--text-muted)', cursor: 'pointer', flexShrink: 0 }} 
                  />
                )}
              </div>

              {/* Bottom Row: + Add tabs or files (Left) & Terracotta Circle Arrow Button (Right) */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '8px',
                borderTop: '1px solid rgba(255, 255, 255, 0.07)'
              }}>


                {/* Right Action Button (Terracotta Orange Circle) */}
                <button
                  onClick={() => handleRun()}
                  disabled={status === 'running' || !topic.trim()}
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    border: 'none',
                    background: status === 'running' ? 'var(--text-muted)' : 'var(--accent-terracotta)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: status === 'running' || !topic.trim() ? 'not-allowed' : 'pointer',
                    opacity: topic.trim() && status !== 'running' ? 1 : 0.7,
                    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                    transform: topic.trim() && status !== 'running' ? 'scale(1)' : 'scale(0.95)',
                    boxShadow: topic.trim() && status !== 'running' ? '0 4px 14px rgba(218, 119, 86, 0.35)' : 'none'
                  }}
                  title="Execute Research"
                >
                  {status === 'running' ? (
                    <Loader2 className="spin" size={16} color="#ffffff" />
                  ) : (
                    <ArrowUp size={18} strokeWidth={2.8} />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="mobile-footer-text" style={{ textAlign: 'center', fontSize: isMobile ? '10px' : '11px', color: 'var(--text-muted)', opacity: 0.7, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <p>{isMobile ? 'ResearchOS · Llama 3.3 70B & Tavily API' : 'ResearchOS AI Agent Pipeline · Powered by Llama 3.3 70B & Tavily API'}</p>
            
            {/* User Contact Details Footer */}
            <div className="mobile-footer-links" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: isMobile ? '6px' : '12px', flexWrap: 'wrap' }}>
              <span>Created by Rishi Ghosh</span>
              <span>·</span>
              <a href="mailto:coderrishi183@gmail.com" style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: '2px', transition: 'color 0.2s' }} onMouseOver={e => e.target.style.color='var(--accent-terracotta)'} onMouseOut={e => e.target.style.color='inherit'}>Email</a>
              <span>·</span>
              <a href="https://x.com/wasRizzii" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: '2px', transition: 'color 0.2s' }} onMouseOver={e => e.target.style.color='var(--accent-terracotta)'} onMouseOut={e => e.target.style.color='inherit'}>X (Twitter)</a>
              <span>·</span>
              <a href="https://github.com/rishiii183" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: '2px', transition: 'color 0.2s' }} onMouseOver={e => e.target.style.color='var(--accent-terracotta)'} onMouseOut={e => e.target.style.color='inherit'}>GitHub</a>
              <span>·</span>
              <a href="https://www.linkedin.com/in/rishighoshofficial/" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: '2px', transition: 'color 0.2s' }} onMouseOver={e => e.target.style.color='var(--accent-terracotta)'} onMouseOut={e => e.target.style.color='inherit'}>LinkedIn</a>
            </div>
          </div>
        </div>
      </main>

      {/* ── Interactive Agent Details & Architecture Modal ── */}
      <AnimatePresence>
        {selectedAgentDetails && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.6)',
              backdropFilter: 'blur(20px) saturate(160%)',
              WebkitBackdropFilter: 'blur(20px) saturate(160%)',
              zIndex: 100,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: isMobile ? '12px' : '24px'
            }}
            onClick={() => setSelectedAgentDetails(null)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="mobile-modal-content"
              style={{
                background: 'rgba(28, 26, 24, 0.88)',
                backdropFilter: 'blur(30px) saturate(180%)',
                WebkitBackdropFilter: 'blur(30px) saturate(180%)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: isMobile ? '18px' : '24px',
                maxWidth: '680px',
                width: '100%',
                padding: isMobile ? '24px 18px' : '36px',
                boxShadow: '0 32px 80px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: isMobile ? '16px' : '24px',
                maxHeight: isMobile ? '85vh' : 'none',
                overflowY: isMobile ? 'auto' : 'visible'
              }}
            >
              {/* Frosted Glass Close Button */}
              <button
                onClick={() => setSelectedAgentDetails(null)}
                style={{
                  position: 'absolute', right: '22px', top: '22px',
                  background: 'rgba(255, 255, 255, 0.06)', 
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer', padding: '8px', borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  backdropFilter: 'blur(10px)',
                  transition: 'all 0.15s ease'
                }}
                className="icon-hover"
                title="Close modal"
              >
                <X size={16} />
              </button>

              {/* Modal Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
                <div style={{
                  width: '52px', height: '52px', borderRadius: '16px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: `1px solid ${selectedAgentDetails.color}60`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  backdropFilter: 'blur(10px)'
                }}>
                  <selectedAgentDetails.icon size={26} color={selectedAgentDetails.color} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <h2 style={{ fontSize: '22px', fontWeight: 500, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)', letterSpacing: '-0.3px' }}>
                      {selectedAgentDetails.name}
                    </h2>
                    <span style={{ 
                      fontSize: '10px', fontWeight: 700, 
                      background: `${selectedAgentDetails.color}20`, 
                      color: selectedAgentDetails.color,
                      border: `1px solid ${selectedAgentDetails.color}40`,
                      padding: '3px 9px', borderRadius: '12px',
                      letterSpacing: '0.5px'
                    }}>
                      STEP {selectedAgentDetails.stepNumber} OF 4
                    </span>
                  </div>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '3px' }}>
                    {selectedAgentDetails.desc}
                  </p>
                </div>
              </div>

              {/* Blurry Interactive Pipeline Navigation Bar */}
              <div className="mobile-modal-pipeline" style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'rgba(0, 0, 0, 0.25)',
                backdropFilter: 'blur(12px)',
                padding: isMobile ? '8px' : '8px 12px',
                borderRadius: '16px',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                flexWrap: isMobile ? 'wrap' : 'nowrap',
                gap: isMobile ? '4px' : '0'
              }}>
                {AGENTS.map((a, index) => {
                  const isSelected = selectedAgentDetails.id === a.id;
                  return (
                    <React.Fragment key={a.id}>
                      <button
                        onClick={() => setSelectedAgentDetails(a)}
                        style={{
                          background: isSelected ? `${a.color}25` : 'transparent',
                          border: isSelected ? `1px solid ${a.color}80` : '1px solid transparent',
                          borderRadius: '10px',
                          padding: isMobile ? '5px 8px' : '6px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          cursor: 'pointer',
                          color: isSelected ? 'var(--text-primary)' : 'var(--text-muted)',
                          fontSize: isMobile ? '11px' : '12px',
                          fontWeight: isSelected ? 600 : 400,
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <a.icon size={13} color={a.color} />
                        <span>{a.name.split(' ')[0]}</span>
                      </button>
                      {index < AGENTS.length - 1 && (
                        <ArrowRight size={12} color="var(--text-muted)" style={{ opacity: 0.3, display: isMobile ? 'none' : 'block' }} className="pipeline-arrow-mobile" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* What Does It Do? Glass Card */}
              <div style={{ 
                background: 'rgba(255, 255, 255, 0.03)', 
                backdropFilter: 'blur(14px)',
                padding: '20px 22px', 
                borderRadius: '16px', 
                border: '1px solid rgba(255, 255, 255, 0.07)' 
              }}>
                <h4 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Info size={15} color={selectedAgentDetails.color} />
                  What Does It Do?
                </h4>
                <p style={{ fontSize: '13px', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  {selectedAgentDetails.whatItDoes}
                </p>
              </div>

              {/* How It Connects With Other Agents Glass Card */}
              <div style={{ 
                background: 'rgba(255, 255, 255, 0.03)', 
                backdropFilter: 'blur(14px)',
                padding: '20px 22px', 
                borderRadius: '16px', 
                border: '1px solid rgba(255, 255, 255, 0.07)' 
              }}>
                <h4 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Network size={15} color={selectedAgentDetails.color} />
                  How It Connects With Other Agents
                </h4>
                
                <p style={{ fontSize: '13px', lineHeight: 1.6, color: 'var(--text-secondary)', marginBottom: '16px' }}>
                  {selectedAgentDetails.howItConnects}
                </p>

                {/* Upstream ➔ Active Agent ➔ Downstream Chain */}
                <div className="mobile-modal-chain" style={{
                  display: 'flex',
                  alignItems: isMobile ? 'stretch' : 'center',
                  justifyContent: 'space-between',
                  flexDirection: isMobile ? 'column' : 'row',
                  background: 'rgba(0, 0, 0, 0.25)',
                  backdropFilter: 'blur(10px)',
                  padding: isMobile ? '12px' : '14px 18px',
                  borderRadius: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  gap: isMobile ? '8px' : '0'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <span style={{ fontSize: '9px', color: 'var(--text-muted)', letterSpacing: '0.5px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>UPSTREAM DATA</span>
                    <span style={{ fontSize: '12px', fontWeight: 500, color: '#ece6dd' }}>{selectedAgentDetails.upstream}</span>
                  </div>

                  <ArrowRight size={16} color={selectedAgentDetails.color} style={{ opacity: 0.8 }} />

                  <div style={{ 
                    textAlign: 'center', 
                    padding: '8px 16px', 
                    borderRadius: '10px', 
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: `1px solid ${selectedAgentDetails.color}60`
                  }}>
                    <span style={{ fontSize: '9px', color: selectedAgentDetails.color, fontWeight: 700, letterSpacing: '0.5px', display: 'block', marginBottom: '2px' }}>ACTIVE AGENT</span>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>{selectedAgentDetails.name}</span>
                  </div>

                  <ArrowRight size={16} color={selectedAgentDetails.color} style={{ opacity: 0.8 }} />

                  <div style={{ textAlign: 'center' }}>
                    <span style={{ fontSize: '9px', color: 'var(--text-muted)', letterSpacing: '0.5px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>DOWNSTREAM RECEIVER</span>
                    <span style={{ fontSize: '12px', fontWeight: 500, color: '#ece6dd' }}>{selectedAgentDetails.downstream}</span>
                  </div>
                </div>
              </div>

              {/* Data Payload Details Glass Cards */}
              <div className="mobile-data-grid" style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div style={{ background: 'rgba(255, 255, 255, 0.025)', backdropFilter: 'blur(10px)', padding: '14px 16px', borderRadius: '14px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.5px', display: 'block', marginBottom: '4px' }}>INPUT DATA FORMAT</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{selectedAgentDetails.inputData}</span>
                </div>

                <div style={{ background: 'rgba(255, 255, 255, 0.025)', backdropFilter: 'blur(10px)', padding: '14px 16px', borderRadius: '14px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.5px', display: 'block', marginBottom: '4px' }}>OUTPUT PAYLOAD</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{selectedAgentDetails.outputData}</span>
                </div>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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

        .agent-card-interactive:hover {
          background: rgba(255, 255, 255, 0.05) !important;
          transform: translateY(-1px);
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

        .dia-add-btn:hover {
          color: var(--text-primary) !important;
        }
        .dia-add-btn:hover svg {
          stroke: var(--text-primary) !important;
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
