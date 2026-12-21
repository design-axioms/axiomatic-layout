var ht="axiomatic-revision:b9ca12e848f56f54";var fe=`:host {
  display: block;
  color: var(--color-text, #26332c);
  font: inherit;
  margin: 1.5rem 0 2rem;
  --ink: var(--color-link, #386d98);
  --line: var(--color-accent, #dce3db);
  --axm-cue-color: var(--line);
  --paper: var(--color-background, #fff);
  --quiet: var(--color-text-aside, #64706a);
}
* {
  box-sizing: border-box;
}
p,
h3,
pre {
  margin: 0;
}
button,
input {
  font: inherit;
}
button {
  color: inherit;
}
button:focus-visible,
input:focus-visible,
summary:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
button {
  border: 0;
  background: none;
  cursor: pointer;
}
.stage {
  position: relative;
  padding-inline-end: 24px;
}
.viewport {
  anchor-scope: --axm-resize-handle;
  position: relative;
  max-inline-size: 100%;
  inline-size: 600px;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-block-size: 32px;
  color: var(--quiet);
  font-size: 0.75rem;
}
.bar button {
  padding: 4px 0;
  white-space: nowrap;
}
.bar button[aria-pressed="true"] {
  color: var(--ink);
}
.tools {
  display: flex;
  align-items: center;
  gap: 12px;
}
.width {
  display: flex;
  align-items: baseline;
  gap: 3px;
  font-variant-numeric: tabular-nums;
}
.width input {
  field-sizing: content;
  inline-size: 4ch;
  min-inline-size: 3ch;
  max-inline-size: 5ch;
  border: 0;
  border-bottom: 1px solid transparent;
  background: transparent;
  color: inherit;
  text-align: end;
  padding: 3px 0;
  appearance: textfield;
}
.width input:hover,
.width input:focus {
  border-bottom-color: var(--line);
}
.width input::-webkit-inner-spin-button {
  appearance: none;
}
.frame {
  position: relative;
  padding: 20px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--paper);
}
.resize {
  anchor-name: --axm-resize-handle;
  position: absolute;
  inset-inline-end: -30px;
  inset-block-start: 0;
  inset-block-end: 0;
  inline-size: 44px;
  display: grid;
  place-items: center;
  cursor: ew-resize;
  touch-action: pan-y;
  border: 0;
  background: none;
  border-radius: 3px;
  color: var(--quiet);
}
.resize::after {
  content: "";
  position: absolute;
  inset-block-start: var(--grip-y, 50%);
  transform: translateY(-50%);
  inline-size: 5px;
  block-size: 28px;
  border-inline: 1px solid currentColor;
  opacity: 0.55;
}
/* Keep the grip under the pointer while linked examples above it reflow. */
@supports (left: anchor(--axm-resize-handle center)) {
  .resize[data-dragging="true"]::after {
    position: fixed;
    top: var(--grip-y);
    left: anchor(--axm-resize-handle center);
    transform: translate(-50%, -50%);
  }
}
.resize:hover::after,
.resize:focus-visible::after {
  opacity: 1;
  color: var(--ink);
}
[data-axm="Meta"] {
  color: var(--quiet);
}
.caption {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 12px;
  margin-block-start: 7px;
  min-block-size: 1.125rem;
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--quiet);
}
.selection {
  color: var(--ink);
}
.selection:empty {
  display: none;
}
:host([edits="composition"]) .caption {
  min-block-size: 2lh;
}
/* One readout: the selected item, or the overall result. Reserve two lines
   so selecting a code name doesn't shift its neighboring click targets. */
:host([edits="composition"]) .caption:has(.selection:not(:empty)) .note {
  display: none;
}
.note:empty {
  display: none;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font:
    0.75rem/1.7 ui-monospace,
    SFMono-Regular,
    monospace;
  background: var(--color-background-secondary, #f4f6f2);
  padding: 14px 16px;
  border-radius: 4px;
  margin-block-start: 10px;
  tab-size: 2;
}
/* Structural lines come from the printer. Soft-wrapped strings keep a
   continuation indent, while the first visual line retains its source indent. */
.code-line {
  display: block;
  padding-inline-start: var(--continuation);
  text-indent: calc(-1 * var(--continuation));
}
.token {
  color: light-dark(var(--shiki-light), var(--shiki-dark));
}
.code-name {
  font: inherit;
  line-height: inherit;
  padding: 0;
  vertical-align: baseline;
  cursor: default;
}
.inspecting .code-name {
  cursor: pointer;
}
.code-line[data-selected="true"],
.token[data-selected="true"] {
  background: color-mix(in srgb, var(--ink) 10%, transparent);
  border-radius: 2px;
}
.inspecting .code-name:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.edit {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 12px;
  font-size: 0.75rem;
  margin-block-start: 10px;
  color: var(--quiet);
}
.edit input {
  flex: 1;
  min-inline-size: 160px;
  max-inline-size: 100%;
  padding: 4px 0;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: var(--color-text);
  border-radius: 0;
}
.sr-only {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
@media (forced-colors: active) {
  .token {
    color: CanvasText;
  }
  /* Selection remains visible when the system suppresses the subtree tint. */
  .code-name[aria-pressed="true"] {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
  }
  .resize {
    color: ButtonText;
  }
}

/* The authoring strip connects the picture to its declaration. */
.authoring {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 16px;
  margin-block: 10px 4px;
  font-size: 0.75rem;
}
.authoring button {
  padding: 6px 0;
}
.authoring .group-action,
.authoring .ungroup-action {
  color: var(--ink);
  font-weight: 600;
}
.authoring [hidden] {
  display: none;
}
.author-status {
  flex: 1 1 220px;
  color: var(--quiet);
  line-height: 1.5;
}
.history {
  display: flex;
  gap: 16px;
  margin-inline-start: auto;
}
.composition-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
}
.combined .arrangement {
  flex-basis: 100%;
}
/* Selecting adjacent code names must not move the next click target. */
.combined .arrangement-label {
  min-inline-size: 17em;
}
.combined .author-status {
  min-block-size: 2lh;
}
.clear-action {
  color: var(--quiet);
}
.authoring button:disabled {
  color: var(--quiet);
  opacity: 0.55;
  cursor: default;
}
/* One native choice for the selected group. The status takes its own row
   beneath, so the choice stays put while the status changes. */
.arrangement {
  border: 0;
  margin: 0;
  padding: 0;
  min-inline-size: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 14px;
}
/* Keep the alternatives together when the label needs a separate line. */
.arrangement-options {
  display: inline-flex;
  gap: 14px;
}
.arrangement-label {
  float: inline-start;
  padding: 0;
  margin-inline-end: 14px;
  color: var(--quiet);
}
.arrangement label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 0;
  cursor: pointer;
}
.arrangement input {
  inline-size: 1em;
  block-size: 1em;
  margin: 0;
  accent-color: var(--ink);
}
.arrangement label:has(:checked) {
  color: var(--ink);
}
.arrangement label:has(:disabled) {
  color: var(--quiet);
  cursor: default;
}
.arrangement ~ .author-status {
  order: 1;
  flex-basis: 100%;
}
:host(.editable) .leaf,
:host(.editable) .code-name {
  cursor: pointer;
}
[data-chosen="true"].node,
[data-chosen="true"].leaf {
  background-image: linear-gradient(
    color-mix(in srgb, var(--ink) 8%, transparent),
    color-mix(in srgb, var(--ink) 8%, transparent)
  );
}
.code-line[data-chosen="true"],
.token[data-chosen="true"] {
  background: color-mix(in srgb, var(--ink) 12%, transparent);
}
.code-line[data-chosen="true"] .token[data-chosen="true"] {
  background: transparent;
}
@media (pointer: coarse) {
  .authoring button,
  .arrangement label {
    min-block-size: 44px;
  }
}

/* This native extent changes with Shelf members and gaps, even at fixed width.
   It is invisible and contained within their existing scrollable span. */
.rendered [data-kind="Shelf"] {
  position: relative;
}
.overflow-extent {
  position: absolute;
  inset-block-start: 0;
  block-size: 0;
  visibility: hidden;
  pointer-events: none;
}
@supports (inset-inline-start: anchor(--axm-extent start)) {
  .overflow-extent {
    inset-inline-start: anchor(var(--extent-first) start);
    inset-inline-end: anchor(var(--extent-last) end);
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}

/* Width-only observations do not subscribe to mode-dependent heights. */
[data-observation="inline-size"] {
  position: absolute;
  inset-inline: 0;
  inset-block-start: 0;
  padding-inline: inherit;
  visibility: hidden;
  pointer-events: none;
}
[data-observation="inline-size"],
[data-observation="inline-size"] > span {
  display: block;
  block-size: 0;
}
pre {
  position: relative;
}
`;var ge=`/* Inspection follows real composition boxes. It contributes no layout size. */
.rendered {
  position: relative;
  /* Probe copies elsewhere cannot capture these path-derived anchor names. */
  anchor-scope: all;
}
.rendered[data-structure="true"] :is(.node, .leaf) {
  background-color: var(--inspection-fill);
}
.rendered :is(.node, .leaf)[data-inspected="true"] {
  outline: 1.5px solid var(--ink);
  outline-offset: -1.5px;
}
/* Each band is attached to the selected parent's real children. Both axes
   are expressed; overlapping anchors on the other axis produce an empty band.
   No measured rectangles or copied gap lengths participate in this decoration. */
.rendered .node:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
.rendered .node[data-inspected="true"] {
  position: relative;
}
.inspection-gap {
  position: absolute;
  pointer-events: none;
  background: repeating-linear-gradient(
    135deg,
    transparent 0 3px,
    color-mix(in srgb, var(--ink) 35%, transparent) 3px 3.5px,
    transparent 3.5px 4px
  );
}
.inspection-gap[data-axis="block"] {
  inset-inline: 0;
}
.inspection-gap[data-axis="inline"] {
  inset-block: 0;
}
.rendered .run-preview {
  position: absolute;
  outline: 1px dashed var(--ink);
  outline-offset: 2px;
  pointer-events: none;
}
@supports (inset-block-start: anchor(--axm-anchor start)) {
  .inspection-gap[data-axis="block"] {
    inset-block-start: anchor(var(--before) end);
    inset-block-end: anchor(var(--after) start);
  }
  .inspection-gap[data-axis="inline"] {
    inset-inline-start: anchor(var(--before) end);
    inset-inline-end: anchor(var(--after) start);
  }
  .rendered .run-preview {
    inset-block-start: anchor(var(--run-first) start);
    inset-inline-start: anchor(var(--run-first) start);
    inset-inline-end: anchor(var(--run-last) end);
    inset-block-end: anchor(var(--run-last) end);
  }
}
.rendered .run-preview[hidden] {
  display: none;
}
@media (forced-colors: active) {
  .rendered[data-structure="true"] :is(.node, .leaf) {
    outline: 1px solid Highlight;
    outline-offset: -1px;
  }
  .rendered :is(.node, .leaf)[data-inspected="true"] {
    outline-width: 2px;
  }
  .rendered .node:focus-visible {
    outline: 2px solid Highlight;
    outline-offset: 3px;
  }
  .rendered :is(.node, .leaf)[data-inspected="true"],
  .rendered .run-preview {
    outline-color: Highlight;
  }
  .inspection-gap[data-axis="block"],
  .inspection-gap[data-axis="inline"] {
    forced-color-adjust: none;
    background: repeating-linear-gradient(
      135deg,
      transparent 0 3px,
      Highlight 3px 4px
    );
    opacity: 0.5;
  }
}

/* Numeric captions observe the gap's axis, not the members' changing heights.
   The inner target is deeper than this primitive's slot and requirement.
   See inline-observation.ts for the shared observation contract. */
.inspection-gap > span {
  position: absolute;
  inset: 0;
}
.inspection-gap [data-observation="gap"] {
  display: block;
}
.inspection-gap[data-axis="inline"] [data-observation="gap"] {
  inline-size: 100%;
  block-size: 0;
}
.inspection-gap[data-axis="block"] [data-observation="gap"] {
  inline-size: 0;
  block-size: 100%;
}
`;function z(n){let e=n.ownerDocument.createElement("span");e.dataset.observation="inline-size",e.setAttribute("aria-hidden","true");let t=n.ownerDocument.createElement("span");return t.dataset.observation="inline-target",e.append(t),n.append(e),{target:t,dispose:()=>e.remove()}}function pt(n){return n==="auto"||n==="scroll"}function wi(n,e){return{x:pt(e.overflowX)&&n.scrollWidth-n.clientWidth>2,y:pt(e.overflowY)&&n.scrollHeight-n.clientHeight>2}}function ve(n){let e=n.ownerDocument.defaultView;if(!e)return!1;let{x:t,y:i}=wi(n,e.getComputedStyle(n));return t||i}var ki='[hidden], [inert], [aria-hidden="true" i], [data-axm-mechanical]';function ut(n){return!n.closest(ki)&&n.getClientRects().length>0&&n.ownerDocument.defaultView.getComputedStyle(n).visibility==="visible"&&(typeof n.checkVisibility!="function"||n.checkVisibility({visibilityProperty:!0}))}function Ei(n,e){if(n.matches(':disabled, input[type="hidden" i]'))return!1;let t=e.get(n);if(t!==void 0)return t;let i=n.getAttribute("tabindex")?.trim();return i&&/^[+-]?\d+$/.test(i)&&Number.isFinite(Number(i))?Number(i)>=0:n.matches('button, input, select, textarea, a[href], iframe, [contenteditable]:not([contenteditable="false" i]), audio[controls], video[controls], details > summary:first-of-type')?!0:(n.scrollWidth>n.clientWidth||n.scrollHeight>n.clientHeight)&&ve(n)}function mt(n,e){if(!ve(n)||!ut(n))return!1;for(let t of n.querySelectorAll("*"))if(Ei(t,e)&&ut(t))return!1;return!0}var R=".node,.leaf";function D(n){return[...n.children].filter(e=>e instanceof HTMLElement&&e.matches(R))}function L(n){return`--axm-node-${n.replaceAll(".","-")}`}var oe=class{observer;shelves=new Set;shelfInputs=new Set;shelfObservations=[];scrollable=!1;note;directions;constructor(e,t){this.note=e,this.directions=t,this.observer=new ResizeObserver(i=>this.receive(i))}receive(e){e.some(t=>this.shelfInputs.has(t.target))&&this.refreshOverflow()}observeComposition(e){for(let t of this.shelfInputs)this.observer.unobserve(t);this.shelfInputs.clear(),this.shelves.clear();for(let t of this.shelfObservations)t.dispose();this.shelfObservations.length=0;for(let t of e.querySelectorAll('[data-decoration="overflow-extent"]'))t.remove();for(let t of e.querySelectorAll('[data-kind="Shelf"]')){this.shelves.add(t);let i=z(t);this.shelfObservations.push(i),this.shelfInputs.add(i.target);let r=D(t);if(r.length){let s=t.ownerDocument.createElement("span");s.className="overflow-extent",s.dataset.decoration="overflow-extent",s.setAttribute("aria-hidden","true"),s.style.setProperty("--extent-first",L(r[0].dataset.path)),s.style.setProperty("--extent-last",L(r.at(-1).dataset.path)),t.append(s),this.shelfInputs.add(s)}}for(let t of this.shelfInputs)this.observer.observe(t);this.scrollable=!1,this.refreshModes()}refreshOverflow(){this.scrollable=[...this.shelves].some(ve),this.refreshModes()}refreshModes(){let e=this.directions().map(i=>i==="row"?"one row":"one column"),t=this.scrollable?"Scroll the row to read all its members.":e.length?`${e.length>1?"Switchers":"Switcher"}: ${e.join(" \xB7 ")}`:"";this.note.textContent!==t&&(this.note.textContent=t)}disconnect(){this.observer.disconnect();for(let e of this.shelfObservations)e.dispose();this.shelfObservations.length=0,this.shelves.clear(),this.shelfInputs.clear()}},J=class extends oe{actualWidth=0;maximumWidth=720;stage;viewport;input;constructor(e,t,i,r,s){super(r,s),this.stage=z(e),this.viewport=z(t),this.input=i,this.observer.observe(this.stage.target),this.observer.observe(this.viewport.target)}receive(e){for(let t of e){let i=t.contentBoxSize[0].inlineSize;t.target===this.stage.target&&(this.maximumWidth=Math.max(1,Math.min(720,i))),t.target===this.viewport.target&&(this.actualWidth=Math.round(i))}this.refreshWidth(),super.receive(e)}get maximum(){return this.maximumWidth}refreshWidth(){this.input.min=String(Math.min(160,this.maximumWidth)),this.input.max=String(Math.floor(this.maximumWidth));let e=this.input.getRootNode();e instanceof ShadowRoot&&e.activeElement===this.input||this.actualWidth&&(this.input.value=String(this.actualWidth))}disconnect(){super.disconnect(),this.stage.dispose(),this.viewport.dispose()}};function T(n,e){return Math.round(Math.min(e,Math.max(Math.min(160,e),n)))}function Y({handle:n,viewport:e,input:t,limit:i,request:r,restore:s,signal:o}){let a=0,d;t.addEventListener("input",()=>{Number.isFinite(t.valueAsNumber)&&r(t.valueAsNumber,!0)},{signal:o}),t.addEventListener("change",()=>r(t.valueAsNumber,!0),{signal:o}),t.addEventListener("blur",()=>s(),{signal:o}),t.addEventListener("keydown",l=>{l.key==="Enter"&&t.blur()},{signal:o}),n.addEventListener("pointerdown",l=>{if(l.button!==0)return;let p=e.getBoundingClientRect().width;d={pointer:l.pointerId,direction:getComputedStyle(e).direction==="rtl"?-1:1,x:l.clientX,width:p,nextWidth:p,maximum:i()},n.dataset.dragging="true",n.style.setProperty("--grip-y",`${l.clientY}px`),e.style.setProperty("--grip-y",`${l.clientY}px`),n.setPointerCapture(l.pointerId),l.preventDefault()},{signal:o}),n.addEventListener("pointermove",l=>{d?.pointer===l.pointerId&&(d.nextWidth=d.width+(l.clientX-d.x)*d.direction,n.style.setProperty("--grip-y",`${l.clientY}px`),e.style.setProperty("--grip-y",`${l.clientY}px`),a||(a=requestAnimationFrame(()=>{a=0,d&&r(d.nextWidth,!1,d.maximum)})))},{signal:o});let c=()=>{cancelAnimationFrame(a),a=0,d=void 0,delete n.dataset.dragging,n.style.removeProperty("--grip-y"),e.style.removeProperty("--grip-y")},h=()=>{d&&(cancelAnimationFrame(a),a=0,r(d.nextWidth,!0,d.maximum),c())};return n.addEventListener("pointerup",h,{signal:o}),n.addEventListener("pointercancel",h,{signal:o}),n.addEventListener("lostpointercapture",h,{signal:o}),{get dragging(){return d!==void 0},cancel:c}}function be(n){let e=[...n.querySelectorAll(R)],t=Math.max(1,...e.map(r=>r.dataset.path.split(".").length));n.style.setProperty("--inspection-fill",`color-mix(in srgb, var(--ink) ${12/t}%, transparent)`);for(let r of e)r.style.setProperty("anchor-name",L(r.dataset.path));for(let r of n.querySelectorAll(':scope > [data-decoration="run-preview"]'))r.remove();let i=document.createElement("div");i.className="run-preview",i.dataset.decoration="run-preview",i.setAttribute("aria-hidden","true"),i.hidden=!0,n.append(i)}function xe(n,e){let t=[...n.querySelectorAll(R)];n.dataset.structure=String(e.structure);let i=t.find(a=>a.dataset.inspected==="true"),r=t.find(a=>a.dataset.path===e.selected);for(let a of t){let d=String(a===r);a.dataset.inspected!==d&&(a.dataset.inspected=d)}if(i!==r){for(let a of n.querySelectorAll('[data-decoration="gap"]'))a.remove();if(r?.classList.contains("node")){let a=D(r);for(let d=1;d<a.length;d++)for(let c of["block","inline"]){let h=document.createElement("span");h.className="inspection-gap",h.dataset.decoration="gap",h.dataset.axis=c,h.setAttribute("aria-hidden","true"),h.style.setProperty("--before",L(a[d-1].dataset.path)),h.style.setProperty("--after",L(a[d].dataset.path));let l=document.createElement("span"),p=document.createElement("span");p.dataset.observation="gap",l.append(p),h.append(l),r.append(h)}}}let s=n.querySelector(':scope > [data-decoration="run-preview"]'),o=t.filter(a=>e.preview.includes(a.dataset.path));return s.hidden=o.length<2,o.length>1&&(s.style.setProperty("--run-first",L(o[0].dataset.path)),s.style.setProperty("--run-last",L(o.at(-1).dataset.path))),r}function se(n,e,t){let i=r=>e&&t!==void 0&&(r===t||r?.startsWith(`${t}.`)===!0);for(let r of n.querySelectorAll(".code-line"))r.dataset.selected=String(i(r.dataset.path));for(let r of n.querySelectorAll(".token[data-path]"))r.dataset.selected=String(i(r.dataset.path)&&r.closest(".code-line")?.dataset.selected!=="true")}function Pe(n,e){let t=e?"row":"column";return n==="Switcher"?`now a ${t}`:t}function ye(n){if(!n)return"";if(n.classList.contains("leaf"))return`${n.dataset.kind} \xB7 leaf`;let e=getComputedStyle(n),t=e.flexDirection==="row",i=D(n),r=t?e.columnGap:e.rowGap;return`${n.dataset.kind} \xB7 ${Pe(n.dataset.kind,t)} \xB7 ${i.length===1?"1 member":i.length?`${i.length} members`:"no members"}${i.length>1?` \xB7 ${Math.round(Number.parseFloat(r)||0)} px between`:""}`}var we=["flat","nested","grouped","shelf","switcher","nested-switcher","article","event","investigation"],v=(...n)=>({kind:"Stack",children:n}),ft=(...n)=>({kind:"Shelf",children:n}),Oe=(...n)=>({kind:"Switcher",children:n}),y=n=>({kind:"Text",text:n}),gt=n=>({kind:"Heading",text:n}),vt=n=>({kind:"Meta",text:n});function M(n,e="Run lasted 4m 1s"){let t=y("Execution completed"),i=y(e),r=y("Remediation Plan proposed"),s=y("Awaiting approval");switch(n){case"flat":return v(t,i,r,s);case"nested":return v(v(t,i),v(r,s));case"grouped":return v(v(t,i,y("3 checks passed")),v(r,s));case"shelf":return v(ft(t,i),v(r,s));case"switcher":return v(Oe(t,i,y("3 checks passed")),v(r,s));case"nested-switcher":return Oe(Oe(t,i,y("Three checks passed")),s);case"investigation":return v(gt("Request-log queries exceed 30-second runtime budget"),y("Investigation completed"),y("Investigation updated: Nov 18, 10:34 AM"),y("Remediation Plan: Bound the request-log query"),y("Remediation Plan awaiting approval"),y("Destination: investigation session"));case"event":return v(y("Neighborhood repair caf\xE9"),y("Saturday, 10 am\u20131 pm"),y("Maple Street Library"),y("Free; book a table by Friday"),y("Tell us about access needs when you book"));case"article":return v(v(gt("Reading the sky"),y("A field guide to noticing the weather"),ft(vt("Mara Ellis"),vt("19 November"))),v(y("A forecast tells you what may happen. Looking outside tells you what is happening here."),v(y("Before you leave, look for:"),v(y("Clouds building above the hills"),y("A change in the direction of the wind")))))}}function bt(n,e){if("children"in n)throw new Error("Expected a leaf");return[{text:n.kind,path:e,kind:n.kind},{text:"(",path:e},{text:JSON.stringify(n.text),tone:"string",path:e},{text:")",path:e}]}function W(n,e="0",t=0,i=80){let r={text:"  ".repeat(t)};if(!("children"in n)){let a=bt(n,e);return t*2+a.reduce((d,c)=>d+c.text.length,0)<=i?[{tokens:[r,...a],path:e,depth:t}]:[{tokens:[r,...a.slice(0,2)],path:e,depth:t},{tokens:[{text:"  ".repeat(t+1)},a[2]],path:e,depth:t+1},{tokens:[r,a[3]],path:e,depth:t}]}let s=[r,{text:n.kind,tone:"primitive",path:e,kind:n.kind},{text:"("}];if(n.children.every(a=>!("children"in a))){if(n.children.forEach((a,d)=>{d&&s.push({text:", "}),s.push(...bt(a,`${e}.${d}`))}),s.push({text:")"}),s.reduce((a,d)=>a+d.text.length,0)<=i)return[{tokens:s,path:e,depth:t}];s.splice(3)}let o=[{tokens:s,path:e,depth:t}];return n.children.forEach((a,d)=>{let c=W(a,`${e}.${d}`,t+1,i-(d<n.children.length-1?1:0));if(d<n.children.length-1){let h=c.at(-1);c[c.length-1]={...h,tokens:[...h.tokens,{text:","}]}}o.push(...c)}),o.push({tokens:[r,{text:")"}],path:e,depth:t}),o}var V=`/* packages/layout/internal/mechanical.css */
@layer axm.layout {
  [data-axm-mechanical] {
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: 0;
    visibility: hidden;
    pointer-events: none;
    user-select: none;
  }
  [data-axm-mechanical=slot] {
    inset-inline-end: 0;
    padding-inline: inherit;
  }
  [data-axm-mechanical=slot],
  [data-axm-mechanical=slot] > * {
    block-size: 0;
  }
}

/* packages/layout/internal/primitives.css */
@property --axm-divider-gap { syntax: "<length>"; inherits: false; initial-value: 24px; }
@property --axm-divider-inset { syntax: "<length>"; inherits: true; initial-value: 0px; }
@layer axm.layout {
  :where([data-axm=Stack i], [data-axm=Shelf i], [data-axm=Switcher i], [data-axm=Grid i], [data-axm=Cluster i], [data-axm=PairList i]) {
    --axm-gap: initial;
    --axm-gap-block: initial;
    --axm-gap-inline: initial;
    --axm-gap-inline-tier: initial;
    --axm-hit-comp: 0px;
  }
  :is([data-axm=Stack i], [data-axm=Shelf i], [data-axm=Switcher i]) {
    display: flex;
    align-items: stretch;
    min-inline-size: 0;
    gap: max(0px, calc(var( --axm-gap-block, var( --axm-gap, calc(var(--axm-space, 0.5rem) * var(--axm-density, 1)) ) ) - var(--axm-hit-comp, 0px))) var( --axm-gap-inline, var(--axm-gap, calc(var(--axm-space, 0.5rem) * var(--axm-density, 1))) );
  }
  :where([data-axm-level="1"]) {
    --axm-gap: calc(var(--axm-space, 0.5rem) * var(--axm-density, 1));
  }
  :where([data-axm-level="2"]) {
    --axm-gap: calc(2 * var(--axm-space, 0.5rem) * var(--axm-density, 1));
  }
  :where([data-axm-level="3"]) {
    --axm-gap: calc(4 * var(--axm-space, 0.5rem) * var(--axm-density, 1));
  }
  :where([data-axm-attachment=none]) {
    --axm-gap-block: 0px;
    --axm-gap-inline-tier: 0px;
    --axm-gap-inline: 0px;
  }
  :where([data-axm-attachment=fused]) {
    --axm-gap-block: calc( 0.25 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline-tier: calc(0.375em * var(--axm-density, 1));
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-attachment=tight]) {
    --axm-gap-block: calc( 0.5 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline-tier: calc( 0.5 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-attachment=related]) {
    --axm-gap-block: calc(var(--axm-space, 0.5rem) * var(--axm-density, 1));
    --axm-gap-inline-tier: max( 1em, calc(var(--axm-space, 0.5rem) * var(--axm-density, 1)) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-attachment=distinct]) {
    --axm-gap-block: calc(2 * var(--axm-space, 0.5rem) * var(--axm-density, 1));
    --axm-gap-inline-tier: max( 1.5em, calc(2 * var(--axm-space, 0.5rem) * var(--axm-density, 1)) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-attachment=section]) {
    --axm-gap-block: calc(4 * var(--axm-space, 0.5rem) * var(--axm-density, 1));
    --axm-gap-inline-tier: calc( 4 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=unframed][data-axm-attachment=fused]) {
    --axm-gap-inline-tier: calc(0.375em * var(--axm-density, 1));
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=unframed][data-axm-attachment=tight]) {
    --axm-gap-inline-tier: calc(1em * max(1, var(--axm-density, 1)));
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=unframed][data-axm-attachment=related]) {
    --axm-gap-inline-tier: calc(1.5em * max(1, var(--axm-density, 1)));
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=unframed][data-axm-attachment=distinct]) {
    --axm-gap-inline-tier: calc(2.25em * max(1, var(--axm-density, 1)));
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=unframed][data-axm-attachment=section]) {
    --axm-gap-inline-tier: calc(3.375em * max(1, var(--axm-density, 1)));
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=framed][data-axm-attachment=fused]) {
    --axm-gap-inline-tier: calc( 0.25 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=framed][data-axm-attachment=tight]) {
    --axm-gap-inline-tier: calc( 0.5 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=framed][data-axm-attachment=related]) {
    --axm-gap-inline-tier: calc( var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=framed][data-axm-attachment=distinct]) {
    --axm-gap-inline-tier: calc( 2 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm-framing=framed][data-axm-attachment=section]) {
    --axm-gap-inline-tier: calc( 4 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  [data-axm-divider=row-only] {
    --axm-divider-gap: max( 2.25em, calc(3 * var(--axm-space, 0.5rem) * var(--axm-density, 1)), var(--axm-gap-inline-tier, 0px) );
    --axm-gap-inline: var(--axm-divider-gap);
    --axm-divider-inset: calc(-0.5 * var(--axm-gap-inline));
  }
  [data-axm-divider=row-only][data-axm-arrangement=row] > :not([data-axm-mechanical], [hidden]) ~ :not([data-axm-mechanical], [hidden]) {
    position: relative;
  }
  [data-axm-divider=row-only][data-axm-arrangement=row] > :not([data-axm-mechanical], [hidden]) ~ :not([data-axm-mechanical], [hidden])::before {
    content: "";
    position: absolute;
    inset-inline-start: var(--axm-divider-inset);
    inset-block: 0.1em;
    inline-size: 1px;
    background: var( --axm-divider-color, var( --axm-border-decorative, color-mix(in srgb, currentColor 22%, transparent) ) );
    pointer-events: none;
  }
  [data-axm=Stack i] {
    flex-direction: column;
  }
  [data-axm=Shelf i],
  [data-axm=Switcher i],
  [data-axm=Grid i] {
    column-gap: var( --axm-gap-inline, max( 1em, var(--axm-gap, calc(var(--axm-space, 0.5rem) * var(--axm-density, 1))) ) );
  }
  [data-axm=Shelf i] > *,
  [data-axm=Switcher i] > * {
    flex-shrink: 0;
  }
  [data-axm=Shelf i] {
    overflow-x: auto;
  }
  [data-axm=Switcher i] {
    position: relative;
    flex-direction: var(--axm-unbounded-direction, column);
  }
  [data-axm=Switcher i][data-axm-arrangement=row] {
    flex-direction: row;
  }
  :where([data-axm=Shelf i], [data-axm=Switcher i][data-axm-arrangement=row]) > * {
    --axm-unbounded-direction: row;
  }
  [data-axm=Grid i] {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--axm-grid-cols, 1), minmax(0, 1fr));
    min-inline-size: 0;
    row-gap: max(0px, calc(var( --axm-gap-block, var( --axm-gap, calc(var(--axm-space, 0.5rem) * var(--axm-density, 1)) ) ) - var(--axm-hit-comp, 0px)));
  }
  [data-axm=Grid i][data-axm-columns="1"] {
    --axm-grid-cols: 1;
  }
  [data-axm=Grid i][data-axm-columns="2"] {
    --axm-grid-cols: 2;
  }
  [data-axm=Grid i][data-axm-columns="3"] {
    --axm-grid-cols: 3;
  }
  [data-axm=Grid i][data-axm-columns="4"] {
    --axm-grid-cols: 4;
  }
  [data-axm=Grid i][data-axm-columns="5"] {
    --axm-grid-cols: 5;
  }
  [data-axm=Grid i][data-axm-columns="6"] {
    --axm-grid-cols: 6;
  }
  [data-axm=Grid i][data-axm-columns="7"] {
    --axm-grid-cols: 7;
  }
  [data-axm=Grid i][data-axm-columns="8"] {
    --axm-grid-cols: 8;
  }
  [data-axm=Grid i][data-axm-columns="9"] {
    --axm-grid-cols: 9;
  }
  [data-axm=Grid i][data-axm-columns="10"] {
    --axm-grid-cols: 10;
  }
  [data-axm=Grid i][data-axm-columns="11"] {
    --axm-grid-cols: 11;
  }
  [data-axm=Grid i][data-axm-columns="12"] {
    --axm-grid-cols: 12;
  }
  [data-axm=Grid i][data-axm-columns]:not([data-axm-columns="1"]) {
    row-gap: max(0px, calc(var( --axm-gap-block, var( --axm-gap, calc(var(--axm-space, 0.5rem) * var(--axm-density, 1)) ) ) - var(--axm-hit-comp, 0px)), var( --axm-gap-inline, max( 1em, var(--axm-gap, calc(var(--axm-space, 0.5rem) * var(--axm-density, 1))) ) ));
  }
  :where([data-axm=Grid i]:not([data-axm-attachment=none]):has(> [data-axm-enclosure]), [data-axm=Stack i]:not([data-axm-attachment=none]):has(> [data-axm-enclosure] ~ [data-axm-enclosure])) {
    --axm-gap-block: calc(2 * var(--axm-space, 0.5rem) * var(--axm-density, 1));
    --axm-gap-inline-tier: calc( 2 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm=Grid i][data-axm-attachment=tight]:has(> [data-axm-enclosure]), [data-axm=Stack i][data-axm-attachment=tight]:has(> [data-axm-enclosure] ~ [data-axm-enclosure])) {
    --axm-gap-block: calc(var(--axm-space, 0.5rem) * var(--axm-density, 1));
    --axm-gap-inline-tier: calc( var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm=Grid i][data-axm-attachment=related]:has(> [data-axm-enclosure]), [data-axm=Stack i][data-axm-attachment=related]:has(> [data-axm-enclosure] ~ [data-axm-enclosure])) {
    --axm-gap-block: calc(2 * var(--axm-space, 0.5rem) * var(--axm-density, 1));
    --axm-gap-inline-tier: calc( 2 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  :where([data-axm=Grid i][data-axm-attachment=distinct]:has(> [data-axm-enclosure]), [data-axm=Stack i][data-axm-attachment=distinct]:has(> [data-axm-enclosure] ~ [data-axm-enclosure])) {
    --axm-gap-block: calc(4 * var(--axm-space, 0.5rem) * var(--axm-density, 1));
    --axm-gap-inline-tier: calc( 4 * var(--axm-space, 0.5rem) * var(--axm-density, 1) );
    --axm-gap-inline: var(--axm-gap-inline-tier);
  }
  [data-axm=Cluster i] {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    min-inline-size: 0;
    gap: max(0px, calc(var( --axm-gap-block, var( --axm-gap, calc(0.5 * var(--axm-space, 0.5rem) * var(--axm-density, 1)) ) ) - var(--axm-hit-comp, 0px))) var( --axm-gap-inline, var(--axm-gap, calc(var(--axm-space, 0.5rem) * var(--axm-density, 1))) );
  }
}

/* packages/layout/scroll.css */
@layer axm.layout {
  :where(axiomatic-scroll) {
    display: block;
    min-inline-size: 0;
    overflow-x: auto;
    overflow-y: hidden;
  }
  :where(axiomatic-scroll[axis=block]) {
    overflow-x: hidden;
    overflow-y: auto;
    scrollbar-gutter: stable;
  }
  :where(axiomatic-scroll[axis=both]) {
    overflow: auto;
    scrollbar-gutter: stable;
  }
  :where(axiomatic-scroll[hidden]:not([hidden=until-found i])) {
    display: none;
  }
  :where(axiomatic-scroll, [data-axm=Shelf i]):focus-visible {
    outline: 2px solid var(--color-link, currentColor);
    outline-offset: 2px;
  }
  @media (forced-colors: active) {
    :where(axiomatic-scroll, [data-axm=Shelf i]):focus-visible {
      outline-color: Highlight;
    }
  }
}

/* documentation/components/source/primitives.css */
:where([data-axm=Shelf], [data-axm=Switcher][data-axm-arrangement=row]) > * {
  --axm-unbounded-cue: none;
}
[data-axm-bounded] {
  --axm-unbounded-direction: initial;
  --axm-unbounded-cue: initial;
}
[data-axm-cue="1"] {
  --axm-cue-gap: var(--axm-space, 8px);
}
[data-axm-cue="2"] {
  --axm-cue-gap: calc(2 * var(--axm-space, 8px));
}
[data-axm-cue="3"] {
  --axm-cue-gap: calc(4 * var(--axm-space, 8px));
}
:is([data-axm=Stack], [data-axm=Switcher]) > [data-axm-cue] {
  position: relative;
}
:is([data-axm=Stack], [data-axm=Switcher]) > [data-axm-cue]::before {
  content: "";
  position: absolute;
  inset-inline: 0;
  inset-block-start: calc(var(--axm-cue-gap) / -2);
  border-block-start: 1px solid var(--axm-cue-color, color-mix(in srgb, currentColor 20%, transparent));
}
[data-axm=Switcher] > [data-axm-cue]::before {
  display: var(--axm-unbounded-cue, block);
}
[data-axm=Text],
[data-axm=Heading],
[data-axm=Meta] {
  margin: 0;
  font-size: var(--axm-text-size, 14px);
  line-height: 1.5;
  overflow-wrap: anywhere;
}
[data-axm=Heading] {
  font-size: var(--axm-heading-size, 22px);
  line-height: 1.25;
  font-weight: 650;
  letter-spacing: -0.025em;
  text-wrap: balance;
}
[data-axm=Meta] {
  font-size: var(--axm-meta-size, 12px);
}
[data-axm-mechanical=requirement] {
  inline-size: 0;
  block-size: 0;
  contain: strict;
}
[data-axm-mechanical=requirement] [data-axm=Switcher] {
  flex-direction: row;
  inline-size: max-content;
  min-block-size: 1px;
}
[data-axm-mechanical=requirement] [data-axm=Shelf] {
  overflow: visible;
}
[data-axm-mechanical=requirement] :is([data-axm=Text], [data-axm=Heading], [data-axm=Meta]) {
  white-space: nowrap;
}
`;function xt(n){let e=0;for(let t=n.parentElement;t;t=t.parentElement)e++;return e}function yt(n){return n&&(n.inlineSize>0||n.blockSize>0)?n.inlineSize:void 0}var _="data-axm-arrangement",Ci=1/16;function Ti(n,e){return n<=e+Ci?"row":"column"}var qe=class{trace;#e;#t=new WeakMap;#i=new Map;#a=!1;#r=!1;#d=0;#n;#o;constructor(e){this.#e=new e(t=>this.#p(t))}get size(){return this.#d}register(e){let{switcher:t,slot:i,requirement:r}=e;if(this.#t.has(i)||this.#t.has(r))throw new Error("This Switcher is already registered");let s,o=this.#s(t,i,()=>s),a=this.measure(r,d=>{let c=d.contentBoxSize[0];c&&(s=yt(c),this.#l(o.state))});return()=>{o.stop(),a()}}registerDerived(e){let{switcher:t,slot:i}=e;if(this.#t.has(i))throw new Error("This Switcher is already registered");let r=this.#s(t,i,()=>e.requirement());return{invalidate:()=>this.#l(r.state),unregister:r.stop}}decide(e){let t={active:!0,conclude(){e()}};return{invalidate:()=>this.#l(t),stop:()=>{t.active=!1}}}measure(e,t,i){if(this.#t.has(e))throw new Error("This box is already observed");!this.#r&&this.#i.has(e)&&this.#e.unobserve(e),this.#t.set(e,t);try{this.#e.observe(e,i)}catch(s){throw this.#t.delete(e),this.#c(e),s}let r=!0;return()=>{r&&(r=!1,this.#t.delete(e),this.#c(e))}}#c(e){this.#e.unobserve(e),!this.#r&&this.#i.has(e)&&this.#e.observe(e)}watchSize(e,t){let i=this.#i.get(e);i||(!this.#r&&!this.#t.has(e)&&this.#e.observe(e),this.#i.set(e,i=new Set));let r=()=>t();return i.add(r),()=>{!i.delete(r)||i.size||(this.#i.delete(e),!this.#r&&!this.#t.has(e)&&this.#e.unobserve(e))}}suspendPassive(){if(!(!this.#a||this.#r||!this.#i.size)){for(let[e,t]of this.#i)if(!this.#t.has(e)){this.#r||(this.#r=!0,e.ownerDocument.defaultView.requestAnimationFrame(()=>{this.#r=!1;for(let i of this.#i.keys())this.#t.has(i)||this.#e.observe(i)})),this.#e.unobserve(e);for(let i of t)i()}}}#s(e,t,i){let r=a=>this.publish(()=>e.setAttribute(_,a)),s={active:!0,slot:0,conclude(){let a=i(),d=a===void 0?void 0:Ti(a,s.slot),c=d!==void 0&&e.getAttribute(_)!==d;return c&&r(d),{switcher:e,slot:s.slot,requirement:a,arrangement:d,written:c}}},o=this.measure(t,a=>{let d=a.contentBoxSize[0];d&&(s.slot=d.inlineSize,this.#l(s))});return this.#d++,{state:s,stop:()=>{s.active&&(s.active=!1,o(),this.#d--)}}}publish(e){this.suspendPassive();let t=this.#n,i=this.#o;this.#n=this.#o=void 0;try{e()}finally{this.#n=t,this.#o=i}}#l(e){if(e.active){if(this.#o?.has(e))throw new Error("A decision was invalidated after it concluded in the same pass. Each decision may conclude only once per pass; explicit invalidation does not refresh layout measurements");this.#n?this.#n.add(e):this.#h(new Set([e]))}}#p(e){let t=this.#n=new Set;this.#a=!0;try{let i=!1;for(let r of e){let s=this.#t.get(r.target);s&&(i=!0,s(r)),this.#i.get(r.target)?.forEach(o=>o())}(i||t.size)&&this.#h(t)}finally{this.#a=!1,this.#n=void 0}}#h(e){this.#n=e;let t=this.#o=new Set,i=[];try{for(let r of e){if(!r.active)continue;t.add(r);let s=r.conclude();s&&i.push(s)}}finally{this.#n=this.#o=void 0}this.trace?.(i)}},wt=new WeakMap;function ke(n){let e=wt.get(n);if(!e){let t=n.defaultView;if(!t)throw new Error("Switchers need a document with a window");e=new qe(t.ResizeObserver),wt.set(n,e)}return e}var Ne=new WeakMap,Ue=new WeakMap;function Mi(n){let e=n.defaultView,t=new Set,i=new Set,r;function s(){r=void 0;let c=new Map,h=Array.from(i,l=>({port:l,depth:xt(l.element)}));i.clear(),h.sort((l,p)=>p.depth-l.depth);for(let{port:l}of h)l.read(c);for(let{port:l}of h){let p=c.get(l.element);p!==void 0&&t.has(l)&&l.write(p)}}function o(c){!t.has(c)||i.has(c)||(i.add(c),r??=e.requestAnimationFrame(s))}function a(){for(let c of t)o(c)}let d=n.fonts;return d&&(d.addEventListener("loadingdone",a),d.addEventListener("loadingerror",a),d.ready?.then(a)),{add(c){t.add(c),o(c)},invalidate:o,remove(c){t.delete(c),i.delete(c),!i.size&&r!==void 0&&(e.cancelAnimationFrame(r),r=void 0),!t.size&&(d&&(d.removeEventListener("loadingdone",a),d.removeEventListener("loadingerror",a)),Ue.delete(n))}}}function Li(n){let e=n.ownerDocument,t=ke(e),i=Ue.get(e)??Mi(e);Ue.set(e,i);let r=new Map,s=!0,o=!1,a=!1;function d(){i.invalidate(g)}function c(){let u=new Set([n]);for(let f of n.querySelectorAll(":scope > *, table, img, video, canvas, svg"))f.closest("[data-axm-mechanical]")||u.add(f);for(let[f,x]of r)u.has(f)||(x(),r.delete(f));for(let f of u)r.has(f)||r.set(f,t.watchSize(f,d));s=!1}function h(u){for(let f of u)f.target===n&&f.attributeName==="tabindex"&&o&&(o=!1,a=!0),f.type==="childList"&&(s=!0),d()}let l=new e.defaultView.MutationObserver(h);l.observe(n,{subtree:!0,attributes:!0,childList:!0,characterData:!0,attributeFilter:["tabindex","href","disabled","hidden","inert","type","contenteditable","controls","open","class","style","aria-hidden","popover","axis","dir","data-axm-arrangement","data-axm-columns","data-axm-pairs-layout","data-axm-inline-state","data-axm-inline-active","data-axm-attachment"]}),n.addEventListener("load",d,!0),n.addEventListener("toggle",d,!0),n.addEventListener("blur",d),n.addEventListener("focusout",d);function p(){return h(l.takeRecords()),a||!o&&n.hasAttribute("tabindex")}let g={element:n,references:0,invalidate:d,read(u){if(p()){for(let f of r.values())f();r.clear(),s=!0;return}s&&c(),u.set(n,mt(n,u))},write(u){if(p())return;let f=n.getRootNode(),x=u?"0":o&&f.activeElement===n?"-1":null;n.getAttribute("tabindex")!==x&&(o=x!==null,x===null?n.removeAttribute("tabindex"):n.setAttribute("tabindex",x),h(l.takeRecords().slice(1)))},release(){p(),l.disconnect(),n.removeEventListener("load",d,!0),n.removeEventListener("toggle",d,!0),n.removeEventListener("blur",d),n.removeEventListener("focusout",d);for(let u of r.values())u();i.remove(g),o&&n.removeAttribute("tabindex")}};return i.add(g),g}function kt(n){let e=n.ownerDocument.defaultView;if(!e?.MutationObserver||!e.ResizeObserver)return{refresh(){},dispose(){}};let t=Ne.get(n);t||Ne.set(n,t=Li(n)),t.references++;let i=!1;return{refresh(){i||t.invalidate()},dispose(){i||(i=!0,!--t.references&&(Ne.delete(n),t.release()))}}}function Et(n){if(!("children"in n))return{level:0,cue:!1,children:[]};let e=n.children.map(Et),t=Math.max(0,...e.map(i=>i.level));return{level:Math.min(3,t+1),cue:t>=3,children:e}}function Ai(n,e=globalThis.document){let t=[],i=[];function r(d,c){let h="children"in d,l=e.createElement(h?"div":d.kind==="Heading"?"h3":"p");return l.setAttribute("data-axm",d.kind),h?l.setAttribute("data-axm-level",`${c.level}`):l.textContent=d.text,l}function s(d,c){let h=e.createElement("div");return h.setAttribute("data-axm-mechanical",d),h.setAttribute("aria-hidden","true"),h.setAttribute("inert",""),h.append(c),h}function o(d,c,h,l){let p=r(d,c);if(p.setAttribute("data-kind",d.kind),p.setAttribute("data-path",h),!("children"in d))return p.setAttribute("class","leaf"),{real:p,copy:l?r(d,c):void 0};p.setAttribute("class","node"),d.kind==="Shelf"&&i.push(p);let g=d.kind==="Switcher",u=l||g?r(d,c):void 0,f=g?e.createElement("div"):void 0;return f&&u&&t.push({switcher:p,slot:f,requirement:u}),d.children.forEach((x,K)=>{let me=o(x,c.children[K],`${h}.${K}`,u!==void 0);c.cue&&K>0&&me.real.setAttribute("data-axm-cue",`${c.level}`),p.append(me.real),me.copy&&u?.append(me.copy)}),f&&u&&(p.append(s("slot",f)),l||p.append(s("requirement",u))),{real:p,copy:l?u:void 0}}let{real:a}=o(n,Et(n),"0",!1);return{element:a,switchers:t,shelves:i}}function X(n,e,t=ke(n.ownerDocument)){let i,r=[];function s(o,a){let d=Ai(o,n.ownerDocument);for(let c of r)c();r=[...d.switchers.map(c=>t.register(c)),...d.shelves.map(c=>kt(c).dispose)],a(d.element),i=d}return s(e,o=>n.append(o)),{get element(){return i.element},get switchers(){return i.switchers},update(o){s(o,a=>i.element.replaceWith(a))},dispose(){for(let o of r)o();r=[],i.element.remove()}}}function m(n,e){let t=e.split(".");if(t.shift()!=="0")return;let i=n;for(let r of t){if(!/^(0|[1-9]\d*)$/.test(r)||!("children"in i))return;let s=i.children[Number(r)];if(!s)return;i=s}return i}function b(n){return n.slice(0,n.lastIndexOf("."))}function w(n,e,t){if(e==="0")return t;let i=b(e),r=m(n,i);if(!r||!("children"in r))throw new Error("Missing composition parent");let s=[...r.children];return s[Number(e.split(".").at(-1))]=t,w(n,i,{...r,children:s})}function E(n,e){if(!e.length||new Set(e).size!==e.length)return!1;let t=b(e[0]);if(!t||e.some(r=>b(r)!==t||!m(n,r)))return!1;let i=e.map(r=>Number(r.split(".").at(-1))).sort((r,s)=>r-s);return i.every((r,s)=>s===0||r===i[s-1]+1)}function I(n,e){if(e.length<2)return"Select two or more neighboring members.";if(new Set(e).size!==e.length)return"Select each member once.";let t=b(e[0]);if(!t||e.some(s=>b(s)!==t||!m(n,s)))return"Choose members of the same group.";let i=m(n,t);if(!i||!("children"in i))return"Choose members of the same group.";let r=e.map(s=>Number(s.split(".").at(-1))).sort((s,o)=>s-o);if(r.some((s,o)=>o>0&&s!==r[o-1]+1))return"Select neighboring members, with none skipped.";if(r.length===i.children.length)return"These are already all the members of one group. Leave a neighbor outside the new group."}function St(n,e){let t=I(n,e);if(t)throw new Error(t);let i=b(e[0]),r=m(n,i);if(!("children"in r))throw new Error("Expected group");let s=Math.min(...e.map(a=>Number(a.split(".").at(-1)))),o=[...r.children];return o.splice(s,e.length,v(...o.slice(s,s+e.length))),w(n,i,{...r,children:o})}function Ee(n,e){let t=m(n,e),i=b(e),r=m(n,i);if(!i||!t||!("children"in t)||!r||!("children"in r))throw new Error("Select an inner group to ungroup.");let s=[...r.children];return s.splice(Number(e.split(".").at(-1)),1,...t.children),w(n,i,{...r,children:s})}function Ct(n,e){let t=100;function i(o,a){if(--t<0||a>12||!o||typeof o!="object")return;let d=o;if(d.kind==="Stack"&&Array.isArray(d.children)&&d.children.length>=2){let c=d.children.map(h=>i(h,a+1));return c.some(h=>!h)?void 0:v(...c)}if(["Text","Heading","Meta"].includes(String(d.kind))&&typeof d.text=="string")return{kind:d.kind,text:d.text}}function r(o){return"children"in o?o.children.flatMap(r):[JSON.stringify([o.kind,o.text])]}let s=i(n,0);return s&&s.kind==="Stack"&&JSON.stringify(r(s))===JSON.stringify(r(e))?s:void 0}var A=["Stack","Shelf","Switcher"];function S(n){return A.some(e=>e===n)}var ae={Stack:"A Stack keeps its members in one column at any width.",Shelf:"A Shelf keeps its members in one row, and scrolls when the row needs more room.",Switcher:"A Switcher uses one row when all its members fit, and one column when they do not."};function P(n,e){let[t,...i]=e;if(t===void 0||i.length)return;let r=m(n,t);return r&&"children"in r?{path:t,group:r}:void 0}function Se(n,e,t){let i=P(n,[e]);if(!i)throw new Error("Select a group to change its arrangement.");return i.group.kind===t?n:w(n,e,{kind:t,children:i.group.children})}function Tt(n,e){let t=[];function i(r,s,o){return!("children"in r)||!("children"in s)?!("children"in r)&&!("children"in s)&&r.kind===s.kind&&r.text===s.text:r.children.length!==s.children.length?!1:(r.kind!==s.kind&&t.push(o),r.children.every((a,d)=>i(a,s.children[d],`${o}.${d}`)))}return i(n,e,"0")?t:[]}function Mt(n,e){function t(i,r){if(!i||typeof i!="object")return;let s=i;if(!("children"in r))return s.kind===r.kind&&s.text===r.text?r:void 0;if(!S(s.kind)||!Array.isArray(s.children)||s.children.length!==r.children.length)return;let o=[];for(let[a,d]of r.children.entries()){let c=t(s.children[a],d);if(!c)return;o.push(c)}return{kind:s.kind,children:o}}return t(n,e)}var zi=100,$i=12;function Lt(n){return"children"in n?n.children.flatMap(Lt):[n]}function At(n,e){let t=Lt(e),i=0,r=0;function s(a,d){if(++r>zi||d>$i||!a||typeof a!="object")return;let c=a;if(!S(c.kind)){let l=t[i];return!l||c.kind!==l.kind||c.text!==l.text?void 0:(i++,l)}if(!Array.isArray(c.children)||c.children.length<2)return;let h=[];for(let l of c.children){let p=s(l,d+1);if(!p)return;h.push(p)}return{kind:c.kind,children:h}}let o=s(n,0);return o&&"children"in o&&i===t.length?o:void 0}function O(n,e){let[t,...i]=e;if(t===void 0)return{selected:"nothing"};if(!i.length){let s=P(n,e);return s?{selected:"group",...s,canUngroup:t!=="0"}:m(n,t)?{selected:"content",path:t}:{selected:"nothing"}}if(!E(n,e))return{selected:"nothing"};let r=s=>Number(s.split(".").at(-1));return{selected:"members",paths:[...e].sort((s,o)=>r(s)-r(o)),parent:b(t),canGroup:!I(n,e)}}function Z(n,e,t){if(!m(n,t))return e;if(e.includes(t)){let r=e.filter(s=>s!==t);return r.length>1&&!E(n,r)?[r[0]]:r}let i=[...e,t];return e.length&&E(n,i)?i:[t]}function de(n,e){return!Array.isArray(n)||!n.every(t=>typeof t=="string")?[]:O(e,n).selected==="nothing"?[]:n}var Ce=`/* Generated from reader-compatible Shiki GitHub themes. */
.token.primitive{--shiki-light:#6F42C1;--shiki-dark:#B392F0}
.token.string{--shiki-light:#032F62;--shiki-dark:#9ECBFF}
`;var Te=["Text","Heading","Meta"];function Me(n){return Te.some(e=>e===n)}var Q={nodes:200,ancestors:12,history:50},$t="New text",Le=n=>Number(n.slice(n.lastIndexOf(".")+1)),Ri=n=>n.split(".").length-1;function Ht(n){return"children"in n?n.children.reduce((e,t)=>e+Ht(t),1):1}function Rt(n){return Ht(n)<Q.nodes}function Dt(n){return"children"in n?Math.max(0,...n.children.map(e=>Dt(e)+1)):0}function ce(n,e){return Ri(n)+1+Math.max(0,...e.map(Dt))<=Q.ancestors}function le(n,e){let t=m(n,e);if(!t||!("children"in t))throw new Error("Expected a group");return t}function q(n){let e=0;function t(r,s){if(++e>Q.nodes||s>Q.ancestors||!r||typeof r!="object")return;let o=r;if(S(o.kind)){if(!Array.isArray(o.children))return;let a=[];for(let d of o.children){let c=t(d,s+1);if(!c)return;a.push(c)}return{kind:o.kind,children:a}}return Me(o.kind)&&typeof o.text=="string"?{kind:o.kind,text:o.text}:void 0}let i=t(n,0);return i&&"children"in i?i:void 0}function zt(n){if(!n||typeof n!="object")return;let e=n,t=q(e.model);return t&&{model:t,chosen:de(e.chosen,t)}}function Ae(n){let e=zt(n);if(!e)return;let t=n.undo,i=(Array.isArray(t)?t:[]).slice(-Q.history).flatMap(r=>zt(r)??[]);return{...e,undo:i}}function N(n){return{model:n,chosen:[],undo:[]}}function Wt(n,e){return[...n.undo,e].slice(-Q.history)}function It(n,e,t){return{model:e,chosen:t,undo:Wt(n,{model:n.model,chosen:n.chosen})}}function Pt(n){let e=n.undo.at(-1);return e&&{...e,undo:n.undo.slice(0,-1)}}function Be(n,e){let t=O(n,e),i=Rt(n),r=!1,s=u=>(u||(r=!0),u),o=t.selected==="group"||t.selected==="content"?t.path:void 0,a=t.selected==="members"?t.paths:o!==void 0&&o!=="0"?[o]:void 0,d=t.selected==="group"?t:t.selected==="nothing"?{path:"0",group:le(n,"0")}:void 0,c=o===void 0?void 0:m(n,o),h=o!==void 0&&c&&!("children"in c)?{path:o,content:c}:void 0,l=d&&s(i&&ce(d.path,[{kind:"Text",text:$t}]))?{parent:d.path,index:d.group.children.length,group:d.group}:void 0,p=a&&s(i)?{parent:b(a[0]),index:Le(a.at(-1))+1}:void 0,g=a&&s(i&&ce(b(a[0]),[{kind:"Stack",children:a.map(u=>m(n,u))}]))?a:void 0;return{text:h,arrange:t.selected==="group"?{path:t.path,group:t.group}:void 0,inside:l,after:p,wrap:g,release:t.selected==="group"&&t.canUngroup?t.path:void 0,remove:o!==void 0&&o!=="0"?o:void 0,full:r}}function Di(n,e,t){let i=m(n,e);if(!i||"children"in i)throw new Error("Select one text to edit it.");return i.text===t?n:w(n,e,{kind:i.kind,text:t})}function Ot(n,e,t){if(!Me(t))throw new Error("Choose Text, Heading or Meta.");let i=m(n,e);if(!i||"children"in i)throw new Error("Select one text to change its role.");return i.kind===t?n:w(n,e,{kind:t,text:i.text})}function qt(n,e,t){let i=le(n,e.parent);if(!Number.isInteger(e.index)||e.index<0||e.index>i.children.length)throw new Error("A new member needs a position in its group.");if(!Rt(n))throw new Error("This working copy has no room for another member.");if(!ce(e.parent,[t]))throw new Error("That group is nested too deeply to hold a new member.");let r=[...i.children];return r.splice(e.index,0,t),{tree:w(n,e.parent,{kind:i.kind,children:r}),chosen:[`${e.parent}.${e.index}`]}}function Fe(n,e,t=$t){return qt(n,e,{kind:"Text",text:t})}function Ge(n,e,t){if(!S(t))throw new Error("Choose Stack, Shelf or Switcher.");return qt(n,e,{kind:t,children:[]})}function Nt(n){return{tree:n.kind==="Stack"&&"children"in n&&!n.children.length?n:{kind:"Stack",children:[]},chosen:["0"]}}function Ut(n,e){let t=b(e);if(!t||!m(n,e))throw new Error("Select a member to remove it.");let i=le(n,t),r=Le(e),s=i.children.filter((a,d)=>d!==r),o=Math.min(r,s.length-1);return{tree:w(n,t,{kind:i.kind,children:s}),chosen:[o<0?t:`${t}.${o}`]}}function Bt(n,e){if(!E(n,e))throw new Error("Select neighboring members of one group.");let t=b(e[0]),i=le(n,t),r=Math.min(...e.map(Le)),s=[...i.children];return s.splice(r,e.length,{kind:"Stack",children:s.slice(r,r+e.length)}),{tree:w(n,t,{kind:i.kind,children:s}),chosen:[`${t}.${r}`]}}function Ft(n,e){let t=b(e);if(!t)throw new Error("Select an inner group to ungroup.");let{children:i}=le(n,e),r=Le(e);return{tree:Ee(n,e),chosen:i.length?i.map((s,o)=>`${t}.${r+o}`):[t]}}function Gt(n,e){let t=m(n.model,e);if(!t||"children"in t)throw new Error("Select one text to edit it.");return{path:e,before:{model:n.model,chosen:n.chosen}}}function jt(n,e,t){return{...n,model:Di(n.model,e.path,t)}}function ze(n,e){let t=i=>{let r=m(i,e.path);return r&&!("children"in r)?r.text:void 0};return t(n.model)===t(e.before.model)?n:{...n,undo:Wt(n,e.before)}}function Kt(n,e){return{...e.before,undo:n.undo}}var Yt=1,Vt=16384,Jt=Math.floor(Vt*3/4),$=class extends Error{problem;constructor(e,t){super(t),this.name="SnapshotError",this.problem=e}},Wi=/^[A-Za-z0-9_-]+$/;function _t(n){let e="";for(let t of n)e+=String.fromCharCode(t);return btoa(e).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"")}function Ii(n){if(!Wi.test(n)||n.length%4===1)return;let e=atob(n.replaceAll("-","+").replaceAll("_","/")),t=Uint8Array.from(e,i=>i.charCodeAt(0));return _t(t)===n?t:void 0}function $e(n){let e=q(n);if(!e)throw new $("not-a-composition","Only a composition can be shared as a link.");let t=()=>new $("too-large","This composition is too large to share as a link. Shorten its wording or remove some of its content, then try again."),i=JSON.stringify({version:Yt,composition:e});if(i.length>Jt)throw t();let r=new TextEncoder().encode(i);if(r.length>Jt)throw t();return _t(r)}function Xt(n){let e=()=>new $("malformed","This link is damaged or incomplete, so its composition cannot be opened. Ask for the link again.");if(typeof n!="string")throw e();if(n.length>Vt)throw new $("too-large","This link is longer than a snapshot can be, so it was not opened.");let t=Ii(n);if(!t)throw e();let i;try{i=JSON.parse(new TextDecoder("utf-8",{fatal:!0,ignoreBOM:!0}).decode(t))}catch{throw e()}if(!i||typeof i!="object"||Array.isArray(i))throw e();let r=i;if(r.version!==Yt)throw new $("unsupported-version","This link uses a snapshot format this playground cannot read. It may have been made by a newer version.");let s=q(r.composition);if(!s)throw new $("not-a-composition","This link does not hold a composition this playground can open.");return s}function He(n,e){let t=new URL("../playground/index.html",import.meta.url);return n&&e&&(t.hash=`${n}=${e}`),t}var Zt=`/* Compose your own: one working copy, shown in two real slots.

   The editor has two faces. Rules up to "The workbench" style the strip a
   lesson teaches and what both faces share: the previews, the empty marker
   and the cues of a move. The workbench's own rules all begin \`.workbench\`. */
.editor-panel {
  display: contents;
}
.bar [hidden] {
  display: none;
}
.starter[hidden],
.workspace[hidden] {
  display: none;
}
.starter {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 16px;
}
.start-action {
  padding: 8px 14px;
  border: 1px solid var(--ink);
  border-radius: 4px;
  color: var(--ink);
  font-weight: 600;
}
.start-blank {
  color: var(--ink);
  padding: 8px 4px;
}
.starter-note {
  color: var(--quiet);
  font-size: 12px;
}

/* Each preview is a host of its own size. These are demonstration slots:
   ordinary CSS sizes them, and the composition inside responds to the space
   it is given. Side by side when the page has room, one above the other
   when it does not; neither can be wider than the page. */
.previews {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px 24px;
}
.preview {
  min-inline-size: 0;
  max-inline-size: 100%;
}
.preview[data-preview="wide"] {
  flex: 1 1 560px;
}
.preview[data-preview="rail"] {
  flex: 0 1 260px;
}
.preview[data-preview="rail"] .stage {
  padding-inline-end: 0;
}
.preview[data-preview="rail"] .viewport {
  inline-size: 260px;
}
.preview-label {
  padding: 4px 0;
}
/* One readout for each view: the selected item, or its Switchers' result.
   Two lines are reserved so a selection does not move the controls below. */
.preview .caption {
  min-block-size: 2lh;
}
.preview .caption:has(.selection:not(:empty)) .note {
  display: none;
}

/* A group with no members, or a text with no characters, renders nothing.
   An outline marks its place. It adds no size to the layout and no extent to
   a scrolling Shelf; the declaration is where such a node is selected. */
.rendered :is(.node, .leaf)[data-empty="true"] {
  outline: 1px dotted color-mix(in srgb, var(--ink) 60%, transparent);
  outline-offset: 4px;
}
.rendered
  :is(.node, .leaf)[data-empty="true"]:is(
    [data-chosen="true"],
    [data-inspected="true"]
  ) {
  outline: 1.5px solid var(--ink);
  outline-offset: 4px;
}

/* The text of the one selected fact. It sits outside the previews, which are
   replaced as it changes. */
.working .text-edit {
  flex-basis: 100%;
  flex-wrap: nowrap;
  margin-block-start: 0;
}
.working .text-edit input {
  min-inline-size: 0;
}
.working .text-edit input:disabled {
  opacity: 0.55;
}
.creation {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px 20px;
  flex-basis: 100%;
}
.creation label {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
}
.creation select {
  font: inherit;
  color: var(--ink);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 4px 6px;
}
.creation select:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
@media (pointer: coarse) {
  .creation select,
  .starter button {
    min-block-size: 44px;
  }
}

/* Keep editing beside the visible part of a tall comparison. Sticky remains
   bounded by this workspace and releases at the strip's normal position.
   Short windows retain ordinary flow so the controls cannot cover the view.
   This query sizes teaching chrome; primitives still adapt intrinsically. */
@media (min-height: 40rem) and (pointer: fine),
  (min-height: 56rem) and (pointer: coarse) {
  .working {
    position: sticky;
    inset-block-end: 0;
    z-index: 2;
    margin-block-end: 0;
    padding-block: 10px 14px;
    border-block-start: 1px solid var(--line);
    background: var(--paper);
    max-block-size: 40dvh;
    overflow: auto;
  }
  /* Native keyboard scrolling reserves the strip's maximum footprint.
     Mouse selection keeps its position; no rectangle tracking is needed.
     The workbench has no strip over its previews. */
  :host(:not([standalone])) .rendered .node[tabindex="0"]:focus-visible {
    scroll-margin-block-end: 42dvh;
  }
}
.working .inside-action,
.working .after-action {
  color: var(--ink);
  font-weight: 600;
}
/* Their wording follows the selection; reserve room so neighbors stay put. */
.working .inside-action {
  min-inline-size: 10em;
  text-align: start;
}
.working .after-action {
  min-inline-size: 8em;
  text-align: start;
}
@media (forced-colors: active) {
  .rendered :is(.node, .leaf)[data-empty="true"] {
    outline: 1px dotted GrayText;
    outline-offset: 4px;
  }
  .rendered
    :is(.node, .leaf)[data-empty="true"]:is(
      [data-chosen="true"],
      [data-inspected="true"]
    ) {
    outline: 2px solid Highlight;
    outline-offset: 4px;
  }
  .start-action {
    border-color: ButtonText;
  }
}

/* Move keeps the authored selection while choosing a separate destination.
   Both are painted on existing boxes; no measured overlay participates. */
/* Every moving member has its own solid edge, including a run and forced
   colors. Inset edges survive native clipping inside a scrolling Shelf. */
.workspace[data-moving]
  .rendered
  :is(.node, .leaf)[data-chosen="true"]:not([data-empty="true"]) {
  outline: 1.5px solid var(--ink);
  outline-offset: -1.5px;
}
.rendered :is(.node, .leaf)[data-destination] {
  outline: 2px dashed var(--ink);
  outline-offset: -2px;
}
/* A destination underline coexists with the ordinary solid focus ring. */
.code-name[data-destination] {
  text-decoration: underline dashed;
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}
/* While a move's destination is being chosen, its controls stand in for
   the others. */
.workspace[data-moving]
  .working
  > :is(.text-edit, .arrangement, .creation, .composition-actions, .history),
.workspace[data-moving] .inspector-body {
  display: none;
}
.move-controls {
  display: flex;
  flex-wrap: wrap;
  flex-basis: 100%;
  gap: 6px 16px;
}
.move-source,
.move-destination {
  flex-basis: 100%;
  overflow-wrap: anywhere;
}
.move-source {
  font-weight: 600;
}
.move-destination {
  color: var(--quiet);
}
.move-placements {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 20px;
}
.move-placements button:not(.cancel-move):enabled,
.move-action:enabled {
  color: var(--ink);
  font-weight: 600;
}
.move-placements .cancel-move {
  margin-inline-start: 12px;
}
@media (forced-colors: active) {
  .workspace[data-moving] .rendered :is(.node, .leaf)[data-chosen="true"] {
    outline-color: Highlight;
  }
  .rendered :is(.node, .leaf)[data-destination] {
    outline-color: CanvasText;
  }
  .code-name[data-destination] {
    text-decoration-color: CanvasText;
  }
}

/* Empty groups have no area to paint inside; mark their native zero-sized
   box, with a stronger dash than the idle dotted placeholder. Code remains
   their complete selector. */
.rendered :is(.node, .leaf)[data-empty="true"][data-destination] {
  outline: 2px dashed var(--ink);
  outline-offset: 4px;
}
@media (forced-colors: active) {
  .code-name[data-chosen="true"] {
    text-decoration: underline solid;
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
  }
  .code-name[data-destination] {
    text-decoration-style: dashed;
  }
  .rendered :is(.node, .leaf)[data-empty="true"][data-destination] {
    outline-color: CanvasText;
  }
}

/* Scrollable Shelves are keyboard stops. Their native focus ring takes
   precedence while focused; the code cue and destination label remain. */
.rendered .node[data-destination]:focus-visible,
.workspace[data-moving] .rendered .node[data-chosen="true"]:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
@media (forced-colors: active) {
  .rendered .node[data-destination]:focus-visible,
  .workspace[data-moving] .rendered .node[data-chosen="true"]:focus-visible {
    outline-color: Highlight;
  }
}

/* ------------------------------------------------------------------------
   The workbench: the editor on its own page.

   The result is on top, in its two real slots. Below it the hierarchy sits
   beside an inspector for whatever is selected there. Nothing here sizes a
   composition: these rules lay out editing chrome, and the previews remain
   hosts that ordinary CSS sizes.

   Type is sized on the chrome and never on an ancestor of the previews: the
   separation between a row's members follows the font size it inherits.
   ------------------------------------------------------------------------ */
:host([standalone]) {
  margin: 0;
}
.workbench {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
}
.workbench [hidden] {
  display: none !important;
}
.workbench h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.4;
}
/* The chrome's own buttons. Names in the hierarchy have their own rules. */
.workbench
  :where(.document-actions, .hierarchy-head, .view-choice, .inspector)
  button {
  padding: 6px 0;
  color: var(--ink);
}
.workbench
  :where(.document-actions, .hierarchy-head, .view-choice, .inspector)
  button:disabled {
  color: var(--quiet);
  opacity: 0.6;
  cursor: default;
}

/* The result, and what acts on the whole composition. */
.workbench .results {
  min-inline-size: 0;
}
.workbench .results-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px 24px;
  margin-block-end: 12px;
  font-size: 12px;
}
.workbench .results-hint {
  margin-block-start: 2px;
  color: var(--quiet);
  line-height: 1.5;
}
.workbench .document-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 20px;
}
.workbench .result-views:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}
/* A tall result scrolls within about half the window, so the editor below
   stays in reach while it changes. The box has no height of its own: a short
   result leaves no empty canvas. The gutter is reserved so that a scrollbar
   appearing cannot change the space the previews are offered. Short windows
   keep ordinary flow. This query sizes editing chrome only. */
