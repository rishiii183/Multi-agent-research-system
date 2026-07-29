import React, { useState, useEffect, useRef } from 'react';
import { Search, BookOpen, PenTool, ShieldCheck, Terminal, Send, Activity, ChevronRight, CheckCircle2, Loader2, Download, FileText, MessageSquare, ChevronDown, ChevronUp, Sparkles, Globe, Cpu, ArrowUp, CornerDownLeft, Plus, Clock, Trash2, History } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const AGENTS = [
  { id: 'search', name: 'Search Agent', icon: Search, color: '#06b6d4', desc: 'Web Exploration' },
  { id: 'reader', name: 'Reader Agent', icon: BookOpen, color: '#6366f1', desc: 'Content Extraction' },
  { id: 'writer', name: 'Writer Chain', icon: PenTool, color: '#a855f7', desc: 'Report Synthesis' },
  { id: 'critic', name: 'Critic Chain', icon: ShieldCheck, color: '#10b981', desc: 'Quality Control' },
];

const SUGGESTED_PROMPTS = [
  "Delhi protest recent news & updates",
  "Latest AI agent frameworks comparison 2026",
  "Breakthroughs in renewable energy tech",
  "Quantum computing commercial applications"
];

function App() {
  const [topic, setTopic] = useState('');
  const [status, setStatus] = useState('idle'); // idle, running, complete
  const [currentStep, setCurrentStep] = useState(null);
  const [results, setResults] = useState(null);
  const [logs, setLogs] = useState([]);
  const [showRawSearch, setShowRawSearch] = useState(false);
  const [showScraped, setShowScraped] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [activeTab, setActiveTab] = useState('history'); // 'history' or 'agents'
  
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
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleRun = async (overrideTopic) => {
    const targetTopic = (typeof overrideTopic === 'string' ? overrideTopic : topic).trim();
    if (!targetTopic) return;
    if (typeof overrideTopic === 'string') setTopic(targetTopic);
    
    setStatus('running');
    setLogs([]);
    setResults(null);
    setShowRawSearch(false);
    setShowScraped(false);
    
    addLog(`Initializing ResearchOS for topic: "${targetTopic}"`, 'system');
    
    try {
      setCurrentStep('search');
      addLog('Deploying Search Agent...', 'info');
      
      const response = await fetch('http://localhost:8000/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: targetTopic }),
      });
      
      if (!response.ok) throw new Error('Backend failed to process request');
      
      const data = await response.json();
      
      addLog('Research pipeline complete. Finalizing data blocks...', 'success');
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
        const updated = [newHistoryItem, ...prev.filter(h => h.topic.toLowerCase() !== targetTopic.toLowerCase())].slice(0, 25);
        try { localStorage.setItem('research_history_v1', JSON.stringify(updated)); } catch (e) {}
        return updated;
      });
    } catch (err) {
      addLog(`Error: ${err.message}`, 'error');
      setStatus('idle');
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

  const handleNewResearch = () => {
    setTopic('');
    setResults(null);
    setStatus('idle');
    setCurrentStep(null);
  };

  return (
    <div className="app-container" style={{ display: 'flex', height: '100vh', width: '100vw' }}>
      <div className="grid-bg" />
      <div className="glow-orb" />

      {/* ── Sidebar ── */}
      <aside style={{ 
        width: '320px', 
        borderRight: '1px solid var(--border-color)', 
        background: '#171717',
        padding: '24px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        zIndex: 10
      }}>
        {/* Header & Logo */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ 
              width: '34px', height: '34px', borderRadius: '8px', 
              background: '#10a37f', display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 14px rgba(16, 163, 127, 0.3)'
            }}>
              <Activity size={18} color="#fff" />
            </div>
            <h1 style={{ fontSize: '20px', fontWeight: 800, letterSpacing: '-0.5px', fontFamily: 'Syne', color: '#ececec' }}>Research<span style={{ color: '#10a37f' }}>OS</span></h1>
          </div>
        </div>

        {/* New Research Button */}
        <button
          onClick={handleNewResearch}
          style={{
            width: '100%',
            padding: '10px 16px',
            borderRadius: '8px',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            background: '#212121',
            color: '#ececec',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            transition: 'all 0.2s ease',
          }}
          className="chip-btn"
        >
          <Plus size={16} color="#10a37f" />
          <span>New Research</span>
        </button>

        {/* Sidebar Nav Tabs */}
        <div style={{
          display: 'flex',
          background: 'rgba(15, 23, 42, 0.6)',
          padding: '3px',
          borderRadius: '10px',
          border: '1px solid var(--border-color)'
        }}>
          <button
            onClick={() => setActiveTab('history')}
            style={{
              flex: 1,
              padding: '6px 12px',
              borderRadius: '7px',
              border: 'none',
              background: activeTab === 'history' ? 'rgba(99, 102, 241, 0.2)' : 'transparent',
              color: activeTab === 'history' ? '#fff' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              transition: 'all 0.2s'
            }}
          >
            <History size={13} />
            <span>Search History ({history.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('agents')}
            style={{
              flex: 1,
              padding: '6px 12px',
              borderRadius: '7px',
              border: 'none',
              background: activeTab === 'agents' ? 'rgba(99, 102, 241, 0.2)' : 'transparent',
              color: activeTab === 'agents' ? '#fff' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              transition: 'all 0.2s'
            }}
          >
            <Cpu size={13} />
            <span>Agents</span>
          </button>
        </div>

        {/* Tab Content */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {activeTab === 'history' ? (
            /* History Tab */
            <div>
              {history.length === 0 ? (
                <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)', opacity: 0.6 }}>
                  <Clock size={28} style={{ marginBottom: '12px', strokeWidth: 1.5 }} />
                  <p style={{ fontSize: '12px', fontWeight: 500 }}>No search history yet</p>
                  <p style={{ fontSize: '10px', marginTop: '4px' }}>Completed queries will be saved here</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {history.map((item) => {
                    const isSelected = results && topic.toLowerCase() === item.topic.toLowerCase();
                    return (
                      <div
                        key={item.id}
                        onClick={() => handleSelectHistory(item)}
                        style={{
                          padding: '12px 14px',
                          borderRadius: '10px',
                          background: isSelected ? 'rgba(99, 102, 241, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid',
                          borderColor: isSelected ? 'rgba(99, 102, 241, 0.35)' : 'rgba(255, 255, 255, 0.04)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          transition: 'all 0.2s'
                        }}
                        className="history-item"
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <h4 style={{ 
                            fontSize: '12px', 
                            fontWeight: 600, 
                            color: isSelected ? '#fff' : '#cbd5e1',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}>
                            {item.topic}
                          </h4>
                          <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                            {item.date}
                          </span>
                        </div>

                        <button
                          onClick={(e) => handleDeleteHistoryItem(e, item.id)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                            padding: '4px',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            opacity: 0.6,
                            transition: 'opacity 0.2s'
                          }}
                          className="delete-btn"
                          title="Delete entry"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Agents Tab */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {AGENTS.map((agent) => {
                const isActive = currentStep === agent.id;
                const isDone = results && status === 'complete';
                return (
                  <div key={agent.id} style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: isActive ? 'rgba(99, 102, 241, 0.1)' : 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid',
                    borderColor: isActive ? 'rgba(99, 102, 241, 0.35)' : isDone ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.04)',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}>
                    {isActive && (
                      <motion.div 
                        layoutId="active-pill"
                        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '3px', background: agent.color }}
                      />
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ 
                        width: '32px', height: '32px', borderRadius: '8px', 
                        background: isActive ? `${agent.color}25` : 'rgba(255, 255, 255, 0.04)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}>
                        <agent.icon size={16} color={isActive ? agent.color : '#64748b'} />
                      </div>
                      <div>
                        <h3 style={{ fontSize: '13px', fontWeight: 600, color: isActive ? '#fff' : '#cbd5e1' }}>{agent.name}</h3>
                        <p style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{isActive ? 'Processing...' : agent.desc}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Status */}
        <div style={{ padding: '16px', borderRadius: '12px', background: 'rgba(15, 23, 42, 0.5)', border: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 10px #10b98180' }} />
            <span style={{ fontSize: '11px', fontWeight: 600, color: '#fff' }}>System Active</span>
          </div>
          <p style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'IBM Plex Mono' }}>Llama 3.3 70B Engine</p>
        </div>
      </aside>

      {/* ── Main Area ── */}
      <main style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column', 
        height: '100vh', 
        position: 'relative',
        overflow: 'hidden'
      }}>
        
        {/* Results Area (Scrollable) */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '48px 48px 20px 48px', display: 'flex', flexDirection: 'column', gap: '40px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '40px', width: '100%' }}>
            {/* Output Area */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
              <AnimatePresence mode="wait">
                {results ? (
                  <motion.div 
                    key="results"
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {/* Final Report Card */}
                    <div style={{ 
                      background: 'rgba(9, 13, 26, 0.5)', 
                      borderRadius: '16px', 
                      padding: '48px', 
                      border: '1px solid rgba(255, 255, 255, 0.03)',
                      boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
                      marginBottom: '32px'
                    }}>
                      <div style={{ 
                        display: 'flex', alignItems: 'center', gap: '12px', 
                        color: 'var(--accent-green)', fontSize: '10px', fontWeight: 800, 
                        letterSpacing: '4px', textTransform: 'uppercase', marginBottom: '32px' 
                      }}>
                        <div style={{ flex: 0, width: '4px', height: '4px', borderRadius: '50%', background: 'var(--accent-green)' }} />
                        Final Report
                        <div style={{ flex: 1, height: '1px', background: 'rgba(34, 197, 94, 0.15)' }} />
                      </div>
                      
                      <div className="report-markdown" style={{ fontSize: '15px', lineHeight: 1.9, color: '#e2e8f0' }}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {results.report}
                        </ReactMarkdown>
                      </div>
                    </div>

                    {/* Critic Feedback Card */}
                    <div style={{ 
                      background: 'rgba(13, 13, 30, 0.5)', 
                      borderRadius: '16px', 
                      padding: '40px', 
                      border: '1px solid rgba(129, 140, 248, 0.1)'
                    }}>
                      <div style={{ 
                        display: 'flex', alignItems: 'center', gap: '12px', 
                        color: 'var(--accent-purple)', fontSize: '10px', fontWeight: 800, 
                        letterSpacing: '4px', textTransform: 'uppercase', marginBottom: '24px' 
                      }}>
                        <div style={{ flex: 0, width: '4px', height: '4px', borderRadius: '50%', background: 'var(--accent-purple)' }} />
                        Critic Feedback
                        <div style={{ flex: 1, height: '1px', background: 'rgba(129, 140, 248, 0.15)' }} />
                      </div>
                      <div className="feedback-markdown" style={{ fontSize: '14px', lineHeight: 1.8, color: '#a5b4fc', opacity: 0.9 }}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {results.feedback}
                        </ReactMarkdown>
                      </div>
                    </div>

                    {/* Expanders matching screenshots */}
                    <div style={{ marginTop: '40px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <Expander title="Raw Search Results" icon={Search} isOpen={showRawSearch} onToggle={() => setShowRawSearch(!showRawSearch)}>
                        <pre style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', padding: '12px' }}>{results.search_results}</pre>
                      </Expander>
                      <Expander title="Scraped Content" icon={BookOpen} isOpen={showScraped} onToggle={() => setShowScraped(!showScraped)}>
                        <pre style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', padding: '12px' }}>{results.scraped_content}</pre>
                      </Expander>
                    </div>
                  </motion.div>
                ) : status === 'running' ? (
                  <div key="loader" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '100px 0', gap: '20px' }}>
                    <Loader2 className="spin" size={40} color="var(--accent-blue)" />
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 600 }}>Agents Synchronizing...</p>
                  </div>
                ) : (
                  <div key="empty" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '100px 0', opacity: 0.3 }}>
                    <Activity size={48} style={{ marginBottom: '24px' }} />
                    <p style={{ fontSize: '14px', fontWeight: 500 }}>System Ready for Directive</p>
                  </div>
                )}
              </AnimatePresence>
            </section>
          </div>
        </div>

        {/* Input Footer Section (ChatGPT / Claude Inspired) */}
        <div style={{ 
          padding: '16px 32px 32px 32px',
          background: 'linear-gradient(to top, var(--bg-color) 85%, transparent)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '14px',
          zIndex: 20
        }}>
          {/* Quick Suggestion Chips */}
          {status === 'idle' && !results && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                justifyContent: 'center',
                maxWidth: '850px',
                width: '100%'
              }}
            >
              {SUGGESTED_PROMPTS.map((promptText, idx) => (
                <button
                  key={idx}
                  onClick={() => handleRun(promptText)}
                  className="chip-btn"
                  style={{
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '20px',
                    padding: '6px 14px',
                    color: '#94a3b8',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Sparkles size={12} color="var(--accent-blue)" />
                  <span>{promptText}</span>
                </button>
              ))}
            </motion.div>
          )}

          {/* ChatGPT / Claude Style Chat Input Container */}
          <div style={{
            maxWidth: '850px',
            width: '100%',
            position: 'relative'
          }}>
            <div style={{
              background: 'rgba(15, 20, 32, 0.85)',
              backdropFilter: 'blur(24px)',
              borderRadius: '24px',
              border: isFocused ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: isFocused 
                ? '0 16px 40px -10px rgba(0, 0, 0, 0.6), 0 0 25px rgba(56, 189, 248, 0.15)' 
                : '0 12px 32px -8px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.03)',
              padding: '16px 20px 12px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
            }}>
              {/* Text Input / Textarea */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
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
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#f8fafc',
                    fontSize: '15px',
                    fontFamily: 'inherit',
                    fontWeight: 450,
                    lineHeight: '1.5',
                    resize: 'none',
                    minHeight: '44px',
                    maxHeight: '160px'
                  }}
                />
              </div>

              {/* Bottom Action Bar inside Chat Box */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '8px',
                borderTop: '1px solid rgba(255, 255, 255, 0.05)'
              }}>
                {/* Left Tool Status Pills */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '5px',
                    padding: '4px 10px', borderRadius: '12px',
                    background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.2)',
                    fontSize: '11px', color: '#38bdf8', fontWeight: 600
                  }}>
                    <Globe size={12} />
                    <span>Web Search</span>
                  </div>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '5px',
                    padding: '4px 10px', borderRadius: '12px',
                    background: 'rgba(192, 132, 252, 0.08)', border: '1px solid rgba(192, 132, 252, 0.2)',
                    fontSize: '11px', color: '#c084fc', fontWeight: 600
                  }}>
                    <Cpu size={12} />
                    <span>4-Agent Pipeline</span>
                  </div>
                </div>

                {/* Right Action Button & Shortcut */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', opacity: 0.6, display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <CornerDownLeft size={10} /> Enter
                  </span>

                  <button
                    onClick={() => handleRun()}
                    disabled={status === 'running' || !topic.trim()}
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      border: 'none',
                      background: status === 'running'
                        ? 'rgba(255,255,255,0.1)'
                        : topic.trim()
                          ? 'linear-gradient(135deg, #38bdf8 0%, #818cf8 100%)'
                          : 'rgba(255, 255, 255, 0.08)',
                      color: topic.trim() && status !== 'running' ? '#0f172a' : '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: status === 'running' || !topic.trim() ? 'not-allowed' : 'pointer',
                      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                      boxShadow: topic.trim() && status !== 'running' ? '0 4px 14px rgba(56, 189, 248, 0.35)' : 'none',
                      transform: topic.trim() && status !== 'running' ? 'scale(1)' : 'scale(0.95)'
                    }}
                    title={status === 'running' ? 'Pipeline active...' : 'Send Directive'}
                  >
                    {status === 'running' ? (
                      <Loader2 className="spin" size={16} color="#38bdf8" />
                    ) : (
                      <ArrowUp size={18} strokeWidth={2.5} />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <p style={{ textAlign: 'center', fontSize: '11px', color: 'var(--text-muted)', opacity: 0.55 }}>
            ResearchOS AI Agent System · Powered by Llama 3.3 70B & Tavily
          </p>
        </div>
      </main>

      <style>{`
        .spin { animation: spin 1.5s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        
        .chip-btn:hover {
          background: rgba(56, 189, 248, 0.12) !important;
          border-color: rgba(56, 189, 248, 0.3) !important;
          color: #f8fafc !important;
          transform: translateY(-1px);
        }
        
        .report-markdown h1, .report-markdown h2, .report-markdown h3 { 
          font-family: 'Syne', sans-serif; 
          margin: 24px 0 16px 0; 
          color: #fff;
          font-weight: 700;
        .history-item:hover {
          background: rgba(99, 102, 241, 0.15) !important;
          border-color: rgba(99, 102, 241, 0.3) !important;
        }
        .history-item:hover .delete-btn {
          opacity: 1 !important;
        }
        .delete-btn:hover {
          color: #ef4444 !important;
          background: rgba(239, 68, 68, 0.15) !important;
        }

        .report-markdown h1, .report-markdown h2, .report-markdown h3 { 
          font-family: 'Syne', sans-serif; 
          margin: 24px 0 16px 0; 
          color: #fff;
          font-weight: 700;
        }
        .report-markdown h1 { fontSize: 24px; }
        .report-markdown h2 { fontSize: 18px; letterSpacing: -0.5px; }
        .report-markdown p { margin-bottom: 16px; }
        .report-markdown ul, .report-markdown ol { margin-bottom: 24px; padding-left: 20px; }
        .report-markdown li { margin-bottom: 8px; }
        .report-markdown strong { color: var(--accent-blue); font-weight: 600; }
        .report-markdown blockquote { 
          border-left: 3px solid var(--accent-blue); 
          padding-left: 20px; 
          color: var(--text-secondary); 
          margin: 20px 0;
        }
        .report-markdown a { color: var(--accent-blue); text-decoration: none; }
        .report-markdown a:hover { text-decoration: underline; }
      `}</style>
    </div>
  );
}

function Expander({ title, icon: Icon, children, isOpen, onToggle }) {
  return (
    <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', background: 'rgba(255, 255, 255, 0.02)', overflow: 'hidden' }}>
      <button 
        onClick={onToggle}
        style={{ width: '100%', padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'none', border: 'none', cursor: 'pointer', color: '#fff' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Icon size={16} color="var(--text-muted)" />
          <span style={{ fontSize: '13px', fontWeight: 600 }}>{title}</span>
        </div>
        {isOpen ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
      </button>
      {isOpen && (
        <div style={{ padding: '0 24px 24px 24px', borderTop: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.2)' }}>
          {children}
        </div>
      )}
    </div>
  );
}

export default App;
