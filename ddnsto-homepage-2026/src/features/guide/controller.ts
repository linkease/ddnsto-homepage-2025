import { guideExamples, exampleRows } from '@/content/guideExamples';
const root = document.querySelector<HTMLElement>('.getting-started')!;
const buttons = root.querySelectorAll<HTMLButtonElement>('[data-example]');
buttons.forEach((button) =>
  button.addEventListener('click', () => {
    const example = guideExamples[button.dataset.example || ''];
    if (!example) return;
    const list = document.createElement('dl');
    exampleRows(example).forEach(([label, value]) => {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = label;
      dd.textContent = value;
      list.append(dt, dd);
    });
    root.querySelector('#example-result')!.replaceChildren(list);
    buttons.forEach((item) =>
      item.setAttribute('aria-pressed', String(item === button)),
    );
  }),
);
const links = [...root.querySelectorAll<HTMLAnchorElement>('aside nav a')];
const sections = links.map((link) =>
  root.querySelector<HTMLElement>(link.hash)!,
);
let queued = false;
function update() {
  queued = false;
  const top =
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        '--header-height',
      ),
    ) || 80;
  let active = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top < top + 100) active = index;
  });
  links.forEach((link, index) => {
    link.classList.toggle('active', index === active);
    if (index === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  const max = root.offsetHeight - innerHeight;
  const progress =
    max > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(((-root.getBoundingClientRect().top + top) / max) * 100),
          ),
        )
      : 100;
  root.querySelector<HTMLElement>('#progress')!.style.width = progress + '%';
  root.querySelector('#progress-label')!.textContent =
    '阅读进度 ' + progress + '%';
}
function queue() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(update);
  }
}
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
update();