@media (min-height: 40rem) {
  .workbench .result-views {
    max-block-size: 55dvh;
    /* Room for a focus ring at the box's edges, which now clip. */
    padding-block: 4px;
    overflow: hidden auto;
    scrollbar-gutter: stable;
  }
}
/* The card is as wide as it was asked to be, with the rail beside it. This
   independent box says how wide the card may become; the 24px is the room
   the card's stage keeps for its grip. */
.workbench .preview-limit {
  position: relative;
  inline-size: calc(100% - 24px);
  block-size: 0;
}
.workbench .previews {
  gap: 16px 24px;
}
.workbench .preview[data-preview="wide"] {
  flex: 0 1 auto;
}
.workbench .empty-hint {
  margin-block-start: 8px;
  color: var(--quiet);
  font-size: 12px;
}
/* The inspector names the selection, so each view keeps reporting what its
   Switchers did. Showing structure brings the selected group's measured
   readout back in its place. */
.workbench
  .preview:not(:has(.rendered[data-structure="true"]))
  .caption
  .selection {
  display: none;
}
.workbench
  .preview:not(:has(.rendered[data-structure="true"]))
  .caption
  .note:not(:empty) {
  display: inline;
}
/* A selected box has a wash and a flat inset edge, one for each member of a
   run. The edge is the cue that remains where colors are forced. It yields
   to the empty marker, a move's destination and keyboard focus. */
