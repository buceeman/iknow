import type { LessonWeight } from '../types/models';
import { WEIGHT_LABELS } from './constants';

export interface PromptInput {
  subjectName: string;
  lessonTitle: string;
  weight: LessonWeight;
}

/**
 * Generates a structured Hungarian study-material prompt for NotebookLM / Gemini
 * aligned with the 4-point OxIPO PDF quality checklist.
 */
export function buildExplanationPdfPrompt({
  subjectName,
  lessonTitle,
  weight,
}: PromptInput): string {
  const depthInstruction =
    weight === 'HIGH_CORE'
      ? 'Mivel ez egy ALAPOZÓ / NEHÉZ (80/20 Pareto-kiemelt) téma, részletesen magyarázd el az összefüggéseket, ok-okozati láncokat és tipikus vizsgacsapdákat. A végén adj 5–8 gyakorló ellenőrző kérdést és 10–12 tanulókártya (kérdés → rövid válasz) párost.'
      : weight === 'MEDIUM'
        ? 'Ez egy KÖZEPES súlyú téma: tömören, lényegre törően foglald össze a fő koncepciókat példákkal, és adj 4–5 ellenőrző kérdést.'
        : 'Ez egy KIEGÉSZÍTŐ téma (időspórolás miatt csak a lényeg kell): maximum 1 oldal terjedelemben emeld ki a 3–5 legfontosabb állítást, fogalmat és 3 gyors ellenőrző kérdést.';

  return [
    `Kérlek, készíts vizsgafelkészítő jegyzetet (Magyarázó PDF alap) a csatolt előadásanyagból a következő órához:`,
    `- Tantárgy: ${subjectName || '(tantárgy)'}`,
    `- Előadás / PPT: ${lessonTitle || '(előadás címe)'}`,
    `- Pareto súlyozás: ${WEIGHT_LABELS[weight]}`,
    ``,
    `Kötelező szerkezet (OxIPO + Mélységi feldolgozás ellenőrzőlista):`,
    `1. **Tematika:** Számozott, áttekinthető vázlat az előadás felépítéséről.`,
    `2. **Blokk-összefoglalók:** Minden fő szakasz végén 2–3 mondatos tézis (a legfontosabb üzenet).`,
    `3. **Fogalomtár:** Kulcsfogalmak pontos, vizsgaképes, rövid definícióval.`,
    `4. **Ellenőrző kérdések:** Aktív felidézést tesztelő nyitott kérdések (a válaszokat csak a legvégén, külön kulcsként add meg!).`,
    `5. **Mélységi feldolgozás:** Adj 2–3 életközeli, gyakorlati példát a fő elméletekhez, és emeld ki, hogyan kapcsolódik a téma a korábbi előadásokhoz vagy rokon fogalmakhoz („miért fontos?” és „miben különbözik?”).`,
    ``,
    depthInstruction,
    ``,
    `Stílus: magyar nyelv, világos tagolás, táblázatok/felsorolások ahol segítik a megértést, sallangmentes, vizsgafókuszú.`,
  ].join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
