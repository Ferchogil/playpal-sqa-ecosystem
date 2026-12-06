import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const PUML_DIR = path.join(ROOT_DIR, 'docs', 'architecture', 'plantuml');
const OUT_DIR = path.join(ROOT_DIR, 'docs', 'architecture', 'rendered');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function renderKroki(format, source) {
  const res = await fetch(`https://kroki.io/plantuml/${format}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    body: source,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Kroki HTTP ${res.status} (${format}): ${errText}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const files = fs.readdirSync(PUML_DIR).filter((f) => f.endsWith('.puml')).sort();
  if (files.length === 0) {
    throw new Error('No se encontraron archivos .puml en docs/architecture/plantuml/');
  }

  console.log(`=== Renderizando ${files.length} diagramas PlantUML/C4 vía Kroki ===`);
  for (const file of files) {
    const baseName = file.replace(/\.puml$/, '');
    const source = fs.readFileSync(path.join(PUML_DIR, file), 'utf8');

    const svgBuf = await renderKroki('svg', source);
    const svgStr = svgBuf.toString('utf8');
    if (svgStr.includes('Syntax Error?') || svgStr.includes('Cannot include')) {
      throw new Error(`Error de sintaxis PlantUML en ${file}:\n${svgStr.slice(0, 600)}`);
    }
    fs.writeFileSync(path.join(OUT_DIR, `${baseName}.svg`), svgBuf);

    const pngBuf = await renderKroki('png', source);
    fs.writeFileSync(path.join(OUT_DIR, `${baseName}.png`), pngBuf);

    console.log(`  ✓ ${baseName}.svg (${svgBuf.length} B) y ${baseName}.png (${pngBuf.length} B)`);
  }
}

main().catch((err) => {
  console.error('Error renderizando diagramas:', err.message);
  process.exit(1);
});
