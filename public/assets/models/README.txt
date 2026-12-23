Place your custom .glb 3D model files in this folder (public/assets/models/).
Then register them in public/assets/catalog.json, for example:

{
  "id": "my_dragon",
  "name": "Dragon",
  "category": "Figures",
  "modelUrl": "/assets/models/dragon.glb",
  "defaultScale": 1.0,
  "color": "#7c5cbf"
}

The GLTF loader automatically centers X/Z and normalizes the pivot to the bottom center (y = 0).
