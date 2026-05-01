# 🚀 MCP Mission Control Station (v2.0)

Une interface de visualisation 3D ultra-premium pour votre mémoire MCP, inspirée par l'esthétique "Hard Tech" de SpaceX, Tesla et Neuralink.

![License](https://img.shields.io/badge/License-MIT-orange.svg)
![Version](https://img.shields.io/badge/Version-2.0-blue.svg)
![Style](https://img.shields.io/badge/Style-Hard_Tech-black.svg)

## ✨ Caractéristiques de la V2

Cette version marque une rupture radicale avec le design organique pour adopter une station de contrôle technique de haute précision.

*   **🏗️ Géométrie Hexagonale 3D** : Les entités sont représentées par des hexagones extrudés en acier brossé avec des arêtes lumineuses.
*   **🌓 Dual-Theme System** : Basculez entre le **Dark Mode** (Noir Absolu SpaceX) et le **Light Mode** (Blueprint/Lab blanc) en un clic.
*   **📡 Scan Synaptique (Glow Blue)** : Un système de filtrage non-destructif qui illumine les catégories sélectionnées en **Cyber Blue** sans perturber la physique du graphe.
*   **🚀 Navigation Balistique** : Liens incurvés rappelant les trajectoires orbitales avec flux de particules haute fréquence.
*   **📊 HUD SpaceX** : Interface utilisateur en Glassmorphism extrême avec typographie monospacée technique et animations de ressorts réactives (Framer Motion).
*   **🧊 Grille Micrométrique** : Intégration d'une grille de référence spatiale pour une précision visuelle accrue.

## 🛠️ Stack Technique

*   **Frontend** : React, Three.js, React-Force-Graph-3D, Framer Motion, Lucide-React.
*   **Backend** : Node.js, Express (Parsing JSONL haute performance).
*   **Infrastructure** : Docker & Docker Compose.

## 🚀 Installation Rapide

### Prérequis
*   Docker & Docker Compose installés.
*   Un volume nommé `claude-memory` contenant vos fichiers `.jsonl` de mémoire MCP.

### Lancement
```bash
docker-compose up -d --build
```
L'interface est accessible sur : [http://localhost:3001](http://localhost:3001)

## 🎮 Commandes de Navigation
*   **Rotation** : Clic gauche + glisser.
*   **Zoom** : Molette de la souris.
*   **Panoramique** : Clic droit + glisser.
*   **Sélection** : Cliquez sur un hexagone pour ouvrir la **Console de Télémétrie**.
*   **Scan** : Utilisez le HUD en bas à gauche pour filtrer par catégorie.

---
*Propulsé par la vision Hard Tech. Forgez votre mémoire IA avec précision.*