.workbench :where(.rendered) :where(.node, .leaf)[data-chosen="true"] {
  outline: 1.5px solid var(--ink);
  outline-offset: -1.5px;
}

/* The hierarchy beside the inspector. */
.workbench .editing {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: start;
  padding-block-start: 18px;
  border-block-start: 1px solid var(--line);
  font-size: 13px;
}
.workbench .hierarchy {
  min-inline-size: 0;
  padding-inline-end: 24px;
}
.workbench .inspector {
  min-inline-size: 0;
  padding-inline-start: 24px;
  border-inline-start: 1px solid var(--line);
}
.workbench .hierarchy-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 16px;
}
.workbench .view-choice {
  display: flex;
  gap: 16px;
  margin-block-end: 6px;
}
.workbench :is(.hierarchy-head, .view-choice) button {
  font-size: 12px;
}
.workbench .view-choice button {
  color: var(--quiet);
}
/* A choice that is on is underlined, as a link in use would be. */
.workbench :is(.view-choice button, .several)[aria-pressed="true"] {
  color: var(--ink);
  text-decoration: underline;
  text-decoration-thickness: 1.5px;
  text-underline-offset: 5px;
}
.workbench .select-help {
  margin-block-end: 8px;
  color: var(--quiet);
  font-size: 12px;
  line-height: 1.5;
}
/* A long composition scrolls in its list. */
.workbench :is(.outline, .source) {
  max-block-size: min(24rem, 50dvh);
  overflow: auto;
}
.workbench pre {
  margin: 0;
  padding: 4px 8px;
  border-radius: 0;
  background: none;
}

