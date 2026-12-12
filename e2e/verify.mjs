/**
 * Verificación automatizada (Playwright) de la exportación web en móvil (390x844) y PC (1440x900).
 * Uso: npx serve dist -l 4173  (en otra terminal)  y luego  node e2e/verify.mjs
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axePath = require.resolve('axe-core/axe.min.js');

const BASE = process.env.BASE_URL ?? 'http://localhost:4173';
const OUT = path.resolve('e2e/screenshots');
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

async function axe(page, label) {
  await page.addScriptTag({ path: axePath });
  const r = await page.evaluate(async () =>
    axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } }),
  );
  const serious = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  check(
    `axe WCAG A/AA sin violaciones graves: ${label}`,
    serious.length === 0,
    serious.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target}`).join(' | '),
  );
  return r.violations;
}

async function perkinsChord(page, keys) {
  for (const k of keys) await page.keyboard.down(k);
  for (const k of keys) await page.keyboard.up(k);
}

async function run(viewport, tag) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'es-PE', hasTouch: tag === 'movil' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (n) => page.screenshot({ path: `${OUT}/${tag}-${n}.png`, fullPage: false });

  // 1. Splash
  await page.goto(BASE + '/');
  const splash = page.getByLabel('Cargando aplicación de aprendizaje Braille');
  check(`[${tag}] Splash con etiqueta accesible`, await splash.isVisible());
  await shot('01-splash');

  // 2. Onboarding (3 pasos)
  await page.waitForURL('**/onboarding', { timeout: 8000 });
  await page.getByRole('heading', { name: 'Bienvenida' }).waitFor();
  await shot('02-onboarding-1');
  await page.getByTestId('btn-next').click();
  await page.getByRole('heading', { name: 'Tu perfil' }).waitFor();
  await page.getByRole('radio', { name: /Aprendo por mi cuenta/ }).click();
  await page.getByRole('button', { name: /Teclado de PC/ }).click();
  check(`[${tag}] Tutorial Perkins visible en onboarding`, await page.getByRole('heading', { name: 'Tutorial rápido: teclado Perkins' }).isVisible());
  await shot('03-onboarding-2');
  await page.getByTestId('btn-next').click();
  await page.getByRole('heading', { name: 'Permisos del dispositivo' }).waitFor();
  await shot('04-onboarding-3');
  await page.getByTestId('btn-finish-onboarding').click();

  // 3. Login + privacidad
  await page.waitForURL('**/login');
  await page.getByRole('heading', { name: 'Modo demostración' }).waitFor();
  await shot('05-login');
  await axe(page, `${tag} login`);
  await page.getByRole('link', { name: /Políticas de privacidad/ }).click();
  check(`[${tag}] Título de documento en login`, (await page.title()).includes('Braille Universal'));
  await page.waitForURL('**/privacidad');
  await page.getByRole('heading', { name: 'Políticas de privacidad y términos de uso' }).waitFor();
  await page.waitForTimeout(500);
  check(`[${tag}] Política de privacidad accesible desde login`, await page.getByText('No vendemos tus datos', { exact: false }).first().isVisible());
  await shot('06-privacidad');
  await page.goBack();
  await page.waitForURL('**/login');

  // 4. Modo demo → ruta de aprendizaje
  await page.getByTestId('btn-demo').click();
  await page.waitForURL('**/learn');
  await page.getByRole('heading', { name: 'Ruta de aprendizaje' }).waitFor();
  const wide = viewport.width >= 768;
  const navVisible = wide ? await page.getByTestId('nav-learn').isVisible() : await page.getByTestId('tab-learn').isVisible();
  check(`[${tag}] Navegación ${wide ? 'lateral (sidebar)' : 'inferior (bottom tabs)'}`, navVisible);
  check(`[${tag}] Contador de cuota visible`, await page.getByText(/Lecciones: quedan \d+ de \d+ hoy/).first().isVisible());
  await shot('07-learn');
  await axe(page, `${tag} learn`);

  // 5. Lección 1-1 con teclado Perkins
  await page.getByTestId('level-1-1').click();
  await page.waitForURL('**/lesson**');
  await page.getByTestId('btn-start-lesson').click();
  let perkinsTested = false;
  for (let i = 0; i < 8; i++) {
    await page.getByTestId('btn-next-exercise').or(page.getByTestId('cajetin')).or(page.getByTestId('option-1')).first().waitFor();
    if (await page.getByTestId('cajetin').isVisible()) {
      const prompt = await page.getByRole('heading', { name: /Escribe/ }).innerText();
      const letter = (prompt.match(/Letra ([A-Z])/) ?? [])[1]?.toLowerCase();
      const map = { a: ['f'], b: ['f', 'd'], c: ['f', 'j'] };
      if (!perkinsTested) await shot('08-lesson-write');
      await perkinsChord(page, map[letter] ?? ['f']);
      const out = await page.getByTestId('writer-output').innerText();
      if (!perkinsTested) {
        const expected = { a: '⠁', b: '⠃', c: '⠉' }[letter];
        check(`[${tag}] Teclado Perkins escribe la letra ${letter?.toUpperCase()} (${expected})`, out.includes(expected), out.replace(/\n/g, ' '));
        perkinsTested = true;
      }
      await page.keyboard.press('Enter');
    } else {
      // Modo lectura: responder con la tecla 1
      if (i === 0) await shot('08-lesson-read');
      await page.keyboard.press('1');
    }
    await page.getByTestId('btn-next-exercise').waitFor();
    await page.keyboard.press('Enter');
  }
  await page.getByTestId('btn-back-route').waitFor({ timeout: 5000 }).catch(() => undefined);
  const finished = await page.getByText(/aciertos\./).first().isVisible().catch(() => false);
  check(`[${tag}] Lección completa de principio a fin solo con teclado`, finished);
  await shot('09-lesson-result');

  // 6. Traductor
  await page.goto(BASE + '/translator');
  await page.getByTestId('translator-input').fill('Tengo 2 manos.');
  const braille = await page.getByTestId('translator-braille').innerText();
  check(`[${tag}] Traductor: "Tengo 2 manos." → ⠨⠞⠑⠝⠛⠕ ⠼⠃ ⠍⠁⠝⠕⠎⠄`, braille.trim() === '⠨⠞⠑⠝⠛⠕ ⠼⠃ ⠍⠁⠝⠕⠎⠄', braille);
  await page.waitForTimeout(1800);
  check(`[${tag}] Traducción descuenta 1 unidad de cuota`, await page.getByText(/Traducciones: quedan 14 de 15 hoy/).first().isVisible());
  await shot('10-translator');
  await axe(page, `${tag} traductor`);
  await page.getByRole('radio', { name: 'Braille → Texto' }).click();
  await page.getByTestId('translator-input').fill('⠨⠇⠊⠍⠁');
  check(`[${tag}] Traductor inverso: ⠨⠇⠊⠍⠁ → Lima`, (await page.getByTestId('translator-text').innerText()).trim() === 'Lima');

  // 7. Diccionario
  await page.goto(BASE + '/dictionary');
  await page.getByTestId('dict-b').click();
  check(`[${tag}] Diccionario describe "Letra B: puntos 1 y 2"`, await page.getByRole('heading', { name: 'Letra B: puntos 1 y 2' }).isVisible());
  await shot('11-dictionary');

  // 8. Ajustes: modo oscuro + foco por teclado
  await page.goto(BASE + '/settings');
  await page.getByRole('radio', { name: 'Oscuro' }).click();
  await page.waitForTimeout(200);
  const bg = await page.evaluate(() => {
    const mains = [...document.querySelectorAll('[id="main-content"]')].filter((m) => m.getBoundingClientRect().width > 0);
    let el = mains[mains.length - 1];
    while (el && getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)') el = el.parentElement;
    return el ? getComputedStyle(el).backgroundColor : '';
  });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => {
    const el = document.activeElement;
    const s = el && getComputedStyle(el);
    return s ? `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}` : '';
  });
  check(`[${tag}] Anillo de foco visible al tabular`, /solid 3px/.test(outline), outline);
  await shot('12-settings-dark');
  await axe(page, `${tag} ajustes oscuro`);
  check(`[${tag}] Modo oscuro aplicado`, /rgb\(0, 0, 0\)|rgb\(18, 20, 23\)/.test(bg), bg);

  // 9. Perfil (modo oscuro)
  await page.goto(BASE + '/profile');
  await page.getByRole('heading', { name: 'Medallas' }).waitFor();
  check(`[${tag}] Medalla "Primer paso" obtenida tras la lección`, await page.getByLabel(/Primer paso: obtenida/).isVisible());
  await shot('13-profile-dark');

  const relevant = errors.filter((e) => !/favicon|DevTools|speechSynthesis/i.test(e));
  check(`[${tag}] Sin errores de JavaScript en consola`, relevant.length === 0, relevant.slice(0, 3).join(' | '));
  await browser.close();
}

await run({ width: 390, height: 844 }, 'movil');
await run({ width: 1440, height: 900 }, 'pc');

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} verificaciones superadas.`);
process.exit(failed.length ? 1 : 0);
