import React, { useState, useMemo, useCallback, useRef } from 'react';
import { Upload, ChevronRight, ChevronDown, Clock, Database, FileCode, Search, Activity, AlignLeft, BarChart2, Info, AlertTriangle } from 'lucide-react';

// --- ヘルパー関数 ---
const formatTime = (sec) => {
  if (!sec) return '0.00 ms';
  return (sec * 1000).toFixed(3) + ' ms';
};

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// ヒートマップ用の色計算関数
const getHeatmapColors = (ratio, isSelected, isMatch) => {
  if (isSelected) {
    return { bg: '#dbeafe', hover: '#bfdbfe', text: 'text-blue-900', font: '' };
  }
  if (isMatch) {
    return { bg: '#fefce8', hover: '#fef08a', text: 'text-slate-800', font: 'font-bold' };
  }
  
  // 割合に応じて透過度を計算 (最大30%の赤色)
  const alpha = Math.min(1, Math.max(0, ratio)) * 0.3;
  if (alpha <= 0.01) {
    return { bg: '#ffffff', hover: '#f8fafc', text: 'text-slate-800', font: '' };
  }

  // スクロール時の透けを防止するため、白(255,255,255)と赤(239,68,68)を合成して不透明色にする
  const r = Math.round(255 * (1 - alpha) + 239 * alpha);
  const g = Math.round(255 * (1 - alpha) + 68 * alpha);
  const b = Math.round(255 * (1 - alpha) + 68 * alpha);
  
  // hover時は少し暗くする
  const hr = Math.floor(r * 0.96);
  const hg = Math.floor(g * 0.96);
  const hb = Math.floor(b * 0.96);

  return {
    bg: `rgb(${r}, ${g}, ${b})`,
    hover: `rgb(${hr}, ${hg}, ${hb})`,
    text: 'text-slate-800',
    font: ''
  };
};

// --- ツリーノードコンポーネント (パフォーマンス最適化のためReact.memoを使用) ---
interface TreeNodeProps {
  node: any;
  onSelect: (node: any) => void;
  selectedId?: string;
  searchTerm: string;
  parentTotalTime: number;
}

