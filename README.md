# Coral Genesis · Web

Configurador 3D de las casas coralinas del catálogo Coral Genesis.
El usuario escribe los códigos de techo (C01–C12), tronco (T001–T012) y base (B0001–B0012), elige un color (CL01–CL11) y ve su casa armada en 3D.

## Estructura

```
index.html        pantallas (carga, inicio, piezas, color, resultado)
styles.css        estilos móvil + escritorio (≥ 900 px)
app.js            lógica, visor three.js, mezcla de uniones y acuarela
data/catalogo.json  casas, cortes y paleta de colores
assets/           logo y bocetos de cada pieza
modelos/          modelos 3D (.glb) con texturas
```

## Publicar en GitHub Pages

1. Sube el contenido de esta carpeta a un repositorio (con `index.html` en la raíz).
2. En el repositorio ve a **Settings → Pages**, elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. La web queda en `https://<usuario>.github.io/<repositorio>/`.

## Probar en local

La web necesita un servidor (no funciona abriendo `index.html` con doble clic):

```bash
python3 -m http.server 8000
```

Luego abre http://localhost:8000

three.js se carga desde el CDN de jsDelivr, así que hace falta conexión a internet.
