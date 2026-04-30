const express = require('express');
const cors = require('cors');
const fs = require('fs/promises');
const path = require('path');

const app = express();
app.use(cors());

// Servir les fichiers statiques du frontend
app.use(express.static(path.join(__dirname, '../frontend/dist')));

// Le répertoire où le volume sera monté dans le conteneur Docker
const DATA_DIR = process.env.DATA_DIR || '/data';

async function findMemoryFile() {
  try {
    // Essaie d'abord les noms communs
    const commonNames = ['memory.json', 'mcp-memory.json', 'knowledge.json'];
    for (const name of commonNames) {
      const fullPath = path.join(DATA_DIR, name);
      try {
        await fs.access(fullPath);
        return fullPath;
      } catch (e) {
        // Le fichier n'existe pas, on passe au suivant
      }
    }

    // Sinon, on cherche le premier fichier .json dans le dossier
    const files = await fs.readdir(DATA_DIR);
    const jsonFile = files.find(f => f.endsWith('.json'));
    if (jsonFile) {
      return path.join(DATA_DIR, jsonFile);
    }
  } catch (error) {
    console.error(`Erreur lors de la lecture du dossier ${DATA_DIR}:`, error);
  }
  return null;
}

app.get('/api/graph', async (req, res) => {
  try {
    const memoryFile = await findMemoryFile();
    
    if (!memoryFile) {
      return res.json({ 
        nodes: [{ id: "No Data", group: "System", description: "Aucun fichier JSON trouvé dans le volume." }], 
        links: [] 
      });
    }

    const rawData = await fs.readFile(memoryFile, 'utf-8');
    
    // mcp/memory stocke souvent en JSON Lines (un objet JSON par ligne)
    const lines = rawData.split("\n").filter(line => line.trim() !== "");
    
    let entities = [];
    let relations = [];
    
    try {
      // On tente d'abord de parser comme un JSON classique unique
      const graphData = JSON.parse(rawData);
      if (graphData.entities || graphData.relations) {
        entities = graphData.entities || [];
        relations = graphData.relations || [];
      }
    } catch (e) {
      // Si ça échoue, c'est du JSONL
      lines.forEach(line => {
        try {
          const item = JSON.parse(line);
          if (item.type === "entity") entities.push(item);
          if (item.type === "relation") relations.push(item);
        } catch (err) {
          console.warn("Ligne JSONL ignorée :", line);
        }
      });
    }

    // Transformation au format attendu par react-force-graph
    const nodesMap = new Map();
    entities.forEach(entity => {
      nodesMap.set(entity.name, {
        id: entity.name,
        name: entity.name,
        group: entity.entityType || 'Unknown',
        observations: entity.observations || []
      });
    });

    // Relations -> Liens (et création des nœuds implicites manquants)
    const links = relations.map(relation => {
      if (!nodesMap.has(relation.from)) {
        nodesMap.set(relation.from, { id: relation.from, name: relation.from, group: 'Unknown', observations: ["(Entité implicite créée par une relation)"] });
      }
      if (!nodesMap.has(relation.to)) {
        nodesMap.set(relation.to, { id: relation.to, name: relation.to, group: 'Unknown', observations: ["(Entité implicite créée par une relation)"] });
      }
      return {
        source: relation.from,
        target: relation.to,
        name: relation.relationType
      };
    });

    const nodes = Array.from(nodesMap.values());

    res.json({ nodes, links });

  } catch (error) {
    console.error("Erreur lors de la lecture ou du parsing du graphe:", error);
    res.status(500).json({ error: "Erreur serveur interne lors du traitement du graphe." });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
  console.log(`Data directory configured to: ${DATA_DIR}`);
});
