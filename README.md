# MCP Memory Explorer (Neural Network Edition) 🧠✨

Une interface de visualisation 3D ultra-fluide pour explorer le Knowledge Graph du serveur MCP `memory`. Ce projet transforme vos données de mémoire à long terme en un réseau neuronal interactif, spectaculaire et performant.

![Neural Network Visualization](https://raw.githubusercontent.com/kilass/graphviz-mcp-memory-explorer/main/frontend/src/assets/hero.png)

## 🚀 Caractéristiques

- **Rendu "Neural Network"** : Visualisation organique style cerveau avec des halos de lueur (sprites) et des impulsions électriques.
- **Optimisation Extrême** : Utilisation de techniques de rendu légères (sprites 2D dans un espace 3D) pour une fluidité parfaite même sur des configurations modestes.
- **Physique "Soleil & Gravité"** : Les nœuds les plus connectés sont plus gros et changent de couleur (du bleu froid au jaune/rouge chaud) selon leur activité.
- **Filtres Dynamiques** : Interface "Glassmorphism" pour filtrer les entités par catégorie en temps réel.
- **Side-Panel Détaillé** : Exploration complète des observations et des relations synaptiques de chaque nœud.
- **Dockerisé** : Déploiement en une seule commande avec montage du volume de données en lecture seule.

## 🛠️ Installation & Lancement

### Prérequis
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- Le serveur MCP `memory` activé (via la Gateway Docker ou LM Studio).

### Lancement rapide
1. Clonez ce dépôt.
2. Lancez le projet avec Docker Compose :
   ```bash
   docker-compose up -d --build
   ```
3. Accédez à l'interface sur [http://localhost:3001](http://localhost:3001).

## 📂 Configuration Docker

Le projet est configuré pour lire le volume `claude-memory` (utilisé par la Gateway Docker de Docker Desktop). Si vous utilisez un volume différent, modifiez le fichier `docker-compose.yml`.

## 🎨 Design
Inspiré par l'esthétique clinique d'Apple et l'imagerie biomédicale, le projet utilise Three.js et React Force Graph.

---
Développé avec passion par [Loïc Eymael](https://github.com/kilass) & Antigravity.