const TreeNode = React.memo(({ node, onSelect, selectedId, searchTerm, parentTotalTime }: TreeNodeProps) => {
  const [expanded, setExpanded] = useState(node.level < 2);
  const [displayCount, setDisplayCount] = useState(100);

  const isMatch = searchTerm && node.name && node.name.toLowerCase().includes(searchTerm.toLowerCase());
  const isSelected = selectedId === node.id;
  const hasChildren = node.children && node.children.length > 0;

  // 親ノードの実行時間に対する割合を算出
  const parentRatio = parentTotalTime > 0 ? node.totalTime / parentTotalTime : 0;
  const colors = getHeatmapColors(parentRatio, isSelected, isMatch);

  // カスタムCSS変数で背景色を制御
  const rowStyle = {
    '--row-bg': colors.bg,
    '--row-bg-hover': colors.hover,
  } as React.CSSProperties;

  return (
    <div className="text-sm font-mono flex flex-col w-full">
      <div
        className={`group flex items-stretch cursor-pointer border-b border-slate-100 transition-colors bg-[var(--row-bg)] hover:bg-[var(--row-bg-hover)] ${colors.text} ${colors.font}`}
        style={rowStyle}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(node);
        }}
      >
        {/* 時間 */}
        <div 
          className="sticky left-0 shrink-0 text-right pr-3 py-1 border-r border-slate-200 text-slate-600 flex items-center justify-end z-10 transition-colors bg-[var(--row-bg)] group-hover:bg-[var(--row-bg-hover)]" 
          style={{ width: 'var(--col-time-width)' }}
        >
          {formatTime(node.totalTime)}
        </div>
        {/* メモリ */}
        <div 
          className="sticky shrink-0 text-right pr-3 py-1 border-r border-slate-200 text-slate-500 flex items-center justify-end z-10 transition-colors bg-[var(--row-bg)] group-hover:bg-[var(--row-bg-hover)]" 
          style={{ width: 'var(--col-mem-width)', left: 'var(--col-time-width)' }}
        >
          {formatBytes(node.totalMem)}
        </div>
        
        {/* 関数名 */}
        <div className="flex-1 flex items-stretch min-w-0 pl-2">
          {/* インデント線 */}
          <div className="flex shrink-0">
            {Array.from({ length: node.level }).map((_, i) => (
              <div key={i} className="w-[20px] border-r border-slate-100/50"></div>
            ))}
          </div>
          
          {/* 内容 */}
          <div className="flex items-center min-w-0 overflow-hidden py-1">
            <span 
              className="w-[20px] flex justify-center shrink-0 text-slate-400 hover:text-slate-600"
              onClick={(e) => {
                if (hasChildren) {
                  e.stopPropagation();
                  setExpanded(!expanded);
                }
              }}
            >
              {hasChildren ? (expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />) : <span className="w-4" />}
            </span>
            <span className="truncate ml-1">{node.name || '{unknown}'}</span>
          </div>
        </div>
      </div>
      
      {/* 子要素 */}
      {expanded && hasChildren && (
        <div className="flex flex-col w-full">
          {node.children.slice(0, displayCount).map(child => (
            <TreeNode 
              key={child.id} 
              node={child} 
              onSelect={onSelect} 
              selectedId={selectedId} 
              searchTerm={searchTerm}
              parentTotalTime={node.totalTime}
            />
          ))}
          {node.children.length > displayCount && (
            <div className="group flex items-stretch border-b border-slate-100 text-blue-500 bg-white hover:bg-slate-50 cursor-pointer transition-colors" onClick={() => setDisplayCount(c => c + 100)}>
              <div 
                className="sticky left-0 shrink-0 border-r border-slate-200 bg-white group-hover:bg-slate-50 z-10 transition-colors" 
                style={{ width: 'var(--col-time-width)' }}
              ></div>
              <div 
                className="sticky shrink-0 border-r border-slate-200 bg-white group-hover:bg-slate-50 z-10 transition-colors" 
                style={{ width: 'var(--col-mem-width)', left: 'var(--col-time-width)' }}
              ></div>
              <div className="flex-1 flex items-stretch min-w-0 pl-2">
                <div className="flex shrink-0">
                  {Array.from({ length: node.level + 1 }).map((_, i) => (
                    <div key={i} className="w-[20px] border-r border-slate-100"></div>
                  ))}
                </div>
                <div className="py-1 pl-2 text-xs flex items-center">
                  さらに表示 ({node.children.length - displayCount} 件)...
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}, (prev: TreeNodeProps, next: TreeNodeProps) => {
  return prev.node === next.node && 
         prev.searchTerm === next.searchTerm && 
         prev.parentTotalTime === next.parentTotalTime &&
         (prev.selectedId === prev.node.id) === (next.selectedId === next.node.id);
});

// --- メインアプリケーション ---
export default function App() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [traceData, setTraceData] = useState(null);
  
  const [activeTab, setActiveTab] = useState('tree'); // 'tree' or 'stats'
  const [selectedNode, setSelectedNode] = useState(null);
  
  // 検索・ソート状態
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'totalTime', direction: 'desc' });

  // カラム幅の状態
  const [colWidths, setColWidths] = useState({ time: 100, mem: 90 });

  // カラムのリサイズ処理
  const handleResize = (col) => (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = colWidths[col];

    const onMouseMove = (moveEvent) => {
      const delta = moveEvent.clientX - startX;
      setColWidths(prev => ({
        ...prev,
        [col]: Math.max(60, startWidth + delta) // 最小幅60px
      }));
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  // ファイルパース処理
  const parseFormat1 = (lines) => {
    const root = { id: 'root', name: '{main}', level: 0, children: [], totalTime: 0, totalMem: 0, startTime: 0, startMem: 0 };
    const callsMap = {};
    const activeStack = [root];
    const statsMap = {};

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || (line[0] !== '\t' && !/\d/.test(line[0]))) continue;

      const parts = line.split('\t');
      if (parts.length < 3) continue;

      const level = parseInt(parts[0], 10);
      const funcNum = parts[1];
      const type = parts[2];

      if (type === '0') {
        const call = {
          id: funcNum,
          level: level,
          startTime: parseFloat(parts[3]) || 0,
          startMem: parseInt(parts[4], 10) || 0,
          name: parts[5] || '',
          fileName: parts[8] || '',
          lineNum: parts[9] || '',
          args: parts.slice(11),
          children: [],
          totalTime: 0,
          totalMem: 0,
          returnValue: null
        };
        callsMap[funcNum] = call;

        let parent = activeStack[level - 1];
        if (!parent) parent = root;
        parent.children.push(call);
        activeStack[level] = call;

      } else if (type === '1') {
        const call = callsMap[funcNum];
        if (call) {
          const endTime = parseFloat(parts[3]) || 0;
          const endMem = parseInt(parts[4], 10) || 0;
          call.totalTime = Math.max(0, endTime - call.startTime);
          call.totalMem = endMem - call.startMem;

          if (!statsMap[call.name]) {
            statsMap[call.name] = { name: call.name, calls: 0, totalTime: 0, totalMem: 0 };
          }
          statsMap[call.name].calls++;
          statsMap[call.name].totalTime += call.totalTime;
          statsMap[call.name].totalMem += call.totalMem;

          if (level === 1) {
            root.totalTime += call.totalTime;
            root.totalMem += call.totalMem;
          }
        }
      } else if (type === 'R') {
        const call = callsMap[funcNum];
        if (call) {
          call.returnValue = parts.length > 5 ? parts.slice(5).join('\t') : parts.slice(3).join('\t');
        }
      }
    }
    return { root, stats: Object.values(statsMap) };
  };

  const parseFormat0 = (lines) => {
    const root = { id: 'root', name: '{main}', level: 0, children: [], totalTime: 0, totalMem: 0, startTime: 0, startMem: 0, args: [], returnValue: null };
    const statsMap = {};
    let callIdCounter = 1;

    // activeStack: [ { node, indentLength, startTime, startMem } ]
    const activeStack = [{ node: root, indentLength: -1, startTime: 0, startMem: 0 }];
    
    let lastTime = 0;
    let lastMem = 0;

    const popStackUntil = (indentLength, endTime, endMem) => {
      while (activeStack.length > 1 && activeStack[activeStack.length - 1].indentLength >= indentLength) {
        const popped = activeStack.pop();
        const call = popped.node;
        
        // 時間とメモリの計算
        call.totalTime = Math.max(0, endTime - call.startTime);
        call.totalMem = endMem - call.startMem;

        if (!statsMap[call.name]) {
          statsMap[call.name] = { name: call.name, calls: 0, totalTime: 0, totalMem: 0 };
        }
        statsMap[call.name].calls++;
        statsMap[call.name].totalTime += call.totalTime;
        statsMap[call.name].totalMem += call.totalMem;
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || line.startsWith('TRACE START') || line.startsWith('TRACE END')) continue;

      // 時間、メモリ、(階層を示すスペース)、矢印、残りのテキストをキャプチャ
      const match = line.match(/^\s*([0-9.]+)\s+([0-9]+)(\s+)(->|>=>|<-)\s+(.*)$/);
      
      if (match) {
        const time = parseFloat(match[1]);
        const mem = parseInt(match[2], 10);
        const indentLength = match[3].length; // メモリ値と矢印の間のスペース数で階層を判定
        const arrow = match[4];
        const rest = match[5];
        
        lastTime = time;
        lastMem = mem;

        if (arrow === '->') {
          let name = rest;
          let fileName = '';
          let lineNum = '';
          let args = [];

          // ファイル名と行番号の分離
          const fileMatch = rest.match(/^(.*?)\s+([^\s]+):(\d+)$/);
          if (fileMatch) {
            name = fileMatch[1];
            fileName = fileMatch[2];
            lineNum = fileMatch[3];
          }

          // 引数の簡易分離
          const argsMatch = name.match(/^(.*?)\((.*)\)$/);
          if (argsMatch) {
            name = argsMatch[1] + '()'; // 引数を含めない形を関数名とする
            const argsStr = argsMatch[2];
            if (argsStr.trim()) {
              args = [argsStr]; // フォーマット0では単一文字列として扱う
            }
          }

          popStackUntil(indentLength, time, mem);

          const call = {
            id: 'f0_' + (callIdCounter++),
            level: activeStack.length,
            startTime: time,
            startMem: mem,
            name: name,
            fileName: fileName,
            lineNum: lineNum,
            args: args,
            children: [],
            totalTime: 0,
            totalMem: 0,
            returnValue: null
          };

          const parent = activeStack[activeStack.length - 1].node;
          parent.children.push(call);
          activeStack.push({ node: call, indentLength, startTime: time, startMem: mem });

        } else if (arrow === '>=>' || arrow === '<-') {
          const currentTop = activeStack[activeStack.length - 1];
          if (currentTop) {
              currentTop.node.returnValue = rest;
          }
        }
      } else {
        // 矢印がない行 (例: 最後の関数の終了時間とメモリ)
        const endMatch = line.match(/^\s*([0-9.]+)\s+([0-9]+)\s*$/);
        if (endMatch) {
          lastTime = parseFloat(endMatch[1]);
          lastMem = parseInt(endMatch[2], 10);
        }
      }
    }

    popStackUntil(-1, lastTime, lastMem);
    
    root.totalTime = root.children.reduce((sum, child) => sum + child.totalTime, 0);
    root.totalMem = root.children.reduce((sum, child) => sum + child.totalMem, 0);

    return { root, stats: Object.values(statsMap) };
  };

  const parseTrace = (text) => {
    const lines = text.split('\n');
    let format = -1; // -1: unknown, 0: format 0, 1: format 1

    // 先頭数行からフォーマットを自動判定
    for (let i = 0; i < Math.min(50, lines.length); i++) {
      const line = lines[i];
      if (line.match(/^\t?[0-9]+\t[0-9]+\t[01R]\t/)) {
        format = 1;
        break;
      }
      if (line.match(/^\s*[0-9.]+\s+[0-9]+\s+(->|>=>|<-)/)) {
        format = 0;
        break;
      }
    }

    if (format === -1) {
      throw new Error("サポートされていないフォーマットです。'xdebug.trace_format' が 0 または 1 のトレースファイルを選択してください。");
    }

    if (format === 1) {
      return parseFormat1(lines);
    } else {
      return parseFormat0(lines);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setLoading(true);
    setError(null);
    setTraceData(null);
    setSelectedNode(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      // メインスレッドをブロックしないよう少し遅延させる
      setTimeout(() => {
        try {
          const text = event.target.result;
          const parsed = parseTrace(text);
          setTraceData(parsed);
        } catch (err) {
          setError(err.message);
        } finally {
          setLoading(false);
        }
      }, 50);
    };
    reader.onerror = () => {
      setError("ファイルの読み込み中にエラーが発生しました。");
      setLoading(false);
    };
    reader.readAsText(file);
  };

  // ソート処理
  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  const sortedStats = useMemo(() => {
    if (!traceData?.stats) return [];
    let stats = [...traceData.stats];
    
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      stats = stats.filter(s => s.name.toLowerCase().includes(lower));
    }

    stats.sort((a, b) => {
      if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
      if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return stats;
  }, [traceData, sortConfig, searchTerm]);

  // --- UI レンダー部 ---
  return (
    <div className="h-screen w-full flex flex-col bg-slate-50 text-slate-800 font-sans overflow-hidden">
      {/* ヘッダー */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shrink-0 shadow-sm z-10">
        <div className="flex items-center space-x-3">
          <Activity className="text-blue-600" size={24} />
          <h1 className="text-xl font-semibold text-slate-800 tracking-tight">Xdebug Trace Viewer</h1>
        </div>
        <div className="flex items-center space-x-4">
          <label className="flex items-center space-x-2 bg-blue-50 text-blue-700 px-4 py-2 rounded-lg cursor-pointer hover:bg-blue-100 transition-colors shadow-sm border border-blue-200 text-sm font-medium">
            <Upload size={16} />
            <span>ファイルを選択 (.xt)</span>
            <input type="file" className="hidden" accept=".xt,.txt" onChange={handleFileUpload} />
          </label>
        </div>
      </header>

      {/* メインコンテンツ */}
      <div className="flex-1 overflow-hidden relative">
        {loading && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center z-50">
            <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
            <p className="mt-4 text-slate-600 font-medium">トレースファイルを解析中...</p>
            <p className="mt-1 text-slate-400 text-sm">ファイルサイズによっては数秒かかる場合があります</p>
          </div>
        )}

        {error && (
          <div className="h-full flex items-center justify-center p-6">
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-lg text-center shadow-sm">
              <AlertTriangle className="text-red-500 mx-auto mb-4" size={32} />
              <h2 className="text-lg font-semibold text-red-800 mb-2">エラー</h2>
              <p className="text-red-600">{error}</p>
            </div>
          </div>
        )}

        {!traceData && !loading && !error && (
          <div className="h-full flex items-center justify-center bg-slate-50 p-6">
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-12 text-center max-w-xl w-full bg-white shadow-sm">
              <FileCode className="text-slate-300 mx-auto mb-4" size={48} />
              <h2 className="text-xl font-semibold text-slate-700 mb-2">Xdebugトレースファイルを開く</h2>
              <p className="text-slate-500 mb-6">
                右上の「ファイルを選択」から xdebug.trace_format=0 または 1 形式のトレースファイルをアップロードしてください。
              </p>
              <div className="text-xs text-left text-slate-400 bg-slate-50 p-4 rounded-lg border border-slate-100 font-mono">
                php.ini の推奨設定:<br/>
                xdebug.mode=trace<br/>
                xdebug.trace_format=1 (または 0)<br/>
                xdebug.collect_params=4<br/>
                xdebug.collect_return=1
              </div>
            </div>
          </div>
        )}

        {traceData && (
          <div className="flex h-full flex-col">
            {/* タブ & 検索バー */}
            <div className="bg-white border-b border-slate-200 flex items-center px-4 shrink-0">
              <div className="flex space-x-6 h-12">
                <button
                  className={`flex items-center space-x-2 px-2 border-b-2 font-medium transition-colors ${
                    activeTab === 'tree' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                  onClick={() => setActiveTab('tree')}
                >
                  <AlignLeft size={16} />
                  <span>ツリービュー</span>
                </button>
                <button
                  className={`flex items-center space-x-2 px-2 border-b-2 font-medium transition-colors ${
                    activeTab === 'stats' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                  onClick={() => setActiveTab('stats')}
                >
                  <BarChart2 size={16} />
                  <span>統計情報</span>
                </button>
              </div>
              <div className="ml-auto flex items-center relative">
                <Search size={16} className="absolute left-3 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="関数名で検索..." 
                  className="pl-9 pr-4 py-1.5 bg-slate-100 border-transparent focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 rounded-md text-sm transition-all outline-none w-64"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-1 overflow-hidden">
              {/* 左側: ツリーまたは統計 */}
              <div className="flex-1 overflow-hidden bg-white border-r border-slate-200 relative flex flex-col">
                
                {activeTab === 'tree' && (
                  <div 
                    className="flex-1 overflow-auto bg-white flex flex-col"
                    style={{ 
                      '--col-time-width': `${colWidths.time}px`, 
                      '--col-mem-width': `${colWidths.mem}px` 
                    } as React.CSSProperties}
                  >
                    <div className="min-w-max inline-block min-h-full">
                      {/* Header for Tree */}
                      <div className="flex text-xs font-semibold text-slate-500 bg-slate-50 border-b border-slate-200 sticky top-0 z-20 select-none">
                        <div 
                          className="sticky left-0 shrink-0 flex items-center justify-end pr-3 py-2 border-r border-slate-200 bg-slate-50 hover:bg-slate-100 z-[30]" 
                          style={{ width: 'var(--col-time-width)' }}
                        >
                          <span>実行時間</span>
                          <div 
                            className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-blue-400 -mr-[1px] z-40 transition-colors" 
                            onMouseDown={handleResize('time')} 
                            title="ドラッグで幅を調整"
                          />
                        </div>
                        <div 
                          className="sticky shrink-0 flex items-center justify-end pr-3 py-2 border-r border-slate-200 bg-slate-50 hover:bg-slate-100 z-[30]" 
                          style={{ width: 'var(--col-mem-width)', left: 'var(--col-time-width)' }}
                        >
                          <span>メモリ増減</span>
                          <div 
                            className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-blue-400 -mr-[1px] z-40 transition-colors" 
                            onMouseDown={handleResize('mem')} 
                            title="ドラッグで幅を調整"
                          />
                        </div>
                        <div className="flex-1 flex items-center py-2 px-4">
                          <span>関数呼び出し</span>
                        </div>
                      </div>
                      
                      {/* Tree Content */}
                      <div className="pb-4">
                        <TreeNode 
                          node={traceData.root} 
                          onSelect={setSelectedNode} 
                          selectedId={selectedNode?.id}
                          searchTerm={searchTerm} 
                          parentTotalTime={traceData.root.totalTime}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'stats' && (
                  <div className="flex-1 overflow-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead className="bg-slate-50 text-slate-500 sticky top-0 border-b border-slate-200 z-10 shadow-sm">
                        <tr>
                          <th className="px-6 py-3 cursor-pointer hover:bg-slate-100 font-medium" onClick={() => handleSort('name')}>
                            関数名 {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-6 py-3 cursor-pointer hover:bg-slate-100 text-right font-medium" onClick={() => handleSort('calls')}>
                            呼び出し回数 {sortConfig.key === 'calls' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-6 py-3 cursor-pointer hover:bg-slate-100 text-right font-medium" onClick={() => handleSort('totalTime')}>
                            合計時間 {sortConfig.key === 'totalTime' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-6 py-3 cursor-pointer hover:bg-slate-100 text-right font-medium" onClick={() => handleSort('totalMem')}>
                            合計メモリ {sortConfig.key === 'totalMem' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {sortedStats.map((stat, idx) => (
                          <tr key={idx} className="hover:bg-slate-50 transition-colors">
                            <td className="px-6 py-2 truncate max-w-md text-slate-800" title={stat.name}>{stat.name}</td>
                            <td className="px-6 py-2 text-right text-slate-600">{stat.calls.toLocaleString()}</td>
                            <td className="px-6 py-2 text-right text-slate-600">{formatTime(stat.totalTime)}</td>
                            <td className="px-6 py-2 text-right text-slate-600">{formatBytes(stat.totalMem)}</td>
                          </tr>
                        ))}
                        {sortedStats.length === 0 && (
                          <tr>
                            <td colSpan={4} className="text-center py-8 text-slate-400 font-sans">
                              データが見つかりません。
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 右側: 詳細パネル */}
              {activeTab === 'tree' && (
                <div className="w-1/3 min-w-[320px] max-w-lg bg-slate-50 overflow-y-auto flex flex-col shadow-inner border-l border-slate-200">
                  <div className="p-4 border-b border-slate-200 bg-white sticky top-0 z-10 flex items-center space-x-2">
                    <Info size={18} className="text-blue-500" />
                    <h3 className="font-semibold text-slate-800">関数詳細</h3>
                  </div>
                  
                  {selectedNode ? (() => {
                    // セルフ時間・セルフメモリの計算
                    const childrenTotalTime = (selectedNode.children || []).reduce((acc, c) => acc + (c.totalTime || 0), 0);
                    const childrenTotalMem = (selectedNode.children || []).reduce((acc, c) => acc + (c.totalMem || 0), 0);
                    const selfTime = Math.max(0, selectedNode.totalTime - childrenTotalTime);
                    const selfMem = selectedNode.totalMem - childrenTotalMem;

                    return (
                      <div className="p-5 space-y-6">
                        {/* 概要 */}
                        <div>
                          <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">Function</div>
                          <div className="font-mono text-sm bg-white p-3 rounded border border-slate-200 break-all text-slate-800 shadow-sm">
                            {selectedNode.name || '{unknown}'}
                          </div>
                        </div>

                        {/* パフォーマンス情報 */}
                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-white p-3 rounded border border-slate-200 shadow-sm">
                            <div className="flex items-center space-x-1.5 text-slate-500 mb-2">
                              <Clock size={14} />
                              <span className="text-xs font-semibold uppercase tracking-wider">実行時間</span>
                            </div>
                            <div className="space-y-1 text-sm font-mono text-slate-700">
                              <div className="flex justify-between">
                                <span>合計:</span>
                                <strong>{formatTime(selectedNode.totalTime)}</strong>
                              </div>
                              <div className="flex justify-between text-slate-500">
                                <span>セルフ:</span>
                                <span>{formatTime(selfTime)}</span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="bg-white p-3 rounded border border-slate-200 shadow-sm">
                            <div className="flex items-center space-x-1.5 text-slate-500 mb-2">
                              <Database size={14} />
                              <span className="text-xs font-semibold uppercase tracking-wider">メモリ</span>
                            </div>
                            <div className="space-y-1 text-sm font-mono text-slate-700">
                              <div className="flex justify-between">
                                <span>合計増減:</span>
                                <strong>{formatBytes(selectedNode.totalMem)}</strong>
                              </div>
                              <div className="flex justify-between text-slate-500">
                                <span>セルフ:</span>
                                <span>{formatBytes(selfMem)}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* ソース位置 */}
                        {(selectedNode.fileName || selectedNode.lineNum) && (
                          <div>
                            <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">Source Location</div>
                            <div className="font-mono text-xs bg-slate-800 text-slate-300 p-3 rounded shadow-inner break-all">
                              {selectedNode.fileName || 'unknown file'} : <span className="text-yellow-400">{selectedNode.lineNum || '?'}</span>
                            </div>
                          </div>
                        )}

                        {/* 引数 */}
                        <div>
                          <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">Arguments ({selectedNode.args?.length || 0})</div>
                          <div className="bg-white border border-slate-200 rounded shadow-sm overflow-hidden font-mono text-xs divide-y divide-slate-100">
                            {selectedNode.args && selectedNode.args.length > 0 ? (
                              selectedNode.args.map((arg, idx) => (
                                <div key={idx} className="p-2 flex">
                                  <span className="text-slate-400 w-6 shrink-0">{idx}:</span>
                                  <span className="text-slate-800 break-all whitespace-pre-wrap">{arg.replace(/\\n/g, '\n')}</span>
                                </div>
                              ))
                            ) : (
                              <div className="p-3 text-slate-400 italic">引数はありません</div>
                            )}
                          </div>
                        </div>

                        {/* 戻り値 */}
                        <div>
                          <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">Return Value</div>
                          <div className="bg-white border border-slate-200 rounded shadow-sm p-3 font-mono text-xs break-all whitespace-pre-wrap text-slate-800 min-h-[60px]">
                            {selectedNode.returnValue !== null && selectedNode.returnValue !== '' 
                              ? selectedNode.returnValue.replace(/\\n/g, '\n') 
                              : <span className="text-slate-400 italic">戻り値データなし (または void)</span>}
                          </div>
                        </div>

                      </div>
                    );
                  })() : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center space-y-3">
                      <FileCode size={32} className="opacity-50" />
                      <p>左側のツリーから関数をクリックして詳細を表示します。</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