/* The inspector: what is selected, then what can be done with it. */
.workbench .selection-context {
  margin-block-end: 14px;
}
.workbench .inspector .parent {
  display: block;
  padding: 0 0 4px;
  font-size: 12px;
}
.workbench .inspector .selected-title {
  display: inline;
  font-size: 17px;
}
.workbench .selected-detail {
  margin-inline-start: 8px;
  color: var(--quiet);
  font-size: 12px;
}
.workbench .wording {
  display: grid;
  gap: 6px;
  color: var(--quiet);
  font-size: 12px;
}
.workbench .wording input {
  inline-size: 100%;
  min-inline-size: 0;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 3px;
  background: var(--paper);
  color: var(--color-text, #26332c);
  font-size: 14px;
}
.workbench .choice {
  min-inline-size: 0;
  margin: 16px 0 0;
  padding: 0;
  border: 0;
}
.workbench .choice legend {
  margin-block-end: 4px;
  padding: 0;
  color: var(--quiet);
  font-size: 12px;
}
.workbench .choice label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-inline-end: 16px;
  padding-block: 4px;
  cursor: pointer;
}
.workbench .group-arrangement label {
  display: flex;
  margin-inline-end: 0;
}
.workbench .choice input {
  inline-size: 1em;
  block-size: 1em;
  margin: 0;
  accent-color: var(--ink);
}
.workbench .choice small {
  margin-inline-start: 4px;
  color: var(--quiet);
  font-size: 0.75rem;
}
.workbench .choice p {
  margin-block-start: 6px;
  color: var(--quiet);
  font-size: 12px;
  line-height: 1.5;
}
.workbench .add-area {
  margin-block-start: 18px;
  padding-block-start: 14px;
  border-block-start: 1px solid var(--line);
}
.workbench .insertion-context {
  color: var(--quiet);
  font-size: 12px;
}
.workbench .inspector .place-toggle {
  margin-inline-start: 12px;
  padding: 0;
  font-size: 12px;
}
.workbench .add-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 16px;
  margin-block-start: 8px;
}
.workbench .add-groups {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 14px;
  color: var(--quiet);
  font-size: 12px;
}
.workbench .selection-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 20px;
  margin-block-start: 12px;
  font-size: 12px;
}
/* An action that does not apply to the selection is not shown. */
.workbench .selection-actions button:disabled {
  display: none;
}
.workbench .inspector .move-action {
  font-weight: 400;
}
.workbench .inspector .remove-action {
  margin-inline-start: auto;
  color: var(--quiet);
}
/* The one action a selection most invites: adding to it, or grouping a run. */
.workbench .inspector .add-text,
.workbench .inspector[data-multiple] .group-action {
  padding: 6px 12px;
  border-radius: 3px;
  background: var(--ink);
  color: var(--paper);
  font-weight: 600;
}
.workbench .inspector .add-text:disabled,
.workbench .inspector[data-multiple] .add-text {
  padding: 6px 0;
  background: none;
  color: var(--ink);
  font-weight: 400;
}
.workbench .inspector .add-text:disabled {
  color: var(--quiet);
}
.workbench .move-source {
  font-size: 15px;
}
.workbench .author-status {
  display: block;
  min-block-size: 1lh;
  margin-block-start: 14px;
  color: var(--quiet);
  font-size: 12px;
  line-height: 1.5;
}

@media (width < 44rem) {
  .workbench .editing {
    grid-template-columns: minmax(0, 1fr);
  }
  .workbench .hierarchy {
    padding-inline-end: 0;
  }
  .workbench .inspector {
    margin-block-start: 16px;
    padding: 16px 0 0;
    border-inline-start: 0;
    border-block-start: 1px solid var(--line);
  }
  .workbench :is(.outline, .source) {
    max-block-size: 14rem;
  }
}
@media (pointer: coarse) {
  .workbench
    :where(.document-actions, .hierarchy-head, .view-choice, .inspector)
    button,
  .workbench .choice label,
  .workbench .wording input {
    min-block-size: 44px;
  }
}
@media (forced-colors: active) {
  /* Stronger than the edge every box gets while structure is shown, and
     still behind the empty marker, a destination and keyboard focus. */
  .workbench
    .rendered
    :is(.node, .leaf)[data-chosen="true"]:not(
      [data-empty],
      [data-destination],
      :focus-visible
    ) {
    outline: 2px solid Highlight;
    outline-offset: -2px;
  }
  .workbench .inspector:not([data-multiple]) .add-text:enabled,
  .workbench .inspector[data-multiple] .group-action {
    border: 1px solid ButtonText;
  }
}
`;var Qt=`/* The composition as an outline. Rows are flat and square: a selected row
   has a wash and stronger words, a move's destination a dashed underline,
   and keyboard focus the ring. Each survives without color. */
.outline ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.outline-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  inline-size: 100%;
  padding-block: 6px;
  /* Script states how deeply a node is nested; this gives it a length. */
  padding-inline: calc(8px + var(--depth, 0) * 16px) 8px;
  border-radius: 0;
  color: inherit;
  font-size: 13px;
  text-align: start;
}
.row-kind {
  flex: none;
  color: var(--quiet);
  font-size: 11px;
}
.row-label {
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.outline-row[data-empty] .row-label {
  color: var(--quiet);
}
/* Says in words what a row is during a move: "moving" or "destination". */
.row-state {
  flex: none;
  margin-inline-start: auto;
  color: var(--ink);
  font-size: 11px;
}
.row-state:empty {
  display: none;
}
.outline-row:hover,
.outline-row[data-inspected] {
  background: color-mix(in srgb, var(--ink) 5%, transparent);
}
.outline-row[data-chosen="true"] {
  background: color-mix(in srgb, var(--ink) 11%, transparent);
}
.outline-row[data-chosen="true"] .row-label {
  color: var(--ink);
  font-weight: 600;
}
.outline-row[data-destination] .row-label {
  text-decoration: underline dashed;
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}
/* Inside the row, so the list's scrolling box cannot clip it. */
.outline-row:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}
@media (forced-colors: active) {
  /* The wash is not painted here; an underline carries the selection. */
  .outline-row[data-chosen="true"] .row-label {
    text-decoration: underline solid;
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
  }
  .outline-row[data-destination] .row-label {
    text-decoration-style: dashed;
  }
  .row-state {
    color: CanvasText;
  }
  .outline-row:focus-visible {
    outline-color: Highlight;
  }
}
@media (pointer: coarse) {
  .outline-row {
    align-items: center;
    min-block-size: 44px;
  }
}
`;var he=class{element;#e;#t;#i;#a=new AbortController;#r=new MutationObserver(()=>this.#p());#d=new ResizeObserver(()=>this.#h());#n;#o;#c=[];#s;constructor(e,t){let{signal:i}=this.#a,r=e.createElement("section");r.className="preview",r.dataset.preview=t.slot;let s=`preview-${t.slot}`;r.setAttribute("aria-labelledby",s),r.innerHTML=`<div class="stage"><div class="viewport"><div class="bar"><span class="preview-label" id="${s}"></span>${t.width?`<label class="width"><span class="sr-only"></span><input type="number" min="${160}" max="${720}" step="1"><span aria-hidden="true">px</span></label>`:""}</div><div class="frame"><div class="rendered"></div>${t.width?'<div class="resize" aria-hidden="true" title="Drag to resize. Edit the width field for keyboard control."></div>':""}</div></div></div><div class="caption"><span class="selection"></span><span class="note"></span></div>`;let o=l=>r.querySelector(l);o(".preview-label").textContent=t.label,this.element=r,this.#e=o(".rendered"),this.#t=o(".selection");let a=o(".viewport"),d=()=>this.#c;if(t.width){let{changed:l}=t.width,p=o(".width input");o(".width .sr-only").textContent=`${t.label} width`;let g=new J(t.width.availableSpace??o(".stage"),a,p,o(".note"),d);this.#i=g,a.style.inlineSize=`${t.width.initial}px`,this.#n=Y({handle:o(".resize"),viewport:a,input:p,limit:()=>g.maximum,request:(u,f,x=g.maximum)=>{if(!Number.isFinite(u)){g.refreshWidth();return}let K=T(u,x);a.style.inlineSize=`${K}px`,l(K,f)},restore:()=>g.refreshWidth(),signal:i})}else this.#i=new oe(o(".note"),d);let c=o(".frame"),h=l=>l instanceof Element?l.closest(R)?.dataset.path:void 0;c.addEventListener("click",l=>{let p=h(l.target);p&&t.choose(p)},{signal:i}),c.addEventListener("pointermove",l=>{if(this.#n?.dragging)return;let p=h(l.target);p&&t.attend(p)},{signal:i}),c.addEventListener("pointerleave",()=>t.attend(void 0),{signal:i}),this.#r.observe(this.#e,{attributes:!0,subtree:!0,attributeFilter:[_]})}render(e,t=!1){let i=t?[...this.#e.querySelectorAll('[data-kind="Shelf"]')].map(r=>[r.dataset.path,r.scrollLeft]):[];this.#o?this.#o.update(e):this.#o=X(this.#e,e);for(let[r,s]of i){let o=this.#e.querySelector(`[data-kind="Shelf"][data-path="${r}"]`);o&&(o.scrollLeft=s)}be(this.#e);for(let r of this.#l())(r.classList.contains("leaf")?r.textContent==="":D(r).length===0)&&(r.dataset.empty="true");this.#s=void 0,this.#d.disconnect(),this.#i.observeComposition(this.#e),this.#p()}decorate({structure:e,inspected:t,chosen:i,destination:r}){for(let o of this.#l()){let a=String(i.includes(o.dataset.path));o.dataset.chosen!==a&&(o.dataset.chosen=a),o.toggleAttribute("data-destination",o.dataset.path===r)}let s=xe(this.#e,{structure:e,selected:t,preview:[]});if(s!==this.#s&&(this.#d.disconnect(),this.#s=s,s))for(let o of[...s.querySelectorAll(':scope > [data-decoration="gap"] [data-observation="gap"]')].slice(0,2))this.#d.observe(o);this.#h()}dispose(){this.#a.abort(),this.#n?.cancel(),this.#r.disconnect(),this.#d.disconnect(),this.#i.disconnect(),this.#o?.dispose(),this.#o=void 0,this.#s=void 0,this.element.remove()}#l(){return[...this.#e.querySelectorAll(R)]}#p(){this.#c=[...this.#e.querySelectorAll('[data-kind="Switcher"]')].map(e=>getComputedStyle(e).flexDirection),this.#i.refreshModes(),this.#h()}#h(){let e=ye(this.#s);this.#t.textContent!==e&&(this.#t.textContent=e)}};function qi(n,e){if(!("children"in n))return n.text||"Empty text";let t=n.children.length;return e?t?"Whole composition":"Whole composition, empty":t===0?"Empty group":t===1?"1 member":`${t} members`}var Re=class{#e;#t;#i;#a="0";#r=[];#d;#n=!1;#o;constructor(e,t){this.#e=e,this.#t=t;let{signal:i}=t,r=s=>s instanceof Element?s.closest("[data-path]")?.dataset.path:void 0;e.addEventListener("click",s=>{let o=r(s.target);o&&t.choose(o,s.shiftKey)},{signal:i}),e.addEventListener("pointerover",s=>{let o=r(s.target);o&&t.attend(o)},{signal:i}),e.addEventListener("pointerleave",()=>t.attend(void 0),{signal:i}),e.addEventListener("focusin",s=>{let o=r(s.target);o&&(this.rove(o),t.attend(o))},{signal:i}),e.addEventListener("focusout",s=>{(!(s.relatedTarget instanceof Node)||!e.contains(s.relatedTarget))&&t.attend(void 0)},{signal:i}),e.addEventListener("keydown",s=>{let o=this.#c(),a=o.indexOf(s.target),c={ArrowDown:a+1,ArrowUp:a-1,Home:0,End:o.length-1}[s.key];a<0||c===void 0||(s.preventDefault(),o[c]?.focus())},{signal:i})}show(e){this.#i=e;let t=this.#e.ownerDocument,r=this.#e.getRootNode().activeElement,s=r instanceof HTMLElement&&this.#e.contains(r)?r.dataset.path:void 0,o=(d,c,h)=>{let l=t.createElement("button");l.type="button",l.className="outline-row",l.dataset.path=c,l.style.setProperty("--depth",String(h));let p="children"in d?!d.children.length:!d.text;l.toggleAttribute("data-empty",p);for(let[u,f]of[["row-kind",d.kind],["row-label",qi(d,c==="0")],["row-state",""]]){let x=t.createElement("span");x.className=u,x.textContent=f,l.append(x)}let g=t.createElement("li");if(g.append(l),"children"in d&&d.children.length){let u=t.createElement("ul");d.children.forEach((f,x)=>u.append(o(f,`${c}.${x}`,h+1))),g.append(u)}return g},a=t.createElement("ul");a.append(o(e,"0",0)),this.#e.replaceChildren(a),this.#s(),s?this.focus(s):this.rove(this.#a)}mark(e){this.#r=e,this.#s()}destination(e,t=!1){this.#d=e,this.#n=t,this.#s()}inspect(e,t){this.#o=e?t:void 0,this.#s()}rove(e){let t=this.#c(),i=t.find(r=>r.dataset.path===e)??t[0];this.#a=i?.dataset.path??"0";for(let r of t)r.tabIndex=r===i?0:-1}focus(e){this.rove(e),this.#e.querySelector('.outline-row[tabindex="0"]')?.focus()}#c(){return[...this.#e.querySelectorAll(".outline-row")]}#s(){for(let e of this.#c()){let t=e.dataset.path,i=this.#r.includes(t),r=t===this.#d;e.dataset.chosen=String(i),e.toggleAttribute("data-destination",r),e.toggleAttribute("data-inspected",t===this.#o),this.#n?e.removeAttribute("aria-pressed"):e.setAttribute("aria-pressed",String(i)),r?e.setAttribute("aria-current","true"):e.removeAttribute("aria-current");let s=r?"destination":this.#n&&i?"moving":"",o=e.querySelector(".row-state");o.textContent!==s&&(o.textContent=s);let a=this.#i&&m(this.#i,t);a&&e.setAttribute("aria-label",this.#t.describe(t,a))}}};var De=class{code;#e;#t;#i;#a;#r=80;#d=7.2;#n=0;#o="0";#c=[];#s;#l=!1;#p=!1;#h;constructor(e,t){let i=e.querySelector("code");if(!i)throw new Error("A source panel needs a code element");this.code=i,this.#e=t;let{signal:r}=t;this.#i=z(e),this.#t=new ResizeObserver(a=>{let d=a.at(-1)?.contentBoxSize[0];d&&(this.#n=d.inlineSize,this.#m())}),this.#t.observe(this.#i.target);let s=()=>{if(r.aborted)return;let a=i.ownerDocument.createElement("canvas").getContext("2d");a&&(a.font=getComputedStyle(e).font,this.#d=a.measureText("0").width||7.2),this.#m()};i.ownerDocument.fonts.addEventListener("loadingdone",s,{signal:r}),i.ownerDocument.fonts.ready.then(s);let o=a=>a instanceof Element?a.closest("[data-path]")?.dataset.path:void 0;i.addEventListener("click",a=>{let d=o(a.target);d&&t.choose(d,a.shiftKey)},{signal:r}),i.addEventListener("pointerover",a=>{let d=o(a.target);d&&t.attend(d)},{signal:r}),i.addEventListener("pointerleave",()=>t.attend(void 0),{signal:r}),i.addEventListener("focusin",a=>{let d=a.target;!(d instanceof HTMLElement)||!d.dataset.path||(this.rove(d.dataset.path),t.attend(d.dataset.path))},{signal:r}),i.addEventListener("focusout",a=>{(!(a.relatedTarget instanceof Node)||!i.contains(a.relatedTarget))&&t.attend(void 0)},{signal:r}),i.addEventListener("keydown",a=>{if(a.key!=="ArrowUp"&&a.key!=="ArrowDown"||!(a.target instanceof HTMLElement)||!a.target.classList.contains("code-name"))return;let d=this.#u(),c=d[d.indexOf(a.target)+(a.key==="ArrowDown"?1:-1)];a.preventDefault(),c?.focus()},{signal:r})}show(e){this.#a=e,this.#f()}mark(e){this.#c=e;for(let t of this.code.querySelectorAll("[data-path]")){let i=t.dataset.path;t.dataset.chosen=String(e.some(r=>i===r||i.startsWith(`${r}.`))),t.classList.contains("code-name")&&(this.#l?t.removeAttribute("aria-pressed"):t.setAttribute("aria-pressed",String(e.includes(i))))}}destination(e,t=!1){this.#s=e,this.#l=t;for(let i of this.#u()){i.toggleAttribute("data-destination",i.dataset.path===e),i.dataset.path===e?i.setAttribute("aria-current","true"):i.removeAttribute("aria-current");let r=this.#a&&m(this.#a,i.dataset.path);r&&i.setAttribute("aria-label",this.#e.describe(i.dataset.path,r))}}inspect(e,t){this.#p=e,this.#h=t,this.code.classList.toggle("inspecting",e),se(this.code,e,t)}rove(e){let t=this.#u(),i=t.find(r=>r.dataset.path===e)??t[0];this.#o=i?.dataset.path??"0";for(let r of t)r.tabIndex=r===i?0:-1}focus(e){this.rove(e),this.code.querySelector('.code-name[tabindex="0"]')?.focus({preventScroll:!this.#e.revealFocus})}dispose(){this.#t.disconnect(),this.#i.dispose()}#u(){return[...this.code.querySelectorAll(".code-name")]}#m(){if(!this.#n)return;let e=Math.max(16,Math.min(80,Math.floor(this.#n/this.#d)));e!==this.#r&&(this.#r=e,this.#f())}#f(){let e=this.#a;if(!e)return;let i=this.code.getRootNode().activeElement,r=i instanceof HTMLElement&&this.code.contains(i)?i.dataset.path:void 0,s=this.code.ownerDocument.createDocumentFragment();for(let o of W(e,"0",0,this.#r)){let a=this.code.ownerDocument.createElement("span");a.className="code-line",a.style.setProperty("--continuation",`${(o.depth+1)*2}ch`),o.path&&(a.dataset.path=o.path);for(let d of o.tokens){let c=this.code.ownerDocument.createElement(d.kind?"button":"span");if(c.className=`token ${d.tone??"plain"}${d.kind?" code-name":""}`,c.textContent=d.text,d.path&&(c.dataset.path=d.path),d.kind&&d.path){c.setAttribute("type","button");let h=m(e,d.path);h&&c.setAttribute("aria-label",this.#e.describe(d.path,h))}a.append(c)}s.append(a)}this.code.replaceChildren(s),this.mark(this.#c),this.destination(this.#s,this.#l),this.inspect(this.#p,this.#h),r?this.focus(r):this.rove(this.#o)}};var Ni="0";function ei(n){return n.length?n:[Ni]}function ti(n,e,t,i){if(!m(n,t))return e;if(!i)return[t];let r=Z(n,e,t);return r.length?r:[t]}var je=n=>Number(n.slice(n.lastIndexOf(".")+1));function ni(n){return{parent:b(n),index:je(n)}}function ri(n){return{parent:b(n),index:je(n)+1}}function oi(n,e){let t=m(n,e);return{parent:e,index:t&&"children"in t?t.children.length:0}}var ee={root:"The whole composition has no group to move within.","not-members":"Select one member, or neighboring members, to move them.","not-a-place":"Choose a place among the members of a group.","inside-itself":"A group cannot move inside itself.","too-deep":"That place is nested too deeply to hold this.","already-there":"That is where this already is."};function Ke(n,e){if(e.includes("0"))return"root";if(!E(n,e))return"not-members";let t=b(e[0]),i=m(n,t);if(!i||!("children"in i))return"not-members";let r=Math.min(...e.map(je)),s=i.children.slice(r,r+e.length);return{parent:t,group:i,start:r,paths:s.map((o,a)=>`${t}.${r+a}`),nodes:s}}function Je(n,e,t){let i=m(n,t.parent);return!i||!("children"in i)||!Number.isInteger(t.index)||t.index<0||t.index>i.children.length?"not-a-place":e.paths.some(r=>t.parent===r||t.parent.startsWith(`${r}.`))?"inside-itself":t.parent===e.parent&&t.index>=e.start&&t.index<=e.start+e.nodes.length?"already-there":ce(t.parent,e.nodes)?void 0:"too-deep"}function Ye(n,e,t){let i=Ke(n,e);return typeof i=="string"?i:Je(n,i,t)}function Ve(n,e){let t=O(n,e),i=t.selected==="nothing"?void 0:Ke(n,t.selected==="members"?t.paths:[t.path]);if(!i||typeof i=="string"||!("children"in n))return;let r=[],s=0,o=!1,a=(d,c)=>{for(let h=0;h<=d.children.length;h++){let l=Je(n,i,{parent:c,index:h});l?l==="already-there"?s=r.length:l==="too-deep"&&(o=!0):r.push({parent:c,index:h,group:d});let p=d.children[h];p&&"children"in p&&a(p,`${c}.${h}`)}};return a(n,"0"),{members:i.paths,places:r,earlier:s,limited:o}}function ii(n,e,t,i){if(!n.startsWith(`${e}.`))return n;let[r,...s]=n.slice(e.length+1).split(".");return Number(r)<t?n:[e,Number(r)+i,...s].join(".")}function si(n,e,t){let i=Ke(n,e);if(typeof i=="string")throw new Error(ee[i]);let r=Je(n,i,t);if(r==="already-there")return{tree:n,chosen:i.paths,from:i.parent};if(r)throw new Error(ee[r]);let s=i.nodes.length,o=w(n,i.parent,{kind:i.group.kind,children:i.group.children.filter((l,p)=>p<i.start||p>=i.start+s)}),a=ii(t.parent,i.parent,i.start+s,-s),d=t.parent===i.parent&&t.index>i.start?t.index-s:t.index,c=m(o,a);if(!c||!("children"in c))throw new Error(ee["not-a-place"]);let h=[...c.children];return h.splice(d,0,...i.nodes),{tree:w(o,a,{kind:c.kind,children:h}),chosen:i.nodes.map((l,p)=>`${a}.${d+p}`),from:ii(i.parent,a,d,s)}}var B=n=>n===1?"1 member":`${n} members`,Ze=["before","inside","after"],Qe={before:"Before",inside:"Inside at end",after:"After"},_e={Text:"Text carries the main wording.",Heading:"Heading names a section of the composition.",Meta:"Meta supplies supporting context, such as an update time."},ai={Stack:"one column",Shelf:"one row",Switcher:"a row when it fits"};function te(n){let e=r=>{let s=r.replace(/\s+/g," ").trim();return s.length>64?`${s.slice(0,63)}\u2026`:s};if(!("children"in n))return`${n.kind}: \u201C${e(n.text)||"empty text"}\u201D`;if(!n.children.length)return`empty ${n.kind}`;let t=r=>"children"in r?r.children.map(t).find(Boolean)??"":e(r.text),i=t(n);return`${n.kind}, ${B(n.children.length)}${i?`, starting with \u201C${e(i)}\u201D`:""}`}var di=`<div class="move-controls" hidden><span class="move-source"></span><span class="move-destination"></span><div class="move-placements" role="group" aria-label="Place the moving members">${Ze.map(n=>`<button class="place-${n}" type="button">${Qe[n]}</button>`).join("")}<button class="cancel-move" type="button">Cancel</button></div></div>`,Ui=`
<div class="starter">
  <button class="start-action" type="button">Copy investigation</button>
  <button class="start-blank" type="button">Start blank</button>
  <span class="starter-note"></span>
