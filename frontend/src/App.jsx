import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { X, Database, Info, Filter, Zap } from 'lucide-react';
import * as THREE from 'three';

// --- Utilitaires de couleur thermique ---
const getThermalColor = (degree, maxDegree) => {
  if (maxDegree === 0) return '#00f3ff'; // Cyan fluo de base
  
  const ratio = Math.min(1, Math.log(degree + 1) / Math.log(maxDegree + 1));
  
  // Couleurs organiques : Bleu Froid -> Rose/Violet -> Jaune/Orange -> Rouge Intense
  const c1 = new THREE.Color('#00f3ff'); // Synapse isolée (Bleu)
  const c2 = new THREE.Color('#bc13fe'); // Activité moyenne (Violet/Rose)
  const c3 = new THREE.Color('#ff003c'); // Activité forte (Rouge néon)
  const c4 = new THREE.Color('#ffea00'); // Hub hyperactif (Jaune soleil)

  const finalColor = new THREE.Color();
  if (ratio < 0.33) {
    finalColor.lerpColors(c1, c2, ratio * 3);
  } else if (ratio < 0.66) {
    finalColor.lerpColors(c2, c3, (ratio - 0.33) * 3);
  } else {
    finalColor.lerpColors(c3, c4, (ratio - 0.66) * 3);
  }
  
  return '#' + finalColor.getHexString();
};

// --- Générateur de Halo Lumineux (Sprite) Ultra-Performant ---
const glowTextureCache = {};
const getGlowTexture = (colorHex) => {
  if (glowTextureCache[colorHex]) return glowTextureCache[colorHex];
  
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  // On utilise RGBA pour le dégradé
  const r = parseInt(colorHex.slice(1, 3), 16);
  const g = parseInt(colorHex.slice(3, 5), 16);
  const b = parseInt(colorHex.slice(5, 7), 16);
  
  gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
  gradient.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, 0.8)`);
  gradient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.2)`);
  gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  
  const texture = new THREE.CanvasTexture(canvas);
  glowTextureCache[colorHex] = texture;
  return texture;
};

// Geométrie de base pour les noyaux (très peu de polygones, on compte sur le halo)
const coreGeometry = new THREE.SphereGeometry(1, 12, 12);

