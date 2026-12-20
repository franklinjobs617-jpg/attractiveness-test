import {readFile} from "node:fs/promises";
import {join} from "node:path";

export const longFace = {
  route: "/it/tagli-capelli-viso-lungo/",
  source: "/guides/hairstyles-for-your-face-shape/",
  dictionary: "long-face",
  title: "Tagli di capelli per viso lungo e magro | Face Scorecard",
  description: "Tagli corti, medi o lunghi per un viso allungato? Scegli il tipo di capelli e la frangia, confronta tre proposte e salva una scheda per il parrucchiere.",
};

// Same head and shoulders, changing only the hair outline and the length marker.
export function lengthDrawing(size,profile="oblong") {
  const face={
    round:"M32 43Q32 16 60 16T88 43C88 81 32 81 32 43Z",
    square:"M34 44Q34 15 60 15T86 44L84 65Q82 74 68 76H52Q38 74 36 65Z",
    oblong:"M36 40Q36 13 60 13T84 40Q84 72 60 79Q36 72 36 40Z"
  }[profile];
  const [end,back,front] = {
    short: [46, "M33 48Q21 5 60 5T87 48Z","M30 44Q23 8 59 5Q99 4 89 45L79 29L66 36L69 27L45 37L46 29Z"],
    medium:[78,"M26 78Q15 5 60 5T94 78Z","M29 78Q12 9 58 5Q101 3 90 78L80 76Q88 40 65 23Q41 40 40 45L40 77Z"],
    long:[111,"M18 111Q26 93 25 52Q22 5 60 5Q98 5 95 50Q93 93 102 111Z","M21 111Q31 84 26 49Q26 4 60 5Q100 6 94 56Q91 85 99 111L81 106Q85 79 80 40L60 20L40 40Q35 82 40 105Z"],
  }[size];
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <path fill="#3b3e32" d="${back}"/>
    <path fill="#b2c5a2" d="M8 120Q8 96 49 88H71Q112 96 112 120Z"/>
    <path fill="#e9b28e" d="M49 66H71V88Q60 104 49 88Z"/>
    <path fill="#f5c9a9" d="${face}"/>
    <path fill="#3b3e32" d="${front}"/>
    <path fill="none" stroke="#714a3c" stroke-width="1.7" stroke-linecap="round" d="M45 45h7m16 0h7M60 49l-2 8h4m-7 8q5 3 10 0"/>
    <path stroke="#a63418" stroke-width="2" stroke-dasharray="4 2" d="M3 ${end}h32m50 0h32"/>
  </svg>`;
}

export async function renderLongFace(sourceDir, finder) {
  const template = await readFile(join(sourceDir,"../templates/locale/it/long-face.html"),"utf8");
  const form = finder
    .replace(/<label>Forma del viso.*?<\/label>/, '<label>Effetto desiderato<select name="goal"><option value="width">Più volume ai lati</option><option value="line">Linea più verticale</option></select></label><select name="profile" hidden aria-label="Forma del viso"><option value="oblong">Allungato</option></select>')
    .replace(/<p>Non conosci la forma.*?<\/p>/, '<p>La forma è già impostata su viso allungato. <a href="/it/tagli-capelli-forma-del-viso/">Scegli un’altra forma</a>.</p>')
    .replace("Confronta corto e lungo","Confronta corto e medio");
  if (form.includes("{{profiles}}") || !form.includes('name="goal"')) throw Error("Missing finder controls");
  return template.replace("{{finder}}",form).replace(/{{(short|medium|long)}}/g, (_,size)=>lengthDrawing(size));
}