</div>
<div class="workspace" hidden>
  <div class="bar"><button class="structure" type="button" aria-pressed="false">Show structure</button><button class="open-playground" type="button">Open in playground \u2197</button></div>
  <div class="previews"></div>
  <div class="editor-panel">
  <div class="authoring combined working" role="group" aria-label="Edit your composition">
    <label class="edit text-edit">Wording<input class="text-field" type="text" autocomplete="off" spellcheck="true" disabled></label>
    <fieldset class="content-role arrangement" aria-describedby="author-status" hidden>
      <legend class="arrangement-label">Content role</legend>
      <span class="arrangement-options">${Te.map(n=>`<label><input type="radio" name="content-role" value="${n}">${n}</label>`).join("")}</span>
    </fieldset>
    <fieldset class="group-arrangement arrangement">
      <legend class="arrangement-label"></legend>
      <span class="arrangement-options">${A.map(n=>`<label><input type="radio" name="arrangement" value="${n}">${n}</label>`).join("")}</span>
    </fieldset>
    <div class="creation">
      <label>Add <select class="new-member" aria-label="Kind of new member"><option value="Text">Text</option>${A.map(n=>`<option value="${n}">Empty ${n}</option>`).join("")}</select></label>
      <button class="inside-action" type="button"></button>
      <button class="after-action" type="button"></button>
    </div>
    <div class="composition-actions">
      <button class="group-action" type="button">Group</button><button class="ungroup-action" type="button">Ungroup</button><button class="move-action" type="button">Move</button><button class="remove-action" type="button">Remove</button><button class="clear-action" type="button">Clear selection</button>
    </div>
    ${di}
    <span class="author-status" id="author-status" role="status" aria-live="polite"></span>
    <span class="history"><button class="undo-action" type="button">Undo</button><button class="blank-action" type="button">Start blank</button><button class="copy-action" type="button"></button></span>
  </div>
  <pre aria-label="Your composition"><code></code></pre>
  </div>
</div>`,Bi=`
<div class="workspace workbench" hidden>
  <section class="results" aria-labelledby="results-title">
    <div class="results-head">
      <div><h2 id="results-title">One composition, two spaces</h2><p class="results-hint">Select a part in either view. Drag the wide card\u2019s edge to change its space.</p></div>
      <div class="document-actions"><button class="undo-action" type="button">Undo</button><button class="blank-action" type="button" title="Replace this composition with an empty one. Undo restores it.">Start blank</button><button class="structure" type="button" aria-pressed="false">Show structure</button></div>
    </div>
    <div class="result-views" role="group" aria-label="Wide card and narrow rail" tabindex="0">
      <div class="preview-limit" aria-hidden="true"></div>
      <div class="previews"></div>
      <p class="empty-hint" hidden>This composition is empty. Add text or an empty group below.</p>
    </div>
  </section>
  <div class="editing" role="group" aria-label="Edit your composition">
    <section class="hierarchy" aria-labelledby="hierarchy-title">
      <div class="hierarchy-head"><h2 id="hierarchy-title">Composition</h2><button class="several" type="button" aria-pressed="false">Select several</button></div>
      <div class="view-choice" role="group" aria-label="Show the composition as"><button class="show-outline" type="button" aria-pressed="true">Outline</button><button class="show-code" type="button" aria-pressed="false">Code</button></div>
      <p class="select-help" hidden>Choose neighboring members to group or move them together.</p>
      <div class="outline" role="group" aria-label="Composition outline"></div>
      <div class="source" hidden><pre aria-label="Composition code"><code></code></pre></div>
    </section>
    <section class="inspector" aria-label="Selected part">
      <div class="inspector-body">
        <div class="selection-context"><button class="parent" type="button" hidden></button><h2 class="selected-title"></h2><span class="selected-detail"></span></div>
        <label class="wording">Wording<input class="text-field" type="text" autocomplete="off" spellcheck="true" disabled></label>
        <fieldset class="content-role choice" aria-describedby="role-purpose" hidden>
          <legend>Content role</legend>
          ${Te.map(n=>`<label><input type="radio" name="content-role" value="${n}">${n}</label>`).join("")}
          <p class="role-purpose" id="role-purpose"></p>
        </fieldset>
        <fieldset class="group-arrangement choice" aria-describedby="arrangement-purpose" hidden>
          <legend>Arrangement</legend>
          ${A.map(n=>`<label><input type="radio" name="arrangement" value="${n}"><span>${n} <small>${ai[n]}</small></span></label>`).join("")}
          <p class="arrangement-purpose" id="arrangement-purpose"></p>
        </fieldset>
        <div class="add-area">
          <span class="insertion-context"></span><button class="place-toggle" type="button" hidden></button>
          <div class="add-actions"><button class="add-text" type="button">Add text</button><span class="add-groups" role="group" aria-label="Add an empty group"><span>or an empty group</span>${A.map(n=>`<button type="button" data-add="${n}" title="Arranged as ${ai[n]}">${n}</button>`).join("")}</span></div>
        </div>
        <div class="selection-actions"><button class="group-action" type="button">Group in a Stack</button><button class="ungroup-action" type="button">Ungroup</button><button class="move-action" type="button">Move</button><button class="remove-action" type="button">Remove</button></div>
      </div>
      ${di}
      <p class="author-status" id="author-status" role="status" aria-live="polite"></p>
    </section>
  </div>
