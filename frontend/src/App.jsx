import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { X, Database, Info, Filter, Zap, ChevronRight, Activity, Terminal, Sun, Moon, AlertTriangle } from 'lucide-react';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';

// --- Configuration Couleurs Dynamiques ---
const getColors = (theme) => ({
  bg: theme === 'dark' ? '#000000' : '#ffffff',
  titanium: theme === 'dark' ? '#222222' : '#e0e0e0',
  steel: theme === 'dark' ? '#444444' : '#cccccc',
  nodeBase: theme === 'dark' ? '#666666' : '#999999',
  signalOrange: '#ff5c00',
  cyberBlue: '#00d1ff',
  text: theme === 'dark' ? '#ffffff' : '#000000',
  textDim: theme === 'dark' ? '#888888' : '#666666',
  panelBg: theme === 'dark' ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.85)',
  panelBorder: theme === 'dark' ? '#222' : '#ddd',
  gridColor: theme === 'dark' ? '#222222' : '#dddddd',
  gridSub: theme === 'dark' ? '#111111' : '#f0f0f0'
});

// --- Rendu des Nœuds Hexagonaux (Hard Tech) ---
const createHexNode = (node, maxDegree, colors) => {
  const degree = node.degree || 0;
  const size = 3 + Math.log(degree + 1) * 2;
  const height = 2 + Math.log(degree + 1);
  
  const group = new THREE.Group();

  const geometry = new THREE.CylinderGeometry(size, size, height, 6);
  const material = new THREE.MeshStandardMaterial({
    color: node.isFiltered ? colors.cyberBlue : colors.nodeBase,
    metalness: 0.8,
    roughness: 0.2,
    emissive: node.isActive ? colors.signalOrange : (node.isFiltered ? colors.cyberBlue : '#000000'),
    emissiveIntensity: node.isFiltered ? 0.8 : (node.isActive ? 0.5 : 0.1),
    transparent: true,
    opacity: 1.0
  });
  
  const hex = new THREE.Mesh(geometry, material);
  hex.rotation.x = Math.PI / 2;
  group.add(hex);

  const edges = new THREE.EdgesGeometry(geometry);
  const lineMaterial = new THREE.LineBasicMaterial({ 
    color: node.isActive ? colors.signalOrange : (node.isFiltered ? colors.cyberBlue : (colors.bg === '#000000' ? '#999999' : '#444444')),
    transparent: true,
    opacity: 1.0
  });
  const line = new THREE.LineSegments(edges, lineMaterial);
  line.rotation.x = Math.PI / 2;
  group.add(line);

  if (node.isActive || node.isFiltered) {
    const glowGeo = new THREE.SphereGeometry(size * 0.25, 16, 16);
    const glowMat = new THREE.MeshBasicMaterial({ 
      color: node.isActive ? colors.signalOrange : colors.cyberBlue 
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    group.add(glow);
  }

  return group;
};

const App = () => {
  const [theme, setTheme] = useState('dark');
  const colors = useMemo(() => getColors(theme), [theme]);
  
  const [rawGraphData, setRawGraphData] = useState({ nodes: [], links: [] });
  const [activeFilters, setActiveFilters] = useState(new Set());
  const [availableCategories, setAvailableCategories] = useState([]);
  
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const graphRef = useRef();

  // Chargement des données
  useEffect(() => {
    const apiUrl = import.meta.env.DEV ? 'http://localhost:3001/api/graph' : '/api/graph';
    
    fetch(apiUrl)
      .then(res => res.json())
      .then(data => {
        const degrees = {};
        data.nodes.forEach(n => degrees[n.id] = 0);
        data.links.forEach(l => {
          if (degrees[l.source] !== undefined) degrees[l.source]++;
          if (degrees[l.target] !== undefined) degrees[l.target]++;
        });

        const enrichedNodes = data.nodes.map(n => ({
          ...n,
          degree: degrees[n.id] || 0
        }));

        setRawGraphData({ nodes: enrichedNodes, links: data.links });
        const categories = [...new Set(enrichedNodes.map(n => n.group))].sort();
        setAvailableCategories(categories);
        setActiveFilters(new Set()); // On démarre SANS filtre actif
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  // Mise à jour de la grille et du background
  useEffect(() => {
    if (graphRef.current) {
      const scene = graphRef.current.scene();
      
      // Nettoyage des anciennes grilles
      scene.children.forEach(child => {
        if (child instanceof THREE.GridHelper) scene.remove(child);
      });

      const grid = new THREE.GridHelper(1000, 50, colors.gridColor, colors.gridSub);
      grid.position.y = -100;
      scene.add(grid);
    }
  }, [loading, colors]);

  useEffect(() => {
    document.body.style.backgroundColor = colors.bg;
  }, [colors]);

  // On ne filtre plus physiquement les tableaux pour garder la physique stable
  const graphData = useMemo(() => {
    return { nodes: rawGraphData.nodes, links: rawGraphData.links };
  }, [rawGraphData]);

  const hasActiveFilters = activeFilters.size > 0;

  // Fonction pour vérifier si un nœud ou lien est "activé par le scan"
  const isHighlighted = useCallback((item) => {
    if (!hasActiveFilters) return false;
    const group = item.group || (item.source ? (typeof item.source === 'object' ? item.source.group : rawGraphData.nodes.find(n => n.id === item.source)?.group) : null);
    return activeFilters.has(group);
  }, [activeFilters, rawGraphData, hasActiveFilters]);

  const maxDegree = useMemo(() => {
    if (!rawGraphData.nodes.length) return 0;
    return Math.max(...rawGraphData.nodes.map(n => n.degree));
  }, [rawGraphData]);

  const toggleFilter = (cat) => {
    const next = new Set(activeFilters);
    if (next.has(cat)) next.delete(cat); else next.add(cat);
    setActiveFilters(next);
  };

  const handleNodeClick = useCallback(node => {
    setSelectedNode(node);
    if (graphRef.current) {
      const distance = 100;
      const distRatio = 1 + distance/Math.hypot(node.x, node.y, node.z);
      graphRef.current.cameraPosition(
        { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
        node,
        1000
      );
    }
  }, []);

  if (error) return (
    <div style={{...styles.loadingContainer, backgroundColor: colors.bg}}>
      <AlertTriangle color="#ff0000" size={48} />
      <p style={{...styles.monoFont, color: '#ff0000'}}>SYSTEM FAILURE: {error}</p>
      <button onClick={() => window.location.reload()} style={styles.filterBtn}>RETRY INITIALIZATION</button>
    </div>
  );

  if (loading) return (
    <div style={{...styles.loadingContainer, backgroundColor: colors.bg}}>
      <Activity className="lucide-spin" color={colors.signalOrange} />
      <p style={{...styles.monoFont, color: colors.signalOrange}}>SYSTEM INITIALIZATION...</p>
    </div>
  );

  return (
    <div style={{...styles.container, backgroundColor: colors.bg, color: colors.text}}>
      {/* HUD HEADER */}
      <motion.div 
        initial={{ y: -100 }} animate={{ y: 0 }}
        style={styles.header}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Zap size={24} color={colors.signalOrange} />
          <h1 style={{...styles.title, color: colors.text}}>MCP CONTROL STATION <span style={{ color: colors.signalOrange }}>v2.0</span></h1>
        </div>
        <div style={styles.hudStats}>
          <button 
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            style={{...styles.themeBtn, backgroundColor: colors.titanium, color: colors.text, borderColor: colors.panelBorder}}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <div style={styles.statBox}>
            <span style={styles.statLabel}>ENTITIES</span>
            <span style={{...styles.statValue, color: colors.text}}>{graphData.nodes.length}</span>
          </div>
          <div style={styles.statBox}>
            <span style={styles.statLabel}>FLUX</span>
            <span style={{...styles.statValue, color: colors.text}}>{graphData.links.length}</span>
          </div>
        </div>
      </motion.div>

      {/* FILTER HUD */}
      <motion.div 
        initial={{ y: 100 }} animate={{ y: 0 }}
        style={{...styles.filterHud, backgroundColor: colors.panelBg, borderColor: colors.panelBorder}}
      >
        <div style={styles.filterTitle}>MISSION FILTERS</div>
        <div style={styles.filterGrid}>
          {availableCategories.map(cat => (
            <button 
              key={cat} 
              onClick={() => toggleFilter(cat)}
              style={{
                ...styles.filterBtn,
                borderColor: activeFilters.has(cat) ? colors.signalOrange : colors.titanium,
                color: activeFilters.has(cat) ? colors.signalOrange : colors.textDim
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </motion.div>

      {/* GRAPH 3D - HARD TECH */}
      <ForceGraph3D
        ref={graphRef}
        graphData={graphData}
        backgroundColor={colors.bg}
        showNavInfo={false}
        
        // Physique ultra-réactive
        d3VelocityDecay={0.4}
        
        // Liens Balistiques
        linkCurvature={0.2}
        linkColor={link => {
          const s = typeof link.source === 'object' ? link.source : rawGraphData.nodes.find(n => n.id === link.source);
          const t = typeof link.target === 'object' ? link.target : rawGraphData.nodes.find(n => n.id === link.target);
          const sHighlighted = activeFilters.has(s?.group);
          const tHighlighted = activeFilters.has(t?.group);
          
          return (sHighlighted || tHighlighted) ? 'rgba(0, 209, 255, 0.4)' : (theme === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)');
        }}
        linkWidth={link => {
          const s = typeof link.source === 'object' ? link.source : rawGraphData.nodes.find(n => n.id === link.source);
          const t = typeof link.target === 'object' ? link.target : rawGraphData.nodes.find(n => n.id === link.target);
          return (activeFilters.has(s?.group) || activeFilters.has(t?.group)) ? 1.5 : 0.5;
        }}
        
        // Flux de données Orange / Blue
        linkDirectionalParticles={link => {
          const s = typeof link.source === 'object' ? link.source : rawGraphData.nodes.find(n => n.id === link.source);
          const t = typeof link.target === 'object' ? link.target : rawGraphData.nodes.find(n => n.id === link.target);
          return (activeFilters.has(s?.group) || activeFilters.has(t?.group)) ? 4 : 2;
        }}
        linkDirectionalParticleWidth={link => {
          const s = typeof link.source === 'object' ? link.source : rawGraphData.nodes.find(n => n.id === link.source);
          const t = typeof link.target === 'object' ? link.target : rawGraphData.nodes.find(n => n.id === link.target);
          return (activeFilters.has(s?.group) || activeFilters.has(t?.group)) ? 3 : 2;
        }}
        linkDirectionalParticleColor={link => {
          const s = typeof link.source === 'object' ? link.source : rawGraphData.nodes.find(n => n.id === link.source);
          const t = typeof link.target === 'object' ? link.target : rawGraphData.nodes.find(n => n.id === link.target);
          return (activeFilters.has(s?.group) || activeFilters.has(t?.group)) ? colors.cyberBlue : colors.signalOrange;
        }}
        linkDirectionalParticleSpeed={0.02}
        
        onNodeClick={handleNodeClick}
        
        // Nœuds Hexagonaux
        nodeThreeObject={node => {
          const highlighted = activeFilters.has(node.group);
          return createHexNode({ 
            ...node, 
            isActive: selectedNode?.id === node.id,
            isFiltered: highlighted
          }, maxDegree, colors);
        }}
      />

      {/* SPACE X SIDEBAR */}
      <AnimatePresence>
        {selectedNode && (
          <motion.div 
            initial={{ x: 500 }} animate={{ x: 0 }} exit={{ x: 500 }}
            transition={{ type: 'spring', damping: 20, stiffness: 100 }}
            style={{...styles.sidebar, backgroundColor: colors.panelBg, borderColor: colors.panelBorder}}
          >
            <div style={{...styles.sidebarHeader, borderBottomColor: colors.panelBorder}}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Terminal size={18} color={colors.signalOrange} />
                <h2 style={{...styles.sidebarTitle, color: colors.text}}>TELEMETRY: {selectedNode.name}</h2>
              </div>
              <button onClick={() => setSelectedNode(null)} style={{...styles.closeBtn, color: colors.textDim}}><X size={18} /></button>
            </div>

            <div style={styles.sidebarContent}>
              <div style={styles.metaInfo}>
                <div>
                  <div style={styles.statLabel}>CLASS</div>
                  <div style={{...styles.statValue, color: colors.text}}>{selectedNode.group}</div>
                </div>
                <div>
                  <div style={styles.statLabel}>CONNECTIVITY</div>
                  <div style={{...styles.statValue, color: colors.signalOrange}}>{selectedNode.degree} GX</div>
                </div>
              </div>

              <div style={{...styles.sectionTitle, borderBottomColor: colors.panelBorder}}>OBSERVATION LOGS</div>
              <div style={styles.logContainer}>
                {selectedNode.observations?.map((obs, i) => (
                  <div key={i} style={{...styles.logEntry, color: colors.textDim}}>
                    <ChevronRight size={12} color={colors.signalOrange} />
                    <span>{obs}</span>
                  </div>
                ))}
              </div>

              <div style={{...styles.sectionTitle, borderBottomColor: colors.panelBorder}}>SYNAPTIC ROUTING</div>
              <div style={styles.relContainer}>
                {rawGraphData.links.filter(l => (l.source.id || l.source) === selectedNode.id || (l.target.id || l.target) === selectedNode.id).map((rel, i) => {
                  const sId = rel.source.id || rel.source;
                  const isSource = sId === selectedNode.id;
                  const target = isSource ? (rel.target.id || rel.target) : sId;
                  return (
                    <div key={i} style={{...styles.relEntry, backgroundColor: colors.bg, borderColor: colors.panelBorder}}>
                      <span style={{ color: isSource ? colors.signalOrange : colors.cyberBlue }}>{isSource ? 'OUT' : 'IN'}</span>
                      <span style={{...styles.relName, color: colors.text}}>{rel.name}</span>
                      <span style={{ color: colors.textDim }}>{target}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const styles = {
  container: { position: 'relative', width: '100vw', height: '100vh', backgroundColor: '#000', overflow: 'hidden' },
  header: {
    position: 'absolute', top: 0, left: 0, right: 0, padding: '30px 40px',
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10,
    background: 'linear-gradient(180deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 100%)',
    pointerEvents: 'none'
  },
  title: { margin: 0, fontSize: '18px', fontWeight: '900', letterSpacing: '2px', color: '#fff' },
  hudStats: { display: 'flex', gap: '20px', alignItems: 'center', pointerEvents: 'auto' },
  themeBtn: {
    background: 'none', border: '1px solid', padding: '8px', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center'
  },
  statBox: { textAlign: 'right' },
  statLabel: { display: 'block', fontSize: '9px', color: '#555', fontWeight: '700', letterSpacing: '1px', marginBottom: '2px' },
  statValue: { fontSize: '16px', fontWeight: '700', color: '#fff', fontFamily: "'JetBrains Mono', monospace" },
  filterHud: {
    position: 'absolute', bottom: '40px', left: '40px', padding: '20px',
    backgroundColor: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(20px)', border: '1px solid #222',
    zIndex: 10, width: '300px'
  },
  filterTitle: { fontSize: '10px', fontWeight: '800', color: '#555', letterSpacing: '1.5px', marginBottom: '15px' },
  filterGrid: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
  filterBtn: {
    background: 'none', border: '1px solid', padding: '5px 10px', fontSize: '10px',
    fontWeight: '700', textTransform: 'uppercase', cursor: 'pointer', transition: 'all 0.2s'
  },
  sidebar: {
    position: 'absolute', top: 0, right: 0, bottom: 0, width: '450px',
    backgroundColor: 'rgba(0,0,0,0.95)', borderLeft: '1px solid #222', zIndex: 20,
    display: 'flex', flexDirection: 'column'
  },
  sidebarHeader: {
    padding: '30px', borderBottom: '1px solid #111', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
  },
  sidebarTitle: { margin: 0, fontSize: '14px', fontWeight: '900', letterSpacing: '1px' },
  closeBtn: { background: 'none', border: 'none', color: '#555', cursor: 'pointer' },
  sidebarContent: { padding: '30px', overflowY: 'auto', flex: 1 },
  metaInfo: { display: 'flex', gap: '40px', marginBottom: '40px' },
  sectionTitle: { fontSize: '10px', fontWeight: '800', color: '#444', letterSpacing: '1px', marginBottom: '20px', borderBottom: '1px solid #111', paddingBottom: '10px' },
  logContainer: { display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '40px' },
  logEntry: { display: 'flex', gap: '10px', fontSize: '13px', color: '#bbb', lineHeight: '1.5' },
  relContainer: { display: 'flex', flexDirection: 'column', gap: '10px' },
  relEntry: {
    display: 'flex', gap: '15px', fontSize: '11px', fontWeight: '700', fontFamily: "'JetBrains Mono', monospace",
    backgroundColor: '#050505', padding: '12px', border: '1px solid #111'
  },
  relName: { color: '#fff', minWidth: '100px' },
  loadingContainer: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: '#000' },
  monoFont: { fontSize: '11px', color: '#ff5c00', marginTop: '20px', letterSpacing: '2px' }
};

export default App;
