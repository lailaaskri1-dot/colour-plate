# Outfit Colour Studio

Professional, clean outfit color preview website. Change shirt and pant colors with a live side-by-side preview.

## Tech Stack
- **HTML**: Structure (`public/index.html`)
- **CSS**: Responsive, professional UI (`public/css/styles.css`)
- **JavaScript**: Client-side interactivity and live preview (`public/js/app.js`)
- **Node.js + Express**: Static hosting and API (`src/server.js`)
- **Java**: Palette utility used by `/api/palette` when available (`tools/java/ColorUtil.java`)
- **C++**: Palette utility source included for multi-language tooling (`tools/cpp/palette.cpp`)

## Run
```bash
npm install
npm start
```
Open `http://localhost:3000`.

## Java utility
```bash
npm run build:java
npm run tools:java
```

## C++ utility (optional, requires g++)
```bash
g++ -std=c++17 -O2 -o tools/cpp/palette tools/cpp/palette.cpp
./tools/cpp/palette "#2563EB"
```

## Features
- Separate color controls for shirt and pant
- Color picker + hex input + preset swatches
- Live side-by-side SVG outfit preview
- Palette suggestion endpoint with Java/JS fallback
- Responsive, clean professional interface