</div>`,Xe="outline",et=class extends HTMLElement{initialState;get isMoving(){return!!this.moving}finishEditing(){return this.finishText(),this.workingState}prepareToLeave(){return this.moving&&this.cancelMove(!1),this.several&&(this.several=!1,this.refresh()),this.finishEditing()}get workingState(){if(this.copy)return{copy:this.textEdit?ze(this.copy,this.textEdit):this.copy,width:this.width}}root=this.attachShadow({mode:"open"});source="";standalone=!1;copy;textEdit;moving;several=!1;addAfter=!1;structure=!1;attended;width=600;previews=[];code;outline;abort;connectedCallback(){let e=this.getAttribute("source-exercise");if(this.standalone=this.hasAttribute("standalone"),!e&&!this.standalone)throw new Error("A playground needs a source-exercise");this.source=e??"investigation",this.abort=new AbortController;let t=this.abort.signal;this.root.innerHTML=`<style>${fe}${V}${Ce}${ge}${Zt}${this.standalone?Qt:""}</style>${this.standalone?Bi:Ui}`,this.classList.add("editable"),this.wireEditing(t),this.standalone?this.wireWorkbench(t):this.wireStrip(t),this.standalone?(this.copy=this.withSubject(this.initialState?.copy??N(v())),this.width=this.initialState?.width??600):this.copy=this.load(),this.previews=[new he(this.ownerDocument,{label:"Wide card",slot:"wide",width:{initial:this.width,...this.standalone?{availableSpace:this.get(".preview-limit")}:{},changed:(i,r)=>{this.width=i,r&&this.save()}},choose:i=>this.choose(i),attend:i=>this.attend(i)}),new he(this.ownerDocument,{label:"Narrow rail",slot:"rail",choose:i=>this.choose(i),attend:i=>this.attend(i)})],this.get(".previews").append(...this.previews.map(i=>i.element)),this.code=new De(this.get("pre"),{describe:(i,r)=>this.describe(i,r),choose:(i,r)=>this.choose(i,r),attend:i=>this.attend(i),revealFocus:this.standalone,signal:t}),this.copy&&this.open()}disconnectedCallback(){this.finishText(),this.abort?.abort(),this.abort=void 0;for(let e of this.previews)e.dispose();this.previews=[],this.code?.dispose(),this.code=void 0,this.outline=void 0,this.copy=void 0,this.moving=void 0,this.several=!1,this.addAfter=!1,this.attended=void 0}get(e){let t=this.root.querySelector(e);if(!t)throw new Error(`Missing ${e}`);return t}on(e,t,i){this.get(e).addEventListener(t,i,{signal:this.abort.signal})}get storageKey(){return`axiomatic-playground:v1:${this.source}`}get hierarchy(){return this.standalone&&Xe==="outline"?this.outline:this.code}withSubject(e){return this.standalone?{...e,chosen:ei(e.chosen)}:e}describe(e,t){return this.moving?`${this.moving.members.includes(e)?e===this.moving.target?"Moving member, chosen as destination":"Moving member":e===this.moving.target?"Destination":"Choose destination"}: ${te(t)}`:this.standalone?`${e==="0"?"Whole composition: ":""}${te(t)}`:"children"in t?`Select ${t.kind} group, ${t.children.length?B(t.children.length):"empty"}`:`Select ${t.kind}: ${t.text||"empty"}`}wireEditing(e){this.on(".blank-action","click",()=>this.startBlank()),this.on(".structure","click",()=>{this.structure=!this.structure,this.structure||(this.attended=void 0),this.refresh()}),this.on(".text-field","input",()=>this.typeText()),this.on(".text-field","blur",()=>{this.finishText()&&this.refresh()}),this.get(".text-field").addEventListener("keydown",t=>{if(t.isComposing||t.keyCode===229){t.stopPropagation();return}t.key==="Enter"?this.finishText()&&this.refresh():t.key==="Escape"&&this.textEdit&&(t.stopPropagation(),this.cancelText())},{signal:e}),this.get(".group-arrangement").addEventListener("change",t=>{if(this.moving)return;let i=t.target.value,r=this.edits()?.arrange;if(!this.copy||!r||!S(i))return;let s=Se(this.copy.model,r.path,i);s!==this.copy.model&&this.apply({tree:s,chosen:[r.path]})},{signal:e}),this.get(".content-role").addEventListener("change",t=>{if(this.moving)return;this.finishText();let i=t.target.value,r=this.edits()?.text;if(!this.copy||!r||!Me(i))return;let s=Ot(this.copy.model,r.path,i);s!==this.copy.model&&this.apply({tree:s,chosen:[r.path]},this.standalone?void 0:_e[i])},{signal:e}),this.act(".group-action",(t,i)=>{if(!i.wrap)return;let r=Bt(t,i.wrap);return[r,`Grouped ${B(i.wrap.length)} in a new Stack.`,{name:r.chosen[0]}]}),this.act(".ungroup-action",(t,i)=>{if(!i.release)return;let r=Ft(t,i.release);return[r,"Ungrouped. The members keep their reading order.",{name:r.chosen[0]}]}),this.act(".remove-action",(t,i)=>{if(!i.remove)return;let r=m(t,i.remove),s=Ut(t,i.remove),o=m(s.tree,b(i.remove)),a="children"in o&&!o.children.length?`This ${o.kind} is now empty and keeps its place.`:"Undo restores it.";return[s,"children"in r?`Removed the ${r.kind} and its ${B(r.children.length)}. ${a}`:`Removed. ${a}`,"stay"]}),this.on(".move-action","click",()=>this.beginMove()),this.on(".cancel-move","click",()=>this.cancelMove());for(let t of Ze)this.on(`.place-${t}`,"click",()=>this.placeMove(t));this.on(".undo-action","click",()=>{if(this.moving)return;this.finishText();let t=this.copy&&Pt(this.copy);t&&(this.copy=this.withSubject(t),this.show("Undid the last change. Restored its selection.","stay"))}),this.root.addEventListener("keydown",t=>{if(t.key!=="Escape"||!this.copy)return;if(this.moving){t.preventDefault(),this.cancelMove();return}if(this.standalone){this.several&&(this.several=!1,this.refresh());return}let i=this.root.activeElement?.closest(".authoring")!=null,r=this.copy.chosen[0]??"0";this.finishText(),this.attended=void 0,this.select([]),i&&this.hierarchy?.focus(r)},{signal:e})}wireStrip(e){this.get(".starter-note").textContent=`Starts from the ${this.source} composition as it is now.`,this.get(".copy-action").textContent=`Copy ${this.source}`,this.get(".start-action").textContent=`Copy ${this.source}`,this.on(".open-playground","click",()=>{if(!(!this.copy||this.moving)){this.finishText();try{location.assign(He("edit",$e(this.copy.model)).href)}catch(t){this.status(t instanceof Error?t.message:"This composition could not be opened.")}}}),this.on(".start-action","click",()=>this.start()),this.on(".start-blank","click",()=>this.startBlank()),this.get(".new-member").addEventListener("keydown",t=>{t.key==="Escape"&&t.stopPropagation()},{signal:e}),this.act(".inside-action",(t,i)=>i.inside?this.createMember(t,i.inside):void 0),this.act(".after-action",(t,i)=>i.after?this.createMember(t,i.after):void 0),this.on(".clear-action","click",()=>{if(!this.copy||this.moving)return;let t=this.copy.chosen[0]??"0";this.finishText(),this.select([]),this.status("Selection cleared. Choose a member or a group."),this.hierarchy?.focus(t)}),this.on(".copy-action","click",()=>{if(this.moving)return;let t=this.sourceComposition();if(!t){this.status(`The ${this.source} exercise is not on this page.`);return}this.apply({tree:t,chosen:[]},`Copied the ${this.source} composition as it is now. Undo restores your working copy.`,"stay")})}wireWorkbench(e){this.outline=new Re(this.get(".outline"),{describe:(t,i)=>this.describe(t,i),choose:(t,i)=>this.choose(t,i),attend:t=>this.attend(t),signal:e}),this.showHierarchy(Xe),this.on(".show-outline","click",()=>this.showHierarchy("outline")),this.on(".show-code","click",()=>this.showHierarchy("code")),this.on(".several","click",()=>{this.moving||(this.several=!this.several,this.refresh())}),this.on(".parent","click",()=>{let t=b(this.copy?.chosen[0]??"0");!t||this.moving||(this.finishText(),this.several=!1,this.select([t]),this.hierarchy?.focus(t))}),this.on(".place-toggle","click",()=>{this.addAfter=!this.addAfter,this.refresh()}),this.act(".add-text",(t,i)=>{let r=this.insertion(i);return r&&[Fe(t,r),"Added text. Type to replace its wording.","text"]});for(let t of A)this.act(`[data-add="${t}"]`,(i,r)=>{let s=this.insertion(r);if(!s)return;let o=Ge(i,s,t),a=!!Be(o.tree,o.chosen).inside;return[o,a?`Added an empty ${t}. Add text inside it to begin filling it.`:`Added an empty ${t} at the nesting limit. You can change its arrangement or move it to a shallower group.`,"inside"]})}showHierarchy(e){Xe=e,this.get(".outline").hidden=e!=="outline",this.get(".source").hidden=e!=="code";for(let t of["outline","code"])this.get(`.show-${t}`).setAttribute("aria-pressed",String(t===e));this.copy&&(this.hierarchy?.show(this.copy.model),this.hierarchy?.rove(this.moving?.target??this.copy.chosen[0]??"0"),this.decorate())}sourceComposition(){let t=this.getRootNode().querySelector(`axiomatic-example[exercise="${CSS.escape(this.source)}"]`);if(t&&typeof t=="object"&&"snapshot"in t&&typeof t.snapshot=="function")return q(t.snapshot());let i=we.find(r=>r===this.source);return i?q(M(i)):void 0}load(){try{let e=JSON.parse(sessionStorage.getItem(this.storageKey)||"null"),t=Ae(e),i=e&&typeof e=="object"&&"width"in e?e.width:void 0;return t&&typeof i=="number"&&Number.isFinite(i)&&(this.width=T(i,720)),t}catch{return}}save(){if(!this.copy)return;if(this.standalone){this.dispatchEvent(new CustomEvent("composition-change",{detail:this.workingState}));return}let e=this.textEdit?ze(this.copy,this.textEdit):this.copy;try{sessionStorage.setItem(this.storageKey,JSON.stringify({...e,width:this.width}))}catch{}}start(){let e=this.sourceComposition();if(!e){this.get(".starter-note").textContent=`The ${this.source} exercise is not on this page.`;return}this.copy=N(e),this.save(),this.open(),this.status("This copy is yours. Select a fact to reword it, or a group to add to it."),this.hierarchy?.focus("0")}startBlank(){if(this.moving)return;this.finishText(),this.several=!1;let e=!1;if(!this.copy)this.copy={...N(v()),chosen:["0"]},this.open();else{let t=Nt(this.copy.model);t.tree!==this.copy.model?(e=!0,this.apply(t)):this.select(["0"])}this.status(`An empty Stack. Add content or an empty group inside it.${e?" Undo restores your previous composition.":""}`),this.get(this.standalone?".add-text":".new-member").focus()}createMember(e,t){let i=this.get(".new-member").value;if(S(i)){let r=Ge(e,t,i);return this.get(".new-member").value="Text",[r,`Added an empty ${i}. Add Text inside it to begin filling the group.`,"inside"]}return[Fe(e,t),"Added Text. Type to replace its wording, then choose its content role.","text"]}insertion(e){return this.addAfter?e.after:e.inside??e.after}open(){this.standalone||(this.get(".starter").hidden=!0),this.get(".workspace").hidden=!1,this.show()}edits(){return this.copy&&Be(this.copy.model,this.copy.chosen)}act(e,t){this.on(e,"click",()=>{if(this.moving)return;this.finishText();let i=this.edits(),r=this.copy&&i&&t(this.copy.model,i);r&&this.apply(...r)})}apply(e,t,i="stay"){this.copy&&(this.finishText(),this.copy=It(this.copy,e.tree,e.chosen),this.show(t,i))}show(e,t="stay",i=!1){if(!this.copy)return;let r=this.root.activeElement;this.attended=void 0,this.several=!1,this.addAfter=!1;for(let o of this.previews)o.render(this.copy.model,i);this.hierarchy?.show(this.copy.model),this.hierarchy?.rove(this.copy.chosen[0]??"0"),this.refresh(e),this.save();let s=this.get(".text-field");if(t==="text"&&!s.disabled)s.focus({preventScroll:!0}),s.select();else if(t==="inside"){let o=this.get(this.standalone?".add-text":".inside-action");(o.disabled||!this.edits()?.inside?this.get(".group-arrangement input:checked"):o).focus({preventScroll:!0})}else if(t==="move"){let o=this.get(".move-action");(o.disabled?this.get(".undo-action"):o).focus({preventScroll:!0})}else typeof t=="object"?this.hierarchy?.focus(t.name):this.keepFocus(r)}keepFocus(e){((e instanceof HTMLButtonElement||e instanceof HTMLInputElement)&&e.disabled||e?.closest("[hidden]")!=null)&&this.hierarchy?.focus(this.copy?.chosen[0]??"0")}choose(e,t=!1){if(!this.copy)return;if(this.moving){this.moving={...this.moving,target:e},this.attended=void 0,this.refresh(),this.hierarchy?.rove(e);return}this.finishText();let{model:i,chosen:r}=this.copy;this.select(this.standalone?ti(i,r,e,this.several||t):Z(i,r,e)),this.hierarchy?.rove(e)}select(e){this.copy&&(this.copy={...this.copy,chosen:e},this.addAfter=!1,this.refresh(),this.save())}attend(e){let t=this.structure&&!this.moving?e:void 0;t!==this.attended&&(this.attended=t,this.decorate())}typeText(){if(this.moving)return;let e=this.edits()?.text;if(!(!this.copy||!e)){this.textEdit??=Gt(this.copy,e.path),this.copy=jt(this.copy,this.textEdit,this.get(".text-field").value);for(let t of this.previews)t.render(this.copy.model,!0);this.hierarchy?.show(this.copy.model),this.refresh(),this.save()}}finishText(){return!this.copy||!this.textEdit?!1:(this.copy=ze(this.copy,this.textEdit),this.textEdit=void 0,this.save(),!0)}cancelText(){!this.copy||!this.textEdit||(this.copy=Kt(this.copy,this.textEdit),this.textEdit=void 0,this.show("Restored the text from before this edit.","stay",!0))}beginMove(){if(!this.copy||this.moving)return;this.finishText();let e=Ve(this.copy.model,this.copy.chosen);e?.places.length&&(this.moving={members:e.members},this.several=!1,this.attended=void 0,this.refresh(),this.get(".cancel-move").focus({preventScroll:!0}))}cancelMove(e=!0){this.moving&&(this.moving=void 0,this.attended=void 0,this.hierarchy?.rove(this.copy?.chosen[0]??"0"),this.refresh("Move cancelled. Your composition is unchanged."),e&&this.get(".move-action").focus())}movePlace(e){if(!this.copy||!this.moving?.target)return;let t=this.moving.target,i=m(this.copy.model,t);if(i){if(e==="inside")return"children"in i?oi(this.copy.model,t):void 0;if(t!=="0")return e==="before"?ni(t):ri(t)}}movingName(){let e=this.moving;return!e||!this.copy?"":e.members.length===1?te(m(this.copy.model,e.members[0])):`${B(e.members.length)} together`}refreshMove(){if(!this.copy||!this.moving)return;let{model:e}=this.copy,t=this.moving.target&&m(e,this.moving.target);this.get(".move-source").textContent=`Moving ${this.movingName()}`;let i=this.moving.target&&this.moving.target!=="0"?m(e,b(this.moving.target)):void 0,r=i?` in the surrounding ${i.kind}`:" in the whole composition";this.get(".move-destination").textContent=t?`Destination: ${te(t)}${i?` \xB7 inside ${i.kind}`:" \xB7 whole composition"}`:"Choose a destination in either view or the composition.";let s=new Set,o=[];for(let c of Ze){let h=this.get(`.place-${c}`),l=this.movePlace(c),p=l&&Ye(e,this.moving.members,l),g=!l||!!p;h.disabled=g,h.setAttribute("aria-label",t?`Move ${c==="inside"?"inside at end of":c} ${te(t)}`:Qe[c]);let u=p?ee[p]:l?"":c==="inside"?"Choose a group to move inside.":"The whole composition has no surrounding group.";h.title=t?u:"Choose a destination first.",p&&s.add(ee[p]),g||o.push(c)}let a=o.filter(c=>c!=="inside"),d=[a.length&&t?`${a.map(c=>Qe[c]).join(" or ")} places the moving members${r}, alongside this ${t.kind}.`:"",o.includes("inside")&&t?`Inside at end adds them to ${this.moving.target==="0"?"the whole composition":`this ${t.kind}`}.`:""].filter(Boolean).join(" ");this.status(t?d||[...s].join(" ")||"Choose another destination.":"The solid selection is what travels. Choosing a destination does not move it yet.")}placeMove(e){if(!this.copy||!this.moving?.target)return;let t=this.movePlace(e);if(!t||Ye(this.copy.model,this.moving.members,t))return;let i=this.movingName(),r=te(m(this.copy.model,this.moving.target)),s=si(this.copy.model,this.moving.members,t);if(s.tree===this.copy.model)return;let o=m(s.tree,s.from),a=o&&"children"in o&&!o.children.length?` The ${o.kind} it left is empty and keeps its arrangement.`:"";this.moving=void 0,this.apply(s,`Moved ${i} ${e==="inside"?"inside, at the end of":e} ${r}.${a} Undo restores the previous composition.`,"move")}status(e){this.get(".author-status").textContent=e}decorate(){if(!this.copy)return;let{chosen:e}=this.copy,t=this.attended??(e.length===1?e[0]:void 0);for(let i of this.previews)i.decorate({structure:this.structure,inspected:t,chosen:e,destination:this.moving?.target});this.hierarchy?.destination(this.moving?.target,!!this.moving),this.hierarchy?.mark(e),this.hierarchy?.inspect(this.structure,t)}refresh(e){let t=this.edits();if(!this.copy||!t)return;this.standalone&&this.dispatchEvent(new CustomEvent("composition-interaction",{detail:{moving:!!this.moving}}));let{model:i,chosen:r}=this.copy,s=this.get(".structure");s.setAttribute("aria-pressed",String(this.structure)),s.textContent=this.structure?"Hide structure":"Show structure";let o=this.get(".text-field");o.disabled=!t.text;let a=t.text?.content.text??"";o.value!==a&&(o.value=a);for(let c of this.root.querySelectorAll(".content-role input"))c.disabled=!t.text,c.checked=c.value===t.text?.content.kind;for(let c of this.root.querySelectorAll(".group-arrangement input"))c.disabled=!t.arrange,c.checked=c.value===t.arrange?.group.kind;this.enable(".group-action",!!t.wrap),this.enable(".ungroup-action",!!t.release),this.enable(".move-action",!!Ve(i,r)?.places.length),this.enable(".remove-action",!!t.remove),this.enable(".undo-action",!this.moving&&(this.copy.undo.length>0||!!this.textEdit)),this.enable(".blank-action",!this.moving);let d=this.standalone?this.refreshInspector(t,e):this.refreshStrip(t,e);this.get(".workspace").toggleAttribute("data-moving",!!this.moving),this.get(".move-controls").hidden=!this.moving,this.moving?this.refreshMove():this.status(d),this.decorate()}enable(e,t,i){let r=this.get(e);r.disabled=!t,i!==void 0&&(r.textContent=i)}refreshStrip(e,t){let{model:i,chosen:r}=this.copy;this.get(".text-field").placeholder=e.text?"":"Select one fact to edit its text",this.get(".content-role").hidden=!e.text;let s=this.get(".group-arrangement");s.hidden=!!e.text;let o=e.arrange;s.disabled=!o;let a=o?.group.children.length;this.get(".group-arrangement .arrangement-label").textContent=o?a===0?"Arrange this empty group as":a===1?"Arrange this group as":`Arrange these ${a} members as`:"Arrange a group as";let d=r[0]===void 0?void 0:m(i,r[0]);return this.enable(".inside-action",!!e.inside,e.arrange?`Inside ${e.arrange.group.kind}`:e.inside?"Inside composition":"Inside group"),this.enable(".after-action",!!e.after,r.length>1?"After selection":`After ${e.remove&&d?d.kind:"member"}`),this.enable(".open-playground",!this.moving),this.enable(".clear-action",r.length>0),e.full?"This selection reaches a size or nesting limit. You can still use the enabled actions.":t!==void 0?t:o?o.group.children.length?ae[o.group.kind]:`This ${o.group.kind} is empty and keeps its arrangement. Add a member inside it${e.remove?", or remove it":""}.`:e.text?`${_e[e.text.content.kind]} Changing its role keeps its wording and membership.`:r.length>1?`${B(r.length)} selected. Group them, move them, or add a member after them.`:"Select a fact to reword it, or a group's name in the code to arrange or add to it."}refreshInspector(e,t){let{model:i,chosen:r}=this.copy,s=r[0]??"0",o=m(i,s)??i,a=r.length<2;this.get(".inspector").toggleAttribute("data-multiple",!a),this.get(".selected-title").textContent=a?o.kind:`${r.length} members selected`,this.get(".selected-detail").textContent=a&&"children"in o?`${s==="0"?"the whole composition \xB7 ":""}${o.children.length?B(o.children.length):"empty"}`:"";let d=s==="0"?void 0:m(i,b(s)),c=this.get(".parent");c.hidden=!d,d&&(c.textContent=`\u2191 In ${d.kind}`,c.setAttribute("aria-label",`Select the ${d.kind} ${a?"this is":"these are"} in`)),this.get(".wording").hidden=!e.text,this.get(".content-role").hidden=!e.text,this.get(".role-purpose").textContent=e.text?_e[e.text.content.kind]:"",this.get(".group-arrangement").hidden=!e.arrange,this.get(".arrangement-purpose").textContent=e.arrange?ae[e.arrange.group.kind]:"";let h=this.insertion(e),l=e.inside&&h===e.inside?e.inside:null;this.get(".insertion-context").textContent=h?l?`Add inside this ${l.group.kind}`:a?`Add after this ${o.kind}`:"Add after these members":"Nothing more can be added here.";let p=this.get(".place-toggle");p.hidden=!(e.inside&&e.after),p.textContent=l?"Add after it instead":"Add inside it instead";for(let u of this.root.querySelectorAll(".add-text, [data-add]"))u.disabled=!h;let g=this.get(".several");return g.disabled=!!this.moving,g.setAttribute("aria-pressed",String(this.several)),g.textContent=this.several?"Done selecting":"Select several",this.get(".select-help").hidden=!this.several,this.get(".empty-hint").hidden=!("children"in i)||i.children.length>0,[t,e.full?"This selection is at a size or nesting limit, so some actions are unavailable.":""].filter(Boolean).join(" ")}};customElements.get("axiomatic-playground")||customElements.define("axiomatic-playground",et);var ci=`:host {
  display: block;
  color: var(--color-text);
  --ink: var(--color-link);
  --paper: var(--color-background);
  --quiet: var(--color-text-aside);
  --line: var(--color-accent);
}
* {
  box-sizing: border-box;
}
[hidden] {
  display: none !important;
}
button,
input,
select {
  font: inherit;
}
button {
  border: 0;
  background: none;
  padding: 8px 0;
  color: var(--ink);
  cursor: pointer;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
button:focus-visible,
input:focus-visible,
select:focus-visible,
summary:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
h1 {
  margin: 0 0 12px;
  font-size: 26px;
  letter-spacing: -0.025em;
}
p {
  line-height: 1.55;
}
.workspace-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
  align-items: start;
  margin-block-end: 24px;
}
.draft-heading {
  min-inline-size: 180px;
  flex: 1 1 260px;
}
.draft-title {
  display: block;
}
.draft-title input {
  font-size: 22px;
  font-weight: 650;
  padding: 6px 0;
  inline-size: 100%;
  border: 0;
  border-bottom: 1px solid transparent;
  background: none;
  color: inherit;
}
.draft-title input:hover,
.draft-title input:focus {
  border-color: var(--line);
}
.draft-picker {
  display: flex;
  gap: 8px;
  align-items: center;
  color: var(--quiet);
  font-size: 13px;
}
select {
  max-inline-size: 240px;
  padding: 6px;
  color: inherit;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 4px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  font-size: 13px;
}
.save-status,
.privacy,
.local-note {
  color: var(--quiet);
  font-size: 12px;
  margin: 6px 0 14px;
}
.save-status {
  min-block-size: 1.5em;
  margin: 0;
  font-size: 0.75rem;
}
.workspace-tools > .actions {
  align-items: baseline;
  gap: 18px;
  font-size: 12px;
}
.workspace-tools .remove-draft {
  color: var(--quiet);
}
.removal {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 20px;
  padding-block: 12px;
  margin-block: 12px 20px;
  border-block: 1px solid var(--line);
  font-size: 13px;
}
.removal-note {
  flex: 1 1 36ch;
  color: var(--quiet);
  margin: 0;
}
.removal-error {
  font-size: 13px;
}
.empty-workspace {
  padding-block: 48px;
  color: var(--quiet);
}
.recovery,
.link-result {
  margin: 12px 0 20px;
  border-inline-start: 2px solid var(--ink);
  padding: 0 16px;
}
.recovery p,
.link-result p {
  margin: 8px 0;
}
.link-result input {
  inline-size: 100%;
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 10px;
  background: var(--paper);
  color: inherit;
  font-size: 13px;
}
.snapshot-surface {
  padding: clamp(18px, 3vw, 40px);
  border: 1px solid var(--line);
  border-radius: 6px;
  margin: 24px 0;
  min-inline-size: 0;
}
.snapshot-surface :is(h3, p) {
  margin: 0;
}
.snapshot-surface [data-axm="Meta"] {
  color: var(--quiet);
}
.snapshot-note {
  color: var(--quiet);
  max-inline-size: 68ch;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  padding: 20px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--line) 35%, var(--paper));
  font:
    13px/1.6 ui-monospace,
    monospace;
}
.sr-only {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
@media (pointer: coarse) {
  button,
  select,
  input {
    min-block-size: 44px;
  }
}
@media (width < 600px) {
  .workspace-tools {
    align-items: start;
  }
  .draft-heading {
    flex-basis: 100%;
  }
  .draft-picker {
    flex-wrap: wrap;
  }
}
`;var C={drafts:20,name:80,characters:2*1024*1024},Gi=600,ji=64,Ki={"too-many-drafts":`This browser keeps at most ${C.drafts} drafts, so a new one was not made. Your drafts are unchanged. A snapshot link keeps this composition without a draft.`,"too-large":"Your drafts would be too large to save in this browser, so this change was not saved. What was saved before is unchanged. A snapshot link keeps this composition without a draft.",name:`A draft's name can have at most ${C.name} characters.`,composition:"A draft can only hold a composition.","unknown-draft":"That draft is not among your drafts.",identity:"A draft needs an identity of its own.","already-restored":"That draft is already among your drafts, so it was not restored again.",width:"A draft's width is a number of pixels."},Ji={"too-many-drafts":`This browser keeps at most ${C.drafts} drafts and already has that many, so the removed draft was not restored. Your drafts are unchanged.`,"too-large":"Restoring the removed draft would make your drafts too large to save in this browser, so it was not restored. Your drafts are unchanged."},F=class extends Error{problem;constructor(e,t=Ki[e]){super(t),this.name="DraftError",this.problem=e}};function pe(n,e,t,i){if(typeof n!="string"||!n||n.length>ji)return"identity";if(typeof e!="string"||e.length>C.name)return"name";let r=Ae(t);return r?typeof i!="number"||!Number.isFinite(i)?"width":{id:n,name:e,copy:r,width:T(i,720)}:"composition"}function Yi(n,e){return n===null?e.length===0:e.some(t=>t.id===n)}function j(n,e){if(e.length>C.drafts)return"too-many-drafts";if(new Set(e.map(i=>i.id)).size!==e.length)return"identity";if(!Yi(n,e))return"unknown-draft";let t={version:1,activeId:n,drafts:e};return JSON.stringify(t).length>C.characters?"too-large":t}function G(n){if(typeof n=="string")throw new F(n);return n}function tt(n){if(!n||typeof n!="object")return;let e=n;if(e.version!==1||!Array.isArray(e.drafts)||e.drafts.length>C.drafts)return;let t=[];for(let r of e.drafts){if(!r||typeof r!="object")return;let{id:s,name:o,copy:a,width:d}=r,c=pe(s,o,a,d);if(typeof c=="string")return;t.push(c)}let i=j(e.activeId,t);return typeof i=="string"?void 0:i}function li(n,e,t,i){let r=G(pe(i,t,{model:e,chosen:["0"],undo:[]},Gi));return G(j(i,[...n?.drafts??[],r]))}function it(n,e,t,i,r){let s=n.drafts.find(a=>a.id===e);if(!s)throw new F("unknown-draft");let o=G(pe(e,r??s.name,t,i));return G(j(n.activeId,n.drafts.map(a=>a===s?o:a)))}function hi(n,e){return e===n.activeId?n:G(j(e,n.drafts))}function pi(n,e){let t=n.drafts.findIndex(o=>o.id===e),i=n.drafts[t];if(!i)throw new F("unknown-draft");let r=n.drafts.filter(o=>o!==i),s=n.activeId===e?(r[t]??r[t-1])?.id??null:n.activeId;return{workspace:G(j(s,r)),removed:{draft:i,index:t}}}function ui(n){if(!n||typeof n!="object")return;let{draft:e,index:t}=n;if(!e||typeof e!="object"||typeof t!="number"||!Number.isInteger(t)||t<0||t>=C.drafts)return;let{id:i,name:r,copy:s,width:o}=e,a=pe(i,r,s,o);if(typeof a!="string")return typeof j(a.id,[a])=="string"?void 0:{draft:a,index:t}}function nt(n,e){let{id:t,name:i,copy:r,width:s}=e.draft,o=G(pe(t,i,r,s)),a=n?.drafts??[];if(a.some(h=>h.id===o.id))throw new F("already-restored");let d=Number.isInteger(e.index)?Math.min(Math.max(e.index,0),a.length):a.length,c=j(o.id,[...a.slice(0,d),o,...a.slice(d)]);if(typeof c=="string")throw new F(c,Ji[c]);return c}var ue="axiomatic-drafts:v1",rt="axiomatic-last-removal:v1",H=class extends Error{},ie=class extends Error{},Vi={read:()=>sessionStorage.getItem(rt),write:n=>{n===null?sessionStorage.removeItem(rt):sessionStorage.setItem(rt,n)}},_i={read:()=>localStorage.getItem(ue),write:n=>localStorage.setItem(ue,n),exclusive:n=>navigator.locks?navigator.locks.request(ue,n):Promise.reject(new Error("Saving drafts needs HTTPS or localhost in a modern browser."))},We=class{environment;removal;constructor(e=_i,t=Vi){this.environment=e,this.removal=t}read(){let e=this.environment.read();if(e===null)return;if(e.length>C.characters)throw new Error("Stored drafts are too large to open.");let t=tt(JSON.parse(e));if(!t)throw new Error("Stored drafts could not be read. They have been left unchanged.");return t}write(e){let t=tt(e);if(!t)throw new Error("These drafts are too large to save. Your previous saved work is unchanged.");return this.environment.write(JSON.stringify(t)),t}locked(e){return this.environment.exclusive(e)}create(e,t,i){return this.locked(()=>{let r=this.read(),s=new Set(r?.drafts.map(h=>h.name)),o=(t.trim()||"Untitled composition").slice(0,72),a=o;for(let h=2;s.has(a);h++)a=`${o} (${h})`;let d=crypto.randomUUID(),c=li(r,e,a,d);return i&&(c=it(c,d,i.copy,i.width,a)),this.write(c)})}save(e,t){return this.locked(()=>{let i=this.read(),r=i?.drafts.find(s=>s.id===e.id);if(!i||!t||JSON.stringify(r)!==JSON.stringify(t))throw new H(r?"This draft changed in another tab. Your edits here are still available.":"This draft was removed in another tab. Your edits here are still available to save as a new draft.");return this.write(it(i,e.id,e.copy,e.width,e.name))})}activate(e){return this.locked(()=>{let t=this.read();if(!t)throw new Error("This saved draft is no longer available.");return this.write(hi(t,e))})}lastRemoval(){let e=this.removal.read();if(e===null)return;if(e.length>C.characters)throw new Error("The removed draft could not be read.");let t=JSON.parse(e),i=t&&typeof t=="object"&&"version"in t&&t.version===1?ui(t):void 0;if(!i)throw new Error("The removed draft could not be read.");let r;try{r=this.read()}catch{}if(!r?.drafts.some(s=>s.id===i.draft.id))return i}remove(e,t=!1){return this.locked(()=>{let i=this.read(),r=i?.drafts.find(d=>d.id===e.id);if(!i||JSON.stringify(r)!==JSON.stringify(e))throw new H(r?"This draft changed in another tab. Your draft has not been removed.":"This draft was already removed in another tab. Your work here is still available.");let s=pi(i,e.id),o;try{o=this.lastRemoval()}catch{if(!t)throw new ie(`The previous Undo removal entry cannot be read. Removing \u201C${e.name||"Untitled composition"}\u201D will replace it.`)}if(o&&!t)try{nt(i,o)}catch{throw new ie(`\u201C${o.draft.name||"Untitled composition"}\u201D cannot currently be restored. Removing \u201C${e.name||"Untitled composition"}\u201D will replace its Undo removal entry.`)}let a=this.removal.read();this.removal.write(JSON.stringify({version:1,...s.removed}));try{return this.write(s.workspace)}catch(d){try{this.removal.write(a)}catch(c){throw new AggregateError([d,c],"The draft was not removed. Storage also refused to recover the previous Undo removal entry.")}throw d}})}undoRemoval(){return this.locked(()=>{let e=this.lastRemoval();if(!e)throw new Error("There is no removed draft to restore in this tab.");let t=this.write(nt(this.read(),e));try{this.removal.write(null)}catch{}return t})}};var Ie=n=>n instanceof Error?n.message:"The action could not be completed.",Xi=`
<section class="editor-view" hidden>
  <div class="workspace-tools">
    <div class="draft-heading"><label class="draft-title"><span class="sr-only">Draft name</span><input maxlength="80" autocomplete="off" placeholder="Untitled composition"></label><p class="save-status" role="status" aria-live="polite"></p></div>
    <label class="draft-picker">Your drafts<select aria-label="Your drafts"></select></label>
    <div class="actions"><button class="new-draft">New draft</button><button class="share">Copy snapshot link</button><button class="remove-draft">Remove draft</button></div>
  </div>
  <div class="removal" hidden><p class="removal-note" role="status"></p><button class="undo-removal">Undo removal</button></div>
  <p class="removal-error" role="alert" hidden></p>
  <div class="replace-removal" hidden><div class="actions"><button class="confirm-removal">Remove and replace Undo</button><button class="cancel-removal">Keep drafts as they are</button></div></div>
  <div class="recovery" hidden><p class="problem" role="alert"></p><div class="actions"><button class="retry">Retry save</button><button class="fork">Save mine as a new draft</button><button class="reload-draft">Load saved draft</button></div></div>
  <div class="link-result" hidden><p class="link-message" role="status"></p><label><span class="sr-only">Snapshot link</span><input class="snapshot-link" readonly></label><p class="local-note"></p></div>
  <div class="editor-host"></div>
  <p class="empty-workspace" hidden>No drafts here yet. Create a new draft, or undo your last removal.</p>
  <p class="privacy">Drafts are saved in this browser. A snapshot link contains a fixed copy of its composition; anyone with the link can open it.</p>
</section>
<section class="snapshot-view" hidden>
  <h1>Composition snapshot</h1>
  <p class="snapshot-note">A fixed copy, adapting to the space on this page. Editing a copy keeps the snapshot and your existing drafts intact.</p>
  <div class="actions"><button class="edit-copy">Edit a copy</button><button class="return-drafts">Return to my drafts</button></div>
  <p class="snapshot-error" role="alert" hidden></p>
  <div class="snapshot-surface"></div>
  <details class="snapshot-source"><summary>See the composition</summary><pre></pre></details>
</section>`,ot=class extends HTMLElement{root=this.attachShadow({mode:"open"});storage=new We;workspace;active;base;editor;pending;saving;blocked=!1;transitioning=!1;routeRevision=0;editorRevision=0;snapshot;mounted;removed;removalChange;abort=new AbortController;connectedCallback(){this.root.innerHTML=`<style>${ci}${V}</style>${Xi}`;let e=(t,i,r)=>this.get(t).addEventListener(i,()=>{r()},{signal:this.abort.signal});e(".new-draft","click",()=>this.newDraft(v(),"Untitled composition")),e(".remove-draft","click",()=>this.changeRemoval(!1)),e(".undo-removal","click",()=>this.changeRemoval(!0)),e(".confirm-removal","click",()=>this.changeRemoval(!1,!0)),e(".cancel-removal","click",()=>{this.removalError(),this.get(".remove-draft").focus()}),e(".draft-picker select","change",()=>this.chooseDraft(this.get(".draft-picker select").value)),e(".draft-title input","input",()=>{!this.active||this.editor?.isMoving||(this.active={...this.active,name:this.get(".draft-title input").value},this.queue(this.active))}),e(".share","click",()=>this.share()),e(".retry","click",async()=>{if(!this.base&&this.active){await this.retryUnsaved();return}this.blocked=!1,this.get(".recovery").hidden=!0,this.active&&this.queue(this.active),await this.flush()}),e(".fork","click",()=>this.active&&this.newDraft(this.active.copy.model,`${this.active.name||"Untitled"} copy`,!0,this.routeRevision,this.active)),e(".reload-draft","click",()=>this.loadSaved()),e(".edit-copy","click",()=>this.snapshot&&this.newDraft(this.snapshot,"Snapshot copy",!0)),e(".return-drafts","click",()=>this.returnToDrafts()),window.addEventListener("hashchange",()=>{this.route()},{signal:this.abort.signal}),window.addEventListener("storage",t=>{t.key===ue&&this.observeStorage()},{signal:this.abort.signal}),window.addEventListener("beforeunload",t=>{(this.pending||this.saving||this.blocked)&&(t.preventDefault(),t.returnValue="")},{signal:this.abort.signal}),this.route()}disconnectedCallback(){this.abort.abort(),this.mounted?.dispose()}get(e){let t=this.root.querySelector(e);if(!t)throw new Error(`Missing workspace control ${e}`);return t}status(e){this.get(".save-status").textContent=e}controls(){let e=!!this.editor?.isMoving;this.editor&&(this.editor.inert=this.transitioning),this.get(".draft-picker select").disabled=e||this.blocked||!!this.saving||this.transitioning||!this.workspace?.drafts.length,this.get(".new-draft").disabled=e||this.blocked||!!this.saving||this.transitioning,this.get(".draft-title input").disabled=e||!this.active||this.transitioning,this.get(".share").disabled=e||!this.active||this.transitioning,this.get(".remove-draft").disabled=!this.base||e||this.blocked||!!this.saving||this.transitioning,this.get(".undo-removal").disabled=!this.removed||e||this.blocked||!!this.saving||this.transitioning,this.get(".confirm-removal").disabled=!this.base||e||this.blocked||!!this.saving||this.transitioning,this.get(".edit-copy").disabled=!this.snapshot||this.blocked||this.transitioning,this.get(".return-drafts").disabled=this.transitioning}problem(e){this.blocked=!0,this.status("Not saved \u2014 your edits are still here."),this.get(".problem").textContent=Ie(e),this.get(".recovery").hidden=!1,this.get(".reload-draft").disabled=!this.base,this.get(".reload-draft").textContent=this.base&&!this.workspace?.drafts.some(t=>t.id===this.base.id)?"Close removed draft":"Load saved draft",this.get(".retry").hidden=e instanceof H,this.controls()}list(){let e=this.get(".draft-picker select"),t=[...this.workspace?.drafts??[]];if(this.active&&!t.some(i=>i.id===this.active.id)&&t.push(this.active),e.replaceChildren(...t.map(i=>{let r=document.createElement("option");return r.value=i.id,r.textContent=i.name||"Untitled composition",r})),!this.active&&t.length){let i=document.createElement("option");i.value="",i.textContent="Choose a draft",i.disabled=!0,e.prepend(i)}e.value=this.active?.id??""}open(e,t=!0){this.editorRevision++,this.removalError(),this.active=e,this.base=t?e:void 0,this.pending=void 0,this.blocked=!1,this.get(".recovery").hidden=!0,this.get(".link-result").hidden=!0,this.get(".empty-workspace").hidden=!0,this.get(".draft-title input").value=e.name,this.list();let i=!0,r=document.createElement("axiomatic-playground");r.setAttribute("standalone",""),r.initialState={copy:e.copy,width:e.width},r.addEventListener("composition-change",s=>{if(i||this.editor!==r||!this.active)return;let o=s.detail;this.active={...this.active,copy:o.copy,width:o.width},this.queue(this.active)}),r.addEventListener("composition-interaction",()=>this.controls()),this.editor=r,this.get(".editor-host").replaceChildren(r),i=!1,this.get(".editor-view").hidden=!1,this.get(".snapshot-view").hidden=!0,this.mounted?.dispose(),this.mounted=void 0,this.status(t?"Saved in this browser":"Not saved \u2014 your edits are still here."),this.controls()}emptyWorkspace(){this.editorRevision++,this.removalError(),this.editor=void 0,this.active=void 0,this.base=void 0,this.pending=void 0,this.blocked=!1,this.get(".editor-host").replaceChildren(),this.get(".draft-title input").value="",this.get(".recovery").hidden=!0,this.get(".link-result").hidden=!0,this.get(".empty-workspace").hidden=!1,this.get(".editor-view").hidden=!1,this.get(".snapshot-view").hidden=!0,this.mounted?.dispose(),this.mounted=void 0,this.list(),this.status("No saved drafts"),history.replaceState(null,"",location.pathname),this.controls()}removalError(e){this.get(".removal-error").hidden=!e,this.get(".removal-error").textContent=e?Ie(e):"",this.get(".replace-removal").hidden=!(e instanceof ie)}refreshRemoval(){try{this.removed=this.storage.lastRemoval(),this.get(".removal").hidden=!this.removed,this.get(".removal-note").textContent=this.removed?`Removed \u201C${this.removed.draft.name||"Untitled composition"}\u201D. Undo removal is available in this tab until you remove another draft or close the tab.`:"",this.get(".empty-workspace").textContent=this.workspace?.drafts.length&&!this.editor?"Choose a draft above to continue working.":this.removed?"No saved drafts. Create a new draft, or undo your last removal.":"No saved drafts. Create a new draft to begin."}catch(e){this.removed=void 0,this.get(".removal").hidden=!0,this.get(".removal-error").hidden&&this.removalError(e)}this.controls()}openWorkspace(e){this.workspace=e;let t=e.drafts.find(i=>i.id===e.activeId);t?(this.open(t),history.replaceState(null,"",`#draft=${t.id}`)):this.emptyWorkspace(),this.refreshRemoval()}changeRemoval(e,t=!1){if(this.removalChange||this.blocked||this.transitioning||this.editor?.isMoving||(e?!this.removed:!this.base))return;let i=this.performRemoval(e,t);return this.removalChange=i,i.finally(()=>{this.removalChange=void 0}),i}async performRemoval(e,t){let i=this.routeRevision;this.transitioning=!0,this.controls(),this.removalError();let r=!1,s=!1;try{if(await this.flush(),this.blocked||i!==this.routeRevision)return;let o=e?await this.storage.undoRemoval():await this.storage.remove(this.base,t);if(i!==this.routeRevision){this.workspace=o,this.editorRevision++,this.editor=void 0,this.active=void 0,this.base=void 0,this.pending=void 0,this.blocked=!1,this.get(".editor-host").replaceChildren();return}this.openWorkspace(o),e&&this.status("Draft restored. Saved in this browser."),r=!0}catch(o){if(i!==this.routeRevision)return;s=!0,o instanceof H||this.removalError(o),this.observeStorage(),this.refreshRemoval()}finally{this.transitioning=!1,this.controls(),r&&i===this.routeRevision?this.get(e?".draft-title input":".undo-removal").focus():s&&i===this.routeRevision&&this.get(this.get(".replace-removal").hidden?this.blocked?".fork":e?".undo-removal":".remove-draft":".cancel-removal").focus()}}queue(e){JSON.stringify(e)===JSON.stringify(this.base)&&!this.pending||(this.pending=e,!(this.blocked||this.saving)&&(this.status("Saving\u2026"),this.saving=this.drain().finally(()=>{this.saving=void 0,this.controls(),this.blocked||this.observeStorage(),this.pending&&!this.blocked&&this.queue(this.pending)}),this.controls()))}async drain(){let e=this.editorRevision;for(;this.pending&&!this.blocked;){let t=this.pending;this.pending=void 0;try{let i=await this.storage.save(t,this.base);if(e!==this.editorRevision)return;this.workspace=i,this.base=i.drafts.find(r=>r.id===t.id),this.list(),this.pending||this.status("Saved in this browser")}catch(i){if(e!==this.editorRevision)return;this.pending??=t,this.problem(i)}}}async flush(){this.editor?.finishEditing(),await this.saving}async retryUnsaved(){if(!this.active||this.transitioning)return;let e=this.active;this.transitioning=!0,this.controls();try{this.workspace=await this.storage.create(e.copy.model,e.name,e);let t=this.workspace.drafts.find(i=>i.id===this.workspace.activeId);this.open(t),history.replaceState(null,"",`#draft=${t.id}`)}catch(t){this.problem(t)}finally{this.transitioning=!1,this.controls()}}async newDraft(e,t,i=!1,r=this.routeRevision,s){if(this.blocked&&this.editor&&e!==this.active?.copy.model){this.showSnapshot(e,"Your current draft has unsaved changes. Return to your drafts to save them before editing this copy.");return}if(!(this.transitioning||this.editor?.isMoving||this.blocked&&!i)){this.transitioning=!0,this.controls();try{if(await this.flush(),r!==this.routeRevision||this.blocked&&!i)return;if(this.blocked&&this.editor&&e!==this.active?.copy.model){this.showSnapshot(e,"Your current draft has unsaved changes. Return to your drafts to save them before editing this copy.");return}let o=await this.storage.create(e,t.slice(0,80),s);if(r!==this.routeRevision)return;this.workspace=o;let a=this.workspace.drafts.find(d=>d.id===this.workspace.activeId);this.open(a),history.replaceState(null,"",`#draft=${a.id}`),this.get(".draft-title input").focus()}catch(o){if(r!==this.routeRevision)return;(!this.editor||i&&!this.blocked)&&this.open({id:crypto.randomUUID(),name:t,copy:{...N(e),chosen:["0"]},width:600},!1),this.problem(o)}finally{this.transitioning=!1,this.controls()}}}async chooseDraft(e,t=!1){if(this.transitioning||this.editor?.isMoving)return;let i=this.routeRevision;this.transitioning=!0,this.controls();try{if(t)await this.saving;else if(await this.flush(),this.blocked)return;if(i!==this.routeRevision)return;let r=await this.storage.activate(e);if(i!==this.routeRevision)return;this.workspace=r;let s=r.drafts.find(o=>o.id===e);this.open(s),history.replaceState(null,"",`#draft=${e}`)}catch(r){this.problem(r)}finally{this.transitioning=!1,this.controls()}}async loadSaved(){if(!this.base||this.transitioning||this.editor?.isMoving)return;let e=this.routeRevision,t=this.base;try{if(await this.saving,e!==this.routeRevision)return;let i=this.storage.read();i?.drafts.some(r=>r.id===t.id)?await this.chooseDraft(t.id,!0):(this.openWorkspace(i??{version:1,activeId:null,drafts:[]}),this.get(this.active?".draft-title input":".new-draft").focus())}catch(i){this.problem(i)}}observeStorage(){try{let e=this.storage.read();if(this.workspace=e,this.base&&!this.saving){let t=e?.drafts.find(i=>i.id===this.base.id);if(JSON.stringify(t)!==JSON.stringify(this.base)){this.problem(new H(t?"This draft changed in another tab. Keep your edits as a new draft, or load the saved version.":"This draft was removed in another tab. Save your work as a new draft, or close this editor to return to saved drafts."));return}}this.workspace=e,this.list(),!this.editor&&!this.get(".editor-view").hidden&&e?.drafts.length&&this.status("Choose a saved draft, or create a new one."),this.refreshRemoval()}catch(e){this.editor&&this.problem(e)}}async route(){let e=++this.routeRevision,t=location.hash.slice(1);if(await this.removalChange,e===this.routeRevision&&(this.removalError(),this.refreshRemoval(),this.editor?.prepareToLeave(),await this.flush(),e===this.routeRevision)){if(t.startsWith("snapshot=")||t.startsWith("edit=")){try{let i=Xt(t.slice(t.indexOf("=")+1));t.startsWith("edit=")?await this.newDraft(i,"From the guide",!0,e):this.showSnapshot(i)}catch(i){this.showSnapshot(void 0,Ie(i))}return}if(this.editor&&!t.startsWith("draft=")){this.observeStorage(),this.active&&this.base&&history.replaceState(null,"",`#draft=${this.active.id}`),this.get(".editor-view").hidden=!1,this.get(".snapshot-view").hidden=!0,this.mounted?.dispose(),this.mounted=void 0;return}if(this.editor&&this.blocked){this.get(".editor-view").hidden=!1,this.get(".snapshot-view").hidden=!0;return}try{this.workspace=this.storage.read();let i=t.startsWith("draft=")?t.slice(6):this.workspace?.activeId,r=this.workspace?.drafts.find(s=>s.id===i);r?(this.open(r),history.replaceState(null,"",`#draft=${r.id}`)):this.workspace?.drafts.length?this.openWorkspace(this.workspace):this.workspace?this.emptyWorkspace():await this.newDraft(v(),"Untitled composition")}catch(i){this.open({id:crypto.randomUUID(),name:"Untitled composition",copy:{...N(v()),chosen:["0"]},width:600},!1),this.problem(i)}}}showSnapshot(e,t){this.snapshot=e,this.get(".editor-view").hidden=!0,this.get(".snapshot-view").hidden=!1,this.get(".snapshot-error").hidden=!t,this.get(".snapshot-error").textContent=t??"",this.get(".edit-copy").disabled=!e||this.blocked,this.get(".snapshot-source").hidden=!e,this.get(".snapshot-surface").hidden=!e,this.mounted?.dispose(),this.mounted=void 0,this.get(".snapshot-surface").replaceChildren(),e&&(this.mounted=X(this.get(".snapshot-surface"),e),this.get(".snapshot-source pre").textContent=W(e).map(i=>i.tokens.map(r=>r.text).join("")).join(`
`))}async returnToDrafts(){history.replaceState(null,"",location.pathname),await this.route()}async share(){if(!this.editor||this.editor.isMoving)return;let e=this.editor.finishEditing();if(e)try{let t=He("snapshot",$e(e.copy.model)).href,i=this.get(".snapshot-link");i.value=t,i.parentElement.hidden=!1,this.get(".link-result").hidden=!1,this.get(".local-note").textContent=["localhost","127.0.0.1","[::1]"].includes(location.hostname)?"This link works on this computer while the local server is running. Sharing across devices will be available after hosting.":"This is a fixed copy. Later edits to your draft leave this link unchanged.";try{await navigator.clipboard.writeText(t),this.get(".link-message").textContent="Snapshot link copied."}catch{this.get(".link-message").textContent="Copy this link to share the snapshot.",i.focus(),i.select()}}catch(t){this.get(".link-result").hidden=!1,this.get(".link-message").textContent=Ie(t),this.get(".snapshot-link").value="",this.get(".snapshot-link").parentElement.hidden=!0,this.get(".local-note").textContent=""}}};customElements.get("axiomatic-workspace")||customElements.define("axiomatic-workspace",ot);var mi=`
<div id="stage">
  <div id="width-probe"></div>
  <div id="viewport">
    <div class="bar">
      <label class="wording">Wording
        <select id="wording">
          <option value="short">Short</option>
          <option value="original" selected>Original</option>
          <option value="long">Long</option>
        </select>
      </label>
      <label class="width">
        <span class="sr-only">Example width in pixels</span>
        <input id="width" type="number" inputmode="numeric" min="160" max="720" step="1">
        <span aria-hidden="true">px</span>
      </label>
    </div>
    <div class="frame">
      <div class="panel" role="group" aria-labelledby="unbroken-choice">
        <p class="choice" id="unbroken-choice">Beside the link, keep the summary <b>on one line</b></p>
        <div class="pair" data-policy="unbroken">
          <p class="summary"></p>
          <a href="https://axioms.design/#session">Open investigation session</a>
        </div>
      </div>
      <div class="panel" role="group" aria-labelledby="bounded-choice">
        <p class="choice" id="bounded-choice">Beside the link, let the summary wrap <b>within <abbr title="30 times the width of the digit 0 in this font">30ch</abbr></b></p>
        <div class="measure" aria-hidden="true"><span></span></div>
        <div class="pair" data-policy="bounded">
          <p class="summary"></p>
          <a href="https://axioms.design/#session">Open investigation session</a>
        </div>
      </div>
      <input id="grip" type="range" min="160" max="720" step="8" value="550" aria-label="Example width" aria-controls="viewport" title="Drag or use the arrow keys to change the width" autocomplete="off">
      <span class="grip-mark" aria-hidden="true"></span>
    </div>
  </div>
</div>
`;var fi=`:host {
  display: block;
  margin: 1.5rem 0 2rem;
  color: var(--text);
  font: inherit;
  font-size: 1rem;
  --text: var(--color-text, #26332c);
  --ink: var(--color-link, #386d98);
  --line: var(--color-accent, #dce3db);
  --paper: var(--color-background, #fff);
  --quiet: var(--color-text-aside, #64706a);
  /* This experiment's bound on the summary. The second panel's label names
     the same value. */
  --prose-measure: 30ch;
  /* The strip beside the examples that belongs to the grip. */
  --grip-lane: 28px;
}
* {
  box-sizing: border-box;
}
p {
  margin: 0;
}

.pair {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 24px;
}
/* Flex collects lines using each member's hypothetical width before
   shrinking it. With exactly two members, a wrap puts the link below. */
.pair > * {
  flex: 0 1 auto;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
/* The unbounded summary contributes its full one-line width.
   The cap applies on either line and a shorter summary stays short. */
.pair[data-policy="bounded"] > .summary {
  max-inline-size: var(--prose-measure);
}

/* The summary and the measure's mark share one font, so that \`ch\` is the
   same length in both. */
.pair,
.measure {
  font-size: 0.875em;
  line-height: 1.5;
}
/* The bound, drawn once above the bounded summary. It is as long as the
   measure whatever the pair is doing. Where the pair is narrower than the
   measure, the mark runs off the edge instead of ending early. */
.measure {
  overflow: hidden;
  margin-block-end: 6px;
}
.measure span {
  display: block;
  inline-size: var(--prose-measure);
  block-size: 5px;
  border: solid var(--quiet);
  border-width: 1px 1px 0;
  opacity: 0.7;
}

.pair a {
  color: var(--ink);
  text-decoration-thickness: 1px;
  text-underline-offset: 0.2em;
  border-radius: 2px;
}
.pair a:hover {
  text-decoration-thickness: 2px;
}

/* The stage is all the space the page offers. Its end padding is the grip's
   own lane, so the grip never lies over a link or a control. */
#stage {
  padding-inline-end: var(--grip-lane);
}
/* The controller observes the width available inside the grip lane. */
#width-probe {
  block-size: 0;
}
#viewport {
  inline-size: min(100%, var(--example-width, 550px));
}

.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  min-block-size: 32px;
  color: var(--quiet);
  font-size: 0.8125em;
}
.bar label {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
select,
input {
  font: inherit;
}
.bar .width {
  gap: 3px;
  font-variant-numeric: tabular-nums;
}
.width input {
  field-sizing: content;
  inline-size: 4ch;
  min-inline-size: 3ch;
  max-inline-size: 5ch;
  border: 0;
  border-bottom: 1px solid transparent;
  background: transparent;
  color: inherit;
  text-align: end;
  padding: 3px 0;
  appearance: textfield;
}
.width input:hover,
.width input:focus {
  border-bottom-color: var(--line);
}
.width input::-webkit-inner-spin-button {
  appearance: none;
}

/* Both panels have the same padding inside one frame, so each pair is
   offered exactly the same inline size. */
.frame {
  position: relative;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--paper);
}
.panel {
  padding: 14px 20px 18px;
}
.panel + .panel {
  border-block-start: 1px solid var(--line);
}
/* What the author asked for. The words that differ between the two are in
   the text color; the rest is quiet. */
.choice {
  margin-block-end: 10px;
  color: var(--quiet);
  font-size: 0.8125em;
  line-height: 1.5;
}
.choice b {
  color: var(--text);
  font-weight: 600;
}
.choice abbr {
  text-decoration: underline dotted;
  text-underline-offset: 0.2em;
  cursor: help;
}

/* The native range grip fills its lane beside the frame, for the height of
   both panels. A decorative sibling renders the grip bar across all engines. */
#grip {
  anchor-name: --prose-fit-grip;
  position: absolute;
  inset-block: 0;
  inset-inline-start: calc(100% + 1px);
  inline-size: var(--grip-lane);
  block-size: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  border-radius: 3px;
  color: var(--quiet);
  cursor: ew-resize;
  touch-action: pan-y;
  -webkit-appearance: none;
  appearance: none;
}
#grip::-webkit-slider-runnable-track,
#grip::-moz-range-track {
  background: transparent;
  border: 0;
}
#grip::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  inline-size: 0;
  block-size: 0;
  border: 0;
  background: transparent;
}
#grip::-moz-range-thumb {
  inline-size: 0;
  block-size: 0;
  border: 0;
  background: transparent;
}
.grip-mark {
  position: absolute;
  inset-block: 0;
  inset-inline-start: calc(100% + 1px);
  inline-size: var(--grip-lane);
  pointer-events: none;
  color: var(--quiet);
}
.grip-mark::after {
  content: "";
  position: absolute;
  inset-block-start: 50%;
  inset-inline: 0;
  margin-inline: auto;
  translate: 0 -50%;
  inline-size: 5px;
  block-size: 28px;
  border-inline: 1px solid currentColor;
  opacity: 0.55;
}
#grip:hover + .grip-mark::after,
#grip:focus-visible + .grip-mark::after,
#grip[data-dragging="true"] + .grip-mark::after {
  opacity: 1;
  color: var(--ink);
}
/* Keep the mark under the pointer while a drag changes the panels' height.
   The width control reports the pointer's position as \`--grip-y\`. */