const App = () => {
  const [rawGraphData, setRawGraphData] = useState({ nodes: [], links: [] });
  const [activeFilters, setActiveFilters] = useState(new Set());
  const [availableCategories, setAvailableCategories] = useState([]);
  
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const graphRef = useRef();

  useEffect(() => {
    const apiUrl = import.meta.env.DEV ? 'http://localhost:3001/api/graph' : '/api/graph';
    
    fetch(apiUrl)
      .then(res => {
        if (!res.ok) throw new Error('Erreur lors de la récupération des données');
        return res.json();
      })
      .then(data => {
        if (!data.nodes || !data.links) {
          throw new Error('Format de données invalide retourné par le serveur');
        }

        const degrees = {};
        data.nodes.forEach(n => degrees[n.id] = 0);
        data.links.forEach(l => {
          if (degrees[l.source] !== undefined) degrees[l.source]++;
          if (degrees[l.target] !== undefined) degrees[l.target]++;
        });

        const enrichedNodes = data.nodes.map(n => ({
          ...n,
          val: Math.max(1, (degrees[n.id] || 0)), 
          degree: degrees[n.id] || 0
        }));

        setRawGraphData({ nodes: enrichedNodes, links: data.links });
        
        const categories = [...new Set(enrichedNodes.map(n => n.group))].sort();
        setAvailableCategories(categories);
        setActiveFilters(new Set(categories));
        
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setError(err.message);
        setLoading(false);
      });
  }, []);

  const graphData = useMemo(() => {
    const filteredNodes = rawGraphData.nodes.filter(n => activeFilters.has(n.group));
    const filteredNodeIds = new Set(filteredNodes.map(n => n.id));
    
    const filteredLinks = rawGraphData.links.filter(l => {
      const sourceId = typeof l.source === 'object' ? l.source.id : l.source;
      const targetId = typeof l.target === 'object' ? l.target.id : l.target;
      return filteredNodeIds.has(sourceId) && filteredNodeIds.has(targetId);
    });

    return { nodes: filteredNodes, links: filteredLinks };
  }, [rawGraphData, activeFilters]);

  const maxDegree = useMemo(() => {
    if (!rawGraphData.nodes.length) return 0;
    return Math.max(...rawGraphData.nodes.map(n => n.degree));
  }, [rawGraphData]);

  const toggleFilter = (category) => {
    setActiveFilters(prev => {
      const newFilters = new Set(prev);
      if (newFilters.has(category)) {
        newFilters.delete(category);
      } else {
        newFilters.add(category);
      }
      return newFilters;
    });
  };

  const handleNodeClick = useCallback(node => {
    setSelectedNode(node);
    if (graphRef.current) {
      // Zoomer sur le neurone
      const distance = 60 + node.val * 3;
      const distRatio = 1 + distance/Math.hypot(node.x, node.y, node.z);
      graphRef.current.cameraPosition(
        { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
        node,
        1500
      );
    }
  }, [graphRef]);

  if (loading) return <div style={styles.loadingContainer}><Database className="lucide-spin" size={48} color="#00f3ff" /><p style={styles.loadingText}>Connexion au Réseau Neuronal...</p></div>;
  if (error) return <div style={styles.errorContainer}><h2>Erreur de Synapse</h2><p>{error}</p></div>;

  return (
    <div style={styles.container}>
      {/* HEADER HUD */}
      <div style={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <Zap size={32} color="#00f3ff" />
          <h1 style={styles.title}>NEURAL NETWORK</h1>
        </div>
        <div style={styles.stats}>
          <span style={styles.statBadge}>{graphData.nodes.length} Synapses</span>
          <span style={styles.statBadge}>{graphData.links.length} Influx</span>
        </div>
      </div>

      {/* FILTER BAR */}
      <div style={styles.filterBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', color: '#fff', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', fontSize: '12px' }}>
          <Filter size={14} /> Filtres Catégoriels
        </div>
        <div style={styles.filterTags}>
          {availableCategories.map(cat => {
            const isActive = activeFilters.has(cat);
            return (
              <button 
                key={cat} 
                onClick={() => toggleFilter(cat)}
                style={{
                  ...styles.filterTag,
                  backgroundColor: isActive ? 'rgba(0, 243, 255, 0.15)' : 'rgba(255, 255, 255, 0.05)',
                  color: isActive ? '#00f3ff' : '#888',
                  borderColor: isActive ? 'rgba(0, 243, 255, 0.5)' : 'rgba(255, 255, 255, 0.1)',
                  boxShadow: isActive ? '0 0 10px rgba(0, 243, 255, 0.2)' : 'none'
                }}
              >
                {cat}
              </button>
            )
          })}
        </div>
      </div>

      {/* GRAPH 3D - ULTRA OPTIMISÉ */}
      <ForceGraph3D
        ref={graphRef}
        graphData={graphData}
        nodeLabel="name"
        backgroundColor="#030305" // Fond biomédical très sombre
        showNavInfo={false}
        
        // Physique très fluide (répulsion douce)
        d3VelocityDecay={0.2} 
        
        // Les liens ressemblent à des filaments nerveux organiques
        linkColor={() => 'rgba(0, 243, 255, 0.1)'}
        linkWidth={0.5}
        
        // Influx Nerveux Électriques
        linkDirectionalParticles={d => Math.min(4, Math.max(1, Math.floor(d.source.degree / 3)))}
        linkDirectionalParticleWidth={1.5}
        linkDirectionalParticleColor={d => getThermalColor(Math.max(d.source.degree, d.target.degree), maxDegree)} // Les particules prennent la couleur du nœud le plus chaud
        linkDirectionalParticleSpeed={d => 0.01 + Math.random() * 0.015} // Vitesse rapide et aléatoire
        linkDirectionalParticleResolution={8} // Faible polygone pour les particules
        
        onNodeClick={handleNodeClick}
        
        // Rendu des Nœuds avec Groupe (Noyau + Halo Sprite)
        nodeThreeObject={node => {
          const colorHex = getThermalColor(node.degree, maxDegree);
          const color = new THREE.Color(colorHex);
          
          const group = new THREE.Group();

          // 1. Le Noyau (Core) - Petit et très optimisé
          // Taille de base + bonus logarithmique selon le degré
          const coreSize = 2 + Math.log(node.val + 1) * 1.5; 
          const coreMaterial = new THREE.MeshBasicMaterial({ color: color });
          const core = new THREE.Mesh(coreGeometry, coreMaterial);
          core.scale.set(coreSize, coreSize, coreSize);
          group.add(core);

          // 2. Le Halo (Glow Sprite) - L'effet bluffant à 0 coût performance
          const spriteMaterial = new THREE.SpriteMaterial({ 
            map: getGlowTexture(colorHex), 
            color: colorHex,
            transparent: true,
            blending: THREE.AdditiveBlending, // Effet lumière pure
            depthWrite: false // Évite les bugs de superposition de transparence
          });
          const sprite = new THREE.Sprite(spriteMaterial);
          // Le halo est 3 fois plus grand que le noyau
          const haloSize = coreSize * 3.5;
          sprite.scale.set(haloSize, haloSize, haloSize);
          group.add(sprite);
          
          return group;
        }}
      />

      {/* LÉGENDE THERMIQUE */}
      <div style={styles.legendPanel}>
        <div style={styles.legendTitle}>Activité Synaptique</div>
        <div style={styles.legendBar}></div>
        <div style={styles.legendLabels}>
          <span>Isolé (1)</span>
          <span>Hub ({maxDegree})</span>
        </div>
      </div>

      {/* SIDE PANEL */}
      {selectedNode && (
        <div style={styles.sidePanel}>
          <div style={styles.panelHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: getThermalColor(selectedNode.degree, maxDegree), boxShadow: `0 0 10px ${getThermalColor(selectedNode.degree, maxDegree)}` }}></div>
              <h2 style={styles.panelTitle}>
                {selectedNode.name}
              </h2>
            </div>
            <button style={styles.closeBtn} onClick={() => setSelectedNode(null)}>
              <X size={20} color="#fff" />
            </button>
          </div>
          <div style={styles.panelContent}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '25px' }}>
              <p style={styles.entityType}>TYPE: {selectedNode.group}</p>
              <span style={styles.degreeBadge}>
                {selectedNode.degree} Synapse{selectedNode.degree > 1 ? 's' : ''}
              </span>
            </div>
            
            <h3 style={styles.obsTitle}>Rapports d'Observation</h3>
            {selectedNode.observations && selectedNode.observations.length > 0 ? (
              <ul style={styles.obsList}>
                {selectedNode.observations.map((obs, idx) => (
                  <li key={idx} style={styles.obsItem}>
                    <div style={styles.obsBullet}></div>
                    <span>{obs}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p style={styles.noObs}>Aucune trace mnésique détectée.</p>
            )}

            <h3 style={{...styles.obsTitle, marginTop: '30px'}}>Connexions Synaptiques</h3>
            {(() => {
              const rels = rawGraphData.links.filter(l => {
                const sId = typeof l.source === 'object' ? l.source.id : l.source;
                const tId = typeof l.target === 'object' ? l.target.id : l.target;
                return sId === selectedNode.id || tId === selectedNode.id;
              });
              
              if (rels.length === 0) return <p style={styles.noObs}>Aucune connexion.</p>;
              
              return (
                <ul style={styles.obsList}>
                  {rels.map((rel, idx) => {
                    const sId = typeof rel.source === 'object' ? rel.source.id : rel.source;
                    const tId = typeof rel.target === 'object' ? rel.target.id : rel.target;
                    const isSource = sId === selectedNode.id;
                    const otherNodeName = isSource ? tId : sId;
                    
                    return (
                      <li key={idx} style={styles.obsItem}>
                        <div style={{
                          ...styles.obsBullet, 
                          backgroundColor: isSource ? '#bc13fe' : '#00f3ff',
                          boxShadow: `0 0 8px ${isSource ? '#bc13fe' : '#00f3ff'}`
                        }}></div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '1px' }}>
                            {isSource ? 'Pointe vers' : 'Reçoit de'}
                          </span>
                          <span>
                            <strong style={{color: '#fff'}}>{rel.name}</strong> 
                            <span style={{color: 'rgba(255,255,255,0.3)', margin: '0 6px'}}>—</span>
                            <span style={{color: isSource ? '#bc13fe' : '#00f3ff'}}>{otherNodeName}</span>
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

// Styles Sombres Organiques
const styles = {
  container: {
    position: 'relative',
    width: '100vw',
    height: '100vh',
    backgroundColor: '#030305',
    color: '#fff',
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: '24px 40px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
    pointerEvents: 'none',
    background: 'linear-gradient(180deg, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0) 100%)',
  },
  title: {
    margin: 0,
    fontSize: '24px',
    fontWeight: '900',
    letterSpacing: '3px',
    color: '#fff',
    textShadow: '0 0 15px rgba(0, 243, 255, 0.5)',
  },
  stats: {
    display: 'flex',
    gap: '15px',
    pointerEvents: 'auto',
  },
  statBadge: {
    backgroundColor: 'rgba(0, 243, 255, 0.05)',
    border: '1px solid rgba(0, 243, 255, 0.2)',
    color: '#00f3ff',
    padding: '8px 16px',
    borderRadius: '4px',
    fontSize: '14px',
    fontWeight: '600',
    letterSpacing: '1px',
    boxShadow: '0 0 10px rgba(0, 243, 255, 0.1) inset',
  },
  filterBar: {
    position: 'absolute',
    bottom: '40px',
    left: '50%',
    transform: 'translateX(-50%)',
    backgroundColor: 'rgba(10, 15, 25, 0.85)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(0, 243, 255, 0.15)',
    borderTop: '2px solid rgba(0, 243, 255, 0.5)',
    padding: '16px 24px',
    borderRadius: '8px',
    boxShadow: '0 20px 40px rgba(0,0,0,0.5), 0 0 20px rgba(0, 243, 255, 0.05)',
    zIndex: 10,
    maxWidth: '80vw',
    overflowX: 'auto',
  },
  filterTags: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
    justifyContent: 'center'
  },
  filterTag: {
    border: '1px solid',
    padding: '6px 16px',
    borderRadius: '4px',
    fontSize: '13px',
    fontWeight: '600',
    letterSpacing: '1px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    outline: 'none',
    textTransform: 'uppercase',
  },
  sidePanel: {
    position: 'absolute',
    top: '24px',
    right: '24px',
    width: '400px',
    maxHeight: 'calc(100vh - 48px)',
    backgroundColor: 'rgba(5, 8, 12, 0.9)',
    backdropFilter: 'blur(15px)',
    border: '1px solid rgba(0, 243, 255, 0.2)',
    borderLeft: '4px solid #00f3ff',
    borderRadius: '4px',
    color: '#fff',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 20px 50px rgba(0,0,0,0.8), -5px 0 15px rgba(0, 243, 255, 0.1)',
    zIndex: 20,
    overflow: 'hidden',
  },
  panelHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px 24px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  panelTitle: {
    margin: 0,
    fontSize: '18px',
    fontWeight: '700',
    letterSpacing: '1px',
    color: '#fff',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '6px',
    borderRadius: '4px',
    transition: 'background 0.2s',
  },
  panelContent: {
    padding: '24px',
    overflowY: 'auto',
  },
  entityType: {
    margin: 0,
    fontSize: '12px',
    color: 'rgba(255,255,255,0.4)',
    fontWeight: '700',
    letterSpacing: '2px',
    textTransform: 'uppercase',
  },
  degreeBadge: {
    fontSize: '12px',
    fontWeight: '700',
    letterSpacing: '1px',
    color: '#00f3ff',
    backgroundColor: 'rgba(0, 243, 255, 0.1)',
    border: '1px solid rgba(0, 243, 255, 0.3)',
    padding: '4px 10px',
    borderRadius: '4px',
    textTransform: 'uppercase',
  },
  obsTitle: {
    margin: '0 0 20px 0',
    fontSize: '14px',
    fontWeight: '700',
    letterSpacing: '1px',
    color: 'rgba(255,255,255,0.7)',
    textTransform: 'uppercase',
    borderBottom: '1px solid rgba(255,255,255,0.1)',
    paddingBottom: '8px',
  },
  obsList: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  obsItem: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    padding: '16px',
    borderRadius: '4px',
    fontSize: '14px',
    lineHeight: '1.6',
    color: '#ddd',
    display: 'flex',
    gap: '12px',
  },
  obsBullet: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: '#00f3ff',
    marginTop: '8px',
    flexShrink: 0,
    boxShadow: '0 0 8px #00f3ff',
  },
  noObs: {
    fontSize: '14px',
    color: 'rgba(255,255,255,0.3)',
    fontStyle: 'italic',
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    backgroundColor: '#030305',
  },
  loadingText: {
    marginTop: '24px',
    fontSize: '16px',
    fontWeight: '600',
    letterSpacing: '2px',
    color: '#00f3ff',
    textTransform: 'uppercase',
  },
  errorContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    backgroundColor: '#030305',
    color: '#ff003c',
  },
  legendPanel: {
    position: 'absolute',
    bottom: '40px',
    right: '40px',
    backgroundColor: 'rgba(5, 8, 12, 0.85)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(0, 243, 255, 0.15)',
    padding: '12px 16px',
    borderRadius: '8px',
    zIndex: 10,
    width: '200px',
    pointerEvents: 'none',
  },
  legendTitle: {
    fontSize: '11px',
    fontWeight: '700',
    color: 'rgba(255,255,255,0.7)',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    marginBottom: '8px',
    textAlign: 'center',
  },
  legendBar: {
    height: '6px',
    width: '100%',
    borderRadius: '3px',
    background: 'linear-gradient(90deg, #00f3ff 0%, #bc13fe 33%, #ff003c 66%, #ffea00 100%)',
    marginBottom: '6px',
  },
  legendLabels: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '10px',
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '700',
    textTransform: 'uppercase',
  }
};

export default App;
