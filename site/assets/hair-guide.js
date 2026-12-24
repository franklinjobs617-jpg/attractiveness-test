import { tr } from "./locale.js";

const form = document.getElementById("hair-brief-form");
const shape = document.getElementById("hair-brief-shape");
const length = document.getElementById("hair-brief-length");
const texture = document.getElementById("hair-brief-texture");
const routine = document.getElementById("hair-brief-routine");
const brief = document.getElementById("hair-brief-copy");
const status = document.getElementById("hair-copy-status");
const routines = {
  air: "I usually air-dry. Please show me where the shortest piece will land dry.",
  quick: "I have a few minutes most mornings. Please show me the simplest way to style it.",
  styled: "I’m happy to style it. Please show me how to get this shape and when it will need a trim.",
};

function updateBrief() {
  const section = document.getElementById(shape.value);
  const cut = section.querySelector('[data-cut="' + length.value + '"]');
  const textureNote = texture.value ? " " + tr("My hair is naturally {texture}.", { texture: tr(texture.value) }) : "";
  brief.value = tr("I’d like to use “{cut}” as a starting point.", { cut: cut.previousElementSibling.textContent }) +
    textureNote + " " + cut.textContent + " " + tr(routines[routine.value]);
  status.textContent = "";
}

form.addEventListener("change", updateBrief);
for (const link of document.querySelectorAll("[data-hair-shape]")) {
  link.addEventListener("click", () => {
    shape.value = link.dataset.hairShape;
    updateBrief();
    shape.focus({ preventScroll: true });
  });
}
document.getElementById("hair-copy-button").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(brief.value);
    status.textContent = tr("Brief copied.");
  } catch {
    brief.focus();
    brief.select();
    status.textContent = tr("Brief selected. Use your device’s copy command.");
  }
});
updateBrief();
form.hidden = false;

// Localised pages offer saving inside the three-choice finder instead.
if(document.documentElement.lang.slice(0,2)==="en"){
  import("./plan-entry.js").then(({offerPlans})=>offerPlans({
    tool:"hair_brief",anchor:form,fields:[shape,length,texture,routine],
    title:(_slot,[profile,size])=>document.getElementById(profile).querySelector('[data-cut="'+size+'"]').previousElementSibling.textContent,
    restore:()=>{updateBrief();shape.focus()}
  })).catch(()=>{});
}