@supports (left: anchor(--prose-fit-grip center)) {
  #grip[data-dragging="true"] + .grip-mark::after {
    position: fixed;
    inset-inline: auto;
    margin-inline: 0;
    top: var(--grip-y);
    left: anchor(--prose-fit-grip center);
    translate: -50% -50%;
  }
}

a:focus-visible,
select:focus-visible,
input:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
/* Inside its lane, so the ring does not cover the frame's edge. */
#grip:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -3px;
}

.sr-only {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

@media (pointer: coarse) {
  :host {
    --grip-lane: 44px;
  }
  .bar label {
    align-items: center;
    min-block-size: 44px;
  }
}
@media (forced-colors: active) {
  .grip-mark {
    color: ButtonText;
  }
  #grip:focus-visible + .grip-mark::after {
    color: Highlight;
  }
  .measure span {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
`;var gi="Request-log queries exceed the 30-second runtime budget.",Qi={short:"Request-log queries timed out.",original:gi,long:`${gi} The remediation plan is to bound the request-log query.`},st=class extends HTMLElement{root=this.attachShadow({mode:"open"});requestedWidth=550;disconnect;constructor(){super(),this.root.innerHTML=`<style>${fi}</style>${mi}`}connectedCallback(){let e=this.root.getElementById("viewport"),t=this.root.getElementById("grip"),i=this.root.getElementById("width"),r=this.root.getElementById("wording"),s=new AbortController,o=720,a=()=>{let u=Qi[r.value];for(let f of this.root.querySelectorAll(".summary"))f.textContent=u},d=()=>Math.min(this.requestedWidth,o),c=()=>{i.value=String(d())},h=(u=!1)=>{let f=d();t.value=String(f),t.setAttribute("aria-valuetext",`${f} pixels`),(u||this.root.activeElement!==i)&&c()},l=(u,f,x)=>{Number.isFinite(u)&&(this.requestedWidth=T(u,f),e.style.setProperty("--example-width",`${this.requestedWidth}px`),h(x))};t.addEventListener("input",()=>{Number.isFinite(t.valueAsNumber)&&l(t.valueAsNumber,o,!0)},{signal:s.signal}),t.addEventListener("keydown",u=>{let f=getComputedStyle(e).direction==="rtl"?-1:1;if(u.key==="Home"){u.preventDefault(),l(160,o,!0);return}if(u.key==="End"){u.preventDefault(),l(o,o,!0);return}if(!u.shiftKey)return;let x=32;u.key==="ArrowRight"||u.key==="ArrowUp"?(u.preventDefault(),l(d()+x*(u.key==="ArrowRight"?f:1),o,!0)):(u.key==="ArrowLeft"||u.key==="ArrowDown")&&(u.preventDefault(),l(d()-x*(u.key==="ArrowLeft"?f:1),o,!0))},{signal:s.signal}),r.addEventListener("change",a,{signal:s.signal}),a(),l(this.requestedWidth,o,!0);let p=Y({handle:t,viewport:e,input:i,limit:()=>o,request:(u,f,x=o)=>l(u,x,p.dragging),restore:c,signal:s.signal}),g=new ResizeObserver(([u])=>{let f=u.contentBoxSize[0].inlineSize;o=Math.min(720,Math.floor(f)),i.min=String(Math.min(160,o)),i.max=String(o),t.min=i.min,t.max=i.max,h()});g.observe(this.root.getElementById("width-probe")),this.disconnect=()=>{p.cancel(),s.abort(),g.disconnect()}}disconnectedCallback(){this.disconnect?.()}};customElements.get("axiomatic-prose-fit")||customElements.define("axiomatic-prose-fit",st);var re=600,at=!1;try{let n=Number(sessionStorage.getItem("axiomatic-example-width"));n>=160&&n<=720&&(re=n)}catch{}var ne=new Set,dt='<span class="author-status" role="status" aria-live="polite"></span>',ct='<span class="history"><button class="undo-action" type="button" hidden>Undo</button><button class="reset-action" type="button" hidden>Start over</button></span>',vi=`<fieldset class="arrangement"><legend class="arrangement-label"></legend><span class="arrangement-options">${A.map(n=>`<label><input type="radio" name="arrangement" value="${n}">${n}</label>`).join("")}</span></fieldset>`,bi='<button class="group-action" type="button">Group</button><button class="ungroup-action" type="button" hidden>Ungroup</button>',en={grouping:`<div class="authoring" role="group" aria-label="Edit grouping">${dt}${bi}${ct}</div>`,arrangement:`<div class="authoring" role="group" aria-label="Edit arrangement">${vi}${dt}${ct}</div>`,composition:`<div class="authoring combined" role="group" aria-label="Edit composition">${vi}<div class="composition-actions">${bi}<button class="clear-action" type="button" hidden>Clear selection</button></div>${dt}${ct}</div>`};function tn(){try{sessionStorage.setItem("axiomatic-example-width",String(re))}catch{}}function nn(n,e=!0){re=n,e&&tn();for(let t of ne)t.receiveWidth(n)}var lt=class extends HTMLElement{root=this.attachShadow({mode:"open"});name="flat";model=M("flat");exercise;editing;chosen=[];undo=[];width=re;linked=!0;structure=!1;selected;pinned;sourceColumns=80;characterWidth=7.2;sourceInlineSize=0;mounted;modes=new Map;modeObserver=new MutationObserver(()=>this.refreshModes());observer;sourceObservation;readouts;frame;viewport;input;handle;code;inspected;captionObserver=new ResizeObserver(()=>this.refreshCaption());abort;widthControl;connectedCallback(){let e=this.getAttribute("example"),t=we.find(o=>o===e);if(!t)throw new Error(`Unknown example ${e}`);this.name=t,this.model=M(this.name),this.exercise=this.getAttribute("exercise")||void 0;let i=this.getAttribute("edits")??"grouping";if(i!=="grouping"&&i!=="arrangement"&&i!=="composition")throw new Error(`Unknown edits ${i}`);if(!this.exercise&&this.hasAttribute("edits"))throw new Error("An example with edits needs an exercise name");if(this.editing=this.exercise?i:void 0,this.exercise){let o=this.editing==="arrangement"?Mt:this.editing==="composition"?At:Ct,a=this.model;try{let d=JSON.parse(sessionStorage.getItem(`axiomatic-exercise:v1:${this.exercise}`)||"null");this.model=o(d?.model,a)??a,this.undo=Array.isArray(d?.undo)?d.undo.slice(-25).map(c=>{let h=c&&typeof c=="object"&&"model"in c?c:{model:c,chosen:[]},l=o(h.model,a);return l?{model:l,chosen:de("chosen"in h?h.chosen:[],l)}:void 0}).filter(c=>!!c):[],this.editing==="composition"&&(this.chosen=[...de(d?.chosen,this.model)])}catch{}}if(this.editing==="arrangement"&&"children"in this.model){let o=this.model.children.findIndex(a=>"children"in a);this.chosen=[o<0?"0":`0.${o}`]}this.abort=new AbortController;let r=this.abort.signal;if(this.root.innerHTML=`<style>${fe}${V}${Ce}${ge}</style><div class="stage"><div class="viewport"><div class="bar"><button class="structure" type="button" aria-pressed="false">Show structure</button><div class="tools"><button class="link" type="button" aria-pressed="true" title="Resize linked examples together">Linked</button><label class="width"><span class="sr-only">Example width</span><input type="number" min="${160}" max="${720}" step="1"><span aria-hidden="true">px</span></label></div></div><div class="frame"><div class="rendered"></div><div class="resize" aria-hidden="true" title="Drag to resize. Edit the width field for keyboard control."></div></div></div></div><div class="caption"><span class="selection"></span><span class="note"></span></div>${this.name==="switcher"?'<label class="edit">Second item label<input value="Run lasted 4m 1s" maxlength="90"></label>':""}${this.editing?en[this.editing]:""}<pre aria-label="Composition"><code></code></pre>`,this.frame=this.get(".frame"),this.viewport=this.get(".viewport"),this.input=this.get(".width input"),this.handle=this.get(".resize"),this.code=this.get("code"),this.readouts=new J(this.get(".stage"),this.viewport,this.input,this.get(".note"),()=>[...this.modes.values()]),this.editing){this.root.host.classList.add("editable");for(let[o,a]of[[".undo-action",()=>this.undoEdit()],[".reset-action",()=>this.startOver()]]){let d=this.get(o);d.addEventListener("click",()=>{let c=this.root.activeElement===d;a(),this.editing!=="grouping"&&c&&(d.hidden||d instanceof HTMLButtonElement&&d.disabled)&&this.focusArrangement()},{signal:r})}}(this.editing==="arrangement"||this.editing==="composition")&&this.get(".arrangement").addEventListener("change",o=>{let a=P(this.model,this.chosen),d=o.target.value;if(!a||!S(d))return;let c=Se(this.model,a.path,d);c!==this.model&&this.commit(c,{chosen:[a.path]})},{signal:r}),this.editing==="composition"&&this.get(".clear-action").addEventListener("click",()=>{let o=this.chosen[0]??"0";this.chosen=[],this.select(void 0),this.updateAuthoring("Selection cleared. Choose a member or a group."),this.code.querySelector(`.code-name[data-path="${o}"]`)?.focus({preventScroll:!0})},{signal:r}),(this.editing==="grouping"||this.editing==="composition")&&(this.get(".group-action").addEventListener("click",()=>{if(I(this.model,this.chosen))return;let o=[...this.chosen],a=Math.min(...o.map(c=>Number(c.split(".").at(-1)))),d=`${b(o[0])}.${a}`;this.commit(St(this.model,o),{message:"Grouped. Neighbors outside this group remain separate members.",focus:d,chosen:[d]})},{signal:r}),this.get(".ungroup-action").addEventListener("click",()=>{let o=this.chosen[0];if(!o||!this.canUngroup())return;let a=m(this.model,o);if(!("children"in a))return;let d=Number(o.split(".").at(-1));this.commit(Ee(this.model,o),{message:"Ungrouped. The members keep their reading order.",focus:o,chosen:a.children.map((c,h)=>`${b(o)}.${d+h}`)})},{signal:r})),this.get(".link").addEventListener("click",()=>{this.linked=!this.linked,this.get(".link").setAttribute("aria-pressed",String(this.linked)),this.get(".link").textContent=this.linked?"Linked":"Independent",this.linked?(ne.add(this),this.receiveWidth(re),this.setStructure(at)):ne.delete(this)},{signal:r}),this.get(".structure").addEventListener("click",()=>{let o=!this.structure;if(this.linked){at=o;for(let a of ne)a.setStructure(o)}else this.setStructure(o)},{signal:r}),this.widthControl=Y({handle:this.handle,viewport:this.viewport,input:this.input,limit:()=>this.limit(),request:(o,a,d)=>this.setWidth(o,a,d),restore:()=>this.readouts?.refreshWidth(),signal:r}),this.root.querySelector(".edit input")?.addEventListener("input",o=>{this.model=M(this.name,o.target.value),this.render()},{signal:r}),this.frame.addEventListener("pointermove",o=>{if(this.widthControl?.dragging||!this.structure||!(o.target instanceof Element))return;let a=o.target.closest(".node,.leaf");a?.dataset.path&&this.select(a.dataset.path)},{signal:r}),this.code.addEventListener("pointerover",o=>{if(this.structure&&o.target instanceof Element){let a=o.target.closest("[data-path]")?.dataset.path;a&&this.select(a)}},{signal:r}),this.code.addEventListener("focusin",o=>{this.structure&&o.target instanceof HTMLElement&&o.target.dataset.path&&this.select(o.target.dataset.path),o.target instanceof HTMLElement&&o.target.classList.contains("code-name")&&this.rove(o.target.dataset.path)},{signal:r}),this.code.addEventListener("click",o=>{if(o.target instanceof Element){let a=o.target.closest("[data-path]")?.dataset.path;if(a&&this.exercise){this.choose(a);return}a&&(this.setStructure(!0),this.pinned=a,this.select(a))}},{signal:r}),this.frame.addEventListener("click",o=>{if((this.structure||this.exercise)&&o.target instanceof Element){let a=o.target.closest(".node,.leaf")?.dataset.path;if(a&&this.exercise){this.choose(a);return}a&&(this.pinned=a,this.select(a))}},{signal:r}),this.frame.addEventListener("pointerleave",()=>this.select(this.inspectionFallback()),{signal:r}),this.code.addEventListener("pointerleave",()=>this.select(this.inspectionFallback()),{signal:r}),this.code.addEventListener("focusout",o=>{(!(o.relatedTarget instanceof Node)||!this.code.contains(o.relatedTarget))&&this.select(this.inspectionFallback())},{signal:r}),this.root.addEventListener("keydown",o=>{let a=o;if(a.key==="Escape"&&(this.pinned=void 0,this.select(void 0),this.editing)){let d=this.root.activeElement?.closest(this.editing==="composition"?".authoring":".arrangement")!=null;this.chosen=[],this.updateAuthoring(this.editing==="grouping"?"Selection cleared.":void 0),d&&this.focusArrangement()}if((this.structure||this.exercise)&&(a.key==="ArrowUp"||a.key==="ArrowDown")&&o.target instanceof HTMLElement&&o.target.classList.contains("code-name")){let d=[...this.code.querySelectorAll(".code-name")],c=d.indexOf(o.target),h=d[c+(a.key==="ArrowDown"?1:-1)];a.preventDefault(),h&&h.focus()}},{signal:r}),this.sourceObservation=z(this.get("pre")),this.observer=new ResizeObserver(o=>{for(let a of o)a.target===this.sourceObservation?.target&&(this.sourceInlineSize=a.contentBoxSize[0].inlineSize,this.fitSource())}),this.observer.observe(this.sourceObservation.target),this.modeObserver.observe(this.get(".rendered"),{attributes:!0,subtree:!0,attributeFilter:[_]}),this.linked&&(ne.add(this),this.width=re,this.structure=at),this.render(),this.setStructure(this.structure);let s=()=>{if(r.aborted)return;let o=document.createElement("canvas").getContext("2d");o&&(o.font=getComputedStyle(this.get("pre")).font,this.characterWidth=o.measureText("0").width||7.2),this.fitSource()};document.fonts.addEventListener("loadingdone",s,{signal:r}),document.fonts.ready.then(s)}disconnectedCallback(){this.abort?.abort(),this.observer?.disconnect(),this.sourceObservation?.dispose(),this.readouts?.disconnect(),this.modeObserver.disconnect(),this.mounted?.dispose(),this.mounted=void 0,this.captionObserver.disconnect(),this.inspected=void 0,ne.delete(this),this.widthControl?.cancel(),this.widthControl=void 0}get(e){let t=this.root.querySelector(e);if(!t)throw new Error(`Missing ${e}`);return t}snapshot(){return this.model}receiveWidth(e){this.width=e,this.viewport.style.inlineSize=`${e}px`}limit(){return this.readouts?.maximum??720}setWidth(e,t=!0,i=this.limit()){if(!Number.isFinite(e)){this.readouts?.refreshWidth();return}this.width=T(e,i),this.linked?nn(this.width,t):this.receiveWidth(this.width)}render(){let e=this.get(".rendered");this.mounted?this.mounted.update(this.model):this.mounted=X(e,this.model),be(e),this.renderCode(),this.refreshModes(),this.readouts?.observeComposition(e),this.exercise?this.updateAuthoring():this.updateInspection(),this.receiveWidth(this.width)}fitSource(){if(!this.sourceInlineSize)return;let e=Math.max(16,Math.min(80,Math.floor(this.sourceInlineSize/this.characterWidth)));if(e===this.sourceColumns)return;this.sourceColumns=e;let t=this.root.activeElement,i=t instanceof HTMLElement&&t.classList.contains("code-name")?t.dataset.path:void 0;this.renderCode(),this.exercise&&this.updateAuthoring(),i&&(this.rove(i),this.code.querySelector(`.code-name[data-path="${i}"]`)?.focus({preventScroll:!0}))}renderCode(){let e=W(this.model,"0",0,this.sourceColumns),t=document.createDocumentFragment();for(let i of e){let r=document.createElement("span");r.className="code-line",r.style.setProperty("--continuation",`${(i.depth+1)*2}ch`),i.path&&(r.dataset.path=i.path);for(let s of i.tokens){let o=document.createElement(s.kind?"button":"span");if(o.className=`token ${s.tone??"plain"}${s.kind?" code-name":""}`,o.textContent=s.text,s.path&&(o.dataset.path=s.path),s.kind){o.setAttribute("type","button");let a=m(this.model,s.path);o.setAttribute("aria-label",a&&!("children"in a)?`${this.exercise?"Select":"Inspect"} ${a.kind}: ${a.text}`:`${this.exercise?"Select":"Inspect"} ${s.kind} group`),o.tabIndex=this.structure||this.exercise?0:-1}r.append(o)}t.append(r)}this.code.replaceChildren(t),this.exercise&&this.rove("0"),se(this.code,this.structure,this.selected),this.refreshAccessibleNames()}canUngroup(){let e=this.chosen.length===1?m(this.model,this.chosen[0]):void 0;return!!e&&"children"in e&&this.chosen[0]!=="0"}inspectionFallback(){return this.exercise?this.chosen.length===1?this.chosen[0]:void 0:this.pinned}rove(e){for(let t of this.code.querySelectorAll(".code-name"))t.tabIndex=t.dataset.path===e?0:-1}choose(e){if(!m(this.model,e))return;let t;if(this.editing==="composition")this.chosen=[...Z(this.model,this.chosen,e)];else if(this.editing==="arrangement")this.chosen=[e];else if(e==="0")this.chosen=[],t="This Stack holds the whole example. Choose members inside it to make a group.";else if(this.chosen.includes(e))this.chosen=this.chosen.filter(i=>i!==e),this.chosen.length>1&&!E(this.model,this.chosen)&&(this.chosen=[this.chosen[0]]);else{let i=[...this.chosen,e];this.chosen.length&&!E(this.model,i)?(this.chosen=[e],t="Only neighbors can be grouped here. Order stays as written."):this.chosen=i}this.rove(e),this.select(this.inspectionFallback()),this.updateAuthoring(t)}updateGrouping(){let e=I(this.model,this.chosen),t=this.get(".group-action");return t.hidden=!!e,t.textContent=`Group ${this.chosen.length} members`,this.get(".ungroup-action").hidden=!this.canUngroup(),this.canUngroup()?"Add a neighbor to compose a larger group.":this.chosen.length===1?"1 member selected. Select a neighbor to group them.":this.chosen.length>=2?e||`${this.chosen.length} members selected. Ready to group.`:"Choose two neighboring facts."}updateArrangement(){let e=P(this.model,this.chosen),t=this.get(".arrangement");t.disabled=!e;let i=e?.group.children.length;this.get(".arrangement-label").textContent=e?i===1?"Arrange this member as":`Arrange these ${i} members as`:"Arrange a group as";for(let o of t.querySelectorAll("input"))o.disabled=!e,o.checked=o.value===e?.group.kind;if(e)return ae[e.group.kind];let[r]=this.chosen,s=r===void 0?void 0:m(this.model,r);return s?`${s.kind} is content, with no members to arrange. Select a group's name in the code.`:"Select a group's name in the code to arrange its members."}focusArrangement(){(this.root.querySelector(".arrangement input:checked")??this.code.querySelector('.code-name[tabindex="0"]'))?.focus({preventScroll:!0})}updateAuthoring(e){let t;if(this.editing==="composition"){let o=this.updateArrangement(),a=O(this.model,this.chosen),d=this.get(".group-action");d.hidden=!1,d.disabled=a.selected!=="members"||!a.canGroup,d.textContent="Group";let c=this.get(".ungroup-action");c.hidden=!1,c.disabled=a.selected!=="group"||!a.canUngroup;let h=this.get(".clear-action");switch(h.hidden=!1,h.disabled=!this.chosen.length,a.selected){case"group":t=o;break;case"members":t=a.canGroup?`${this.chosen.length} members selected. Group them, or select one again to leave it out.`:"These are all the members of one group. Select that group's name to arrange it.";break;case"content":t="1 member selected. Select a neighbor to group them.";break;case"nothing":t="Select neighboring facts to group them, or a group's name to arrange it."}}else t=this.editing==="arrangement"?this.updateArrangement():this.updateGrouping();let i=this.get(".undo-action"),r=this.get(".reset-action"),s=JSON.stringify(this.model)===JSON.stringify(M(this.name));i.hidden=this.editing!=="composition"&&!this.undo.length,r.hidden=this.editing!=="composition"&&s,i.disabled=!this.undo.length,r.disabled=s,this.get(".author-status").textContent=e??t;for(let o of this.frame.querySelectorAll(".node,.leaf")){let a=this.chosen.includes(o.dataset.path);o.dataset.chosen=String(a)}for(let o of this.code.querySelectorAll("[data-path]")){let a=o.dataset.path;o.dataset.chosen=String(this.chosen.some(d=>a===d||a.startsWith(`${d}.`))),o.classList.contains("code-name")&&o.setAttribute("aria-pressed",String(this.chosen.includes(a)))}this.updateInspection()}undoEdit(){let e=this.undo.pop();if(!e)return;let t=e.model;if(this.editing==="composition"){this.applyEdit(t,{message:"Undid the last change. Restored its selection.",chosen:e.chosen});return}if(this.editing!=="arrangement"){this.applyEdit(t,{message:"Undid the last change.",focus:"0"});return}let i=Tt(this.model,t),r=i.length===1?P(t,i):void 0;this.applyEdit(t,{message:r?`Undid the last change. This group is a ${r.group.kind} again.`:"Undid the last change.",chosen:r?[r.path]:this.chosen})}startOver(){this.editing==="composition"?this.commit(M(this.name),{message:"Returned to one sequence. Undo restores your composition.",chosen:[]}):this.editing==="arrangement"?this.commit(M(this.name),{message:"Returned to the starting arrangement. Undo restores your choices.",chosen:this.chosen}):this.commit(M(this.name),{message:"Returned to one sequence. Undo can restore your grouping.",focus:"0"})}commit(e,t){this.undo=[...this.undo.slice(-24),{model:this.model,chosen:[...this.chosen]}],this.applyEdit(e,t)}applyEdit(e,{message:t,chosen:i=[],focus:r}){this.model=e,this.chosen=[...i],this.pinned=void 0,this.selected=void 0,this.render(),this.selected=this.inspectionFallback(),this.rove(r??this.chosen[0]??"0"),this.updateAuthoring(t);try{sessionStorage.setItem(`axiomatic-exercise:v1:${this.exercise}`,JSON.stringify({model:this.model,undo:this.undo,chosen:this.chosen}))}catch{}r&&this.code.querySelector(`.code-name[data-path="${r}"]`)?.focus({preventScroll:!0})}setStructure(e){this.structure=e,this.get(".structure").setAttribute("aria-pressed",String(e)),this.get(".structure").textContent=e?"Hide structure":"Show structure",this.code.classList.toggle("inspecting",e),e||(this.selected=void 0,this.pinned=void 0);for(let t of this.code.querySelectorAll(".code-name"))t.tabIndex=e||this.exercise?0:-1;this.exercise&&(this.rove(this.chosen[0]??"0"),this.selected=this.inspectionFallback()),this.updateInspection()}select(e){this.selected!==e&&(this.selected=e,this.updateInspection())}refreshModes(){this.modes.clear();for(let e of this.get(".rendered").querySelectorAll('[data-kind="Switcher"]'))this.modes.set(e.dataset.path,getComputedStyle(e).flexDirection);this.readouts?.refreshModes(),this.refreshAccessibleNames(),this.refreshCaption()}refreshAccessibleNames(){if(this.editing!=="grouping")for(let e of this.code.querySelectorAll(".code-name")){let t=e.dataset.path,i=m(this.model,t);if(!i||!("children"in i))continue;let r=i.kind==="Stack"?"column":i.kind==="Shelf"?"row":this.modes.get(t)??"column",s=`${this.editing?"Select":"Inspect"} ${i.kind}, ${Pe(i.kind,r==="row")}, ${i.children.length} members`;e.getAttribute("aria-label")!==s&&e.setAttribute("aria-label",s)}}updateInspection(){se(this.code,this.structure,this.selected);let e=xe(this.get(".rendered"),{structure:this.structure,selected:this.structure||this.chosen.length?this.selected:void 0,preview:this.editing==="grouping"&&!I(this.model,this.chosen)?this.chosen:[]});if(e!==this.inspected&&(this.captionObserver.disconnect(),this.inspected=e,e))for(let t of[...e.querySelectorAll(':scope > [data-decoration="gap"] [data-observation="gap"]')].slice(0,2))this.captionObserver.observe(t);this.refreshCaption()}refreshCaption(){let e=this.get(".selection"),t=ye(this.inspected);e.textContent!==t&&(e.textContent=t)}};customElements.get("axiomatic-example")||customElements.define("axiomatic-example",lt);document.querySelector('meta[name="reader-sources"]')?.getAttribute("content")!=="fixed"&&document.addEventListener("reader-sources-changed",()=>{fetch(import.meta.url,{cache:"no-store"}).then(n=>n.ok?n.text():"").then(n=>{let e=n.match(/axiomatic-revision:([a-f0-9]+)/)?.[1];e&&`axiomatic-revision:${e}`!==ht&&location.reload()}).catch(()=>{})});
