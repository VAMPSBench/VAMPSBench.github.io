let sampleData = null;
let sampleIndex = 0;

function escapeAttr(str) {
  return str.replace(/"/g, '&quot;');
}

function renderSample(sample) {
  const outcomeClass = sample.outcome === 'success' ? 'trajectory-step-success' : 'trajectory-step-failure';
  const mark = sample.outcome === 'success'
    ? '<span class="step-check">✓</span>'
    : '<span class="step-cross">✕</span>';

  const toolDetails = sample.toolDetails
    .map(item => `<li>${item}</li>`)
    .join('');

  return `
    <div class="sample-trajectory" id="sample-${sample.id}">
      <div class="sample-question-header">
        <div class="sample-header-row">
          <span class="sample-q-badge">${sample.badge}</span>
          <span class="sample-outcome sample-outcome-${sample.outcome}">${sample.outcomeLabel}</span>
        </div>
        <p class="sample-model-meta">${sample.regime} &middot; <strong>${sample.model}</strong></p>
        <p class="sample-question-text">${sample.questionHtml}</p>
        <p class="sample-options">${sample.optionsHtml}</p>
      </div>
      <div class="trajectory-steps">
        <div class="trajectory-step">
          <span class="step-label">1 · Tool call</span>
          <p class="step-rationale">${sample.rationaleHtml}</p>
          <ul class="step-details">${toolDetails}</ul>
        </div>
        <div class="trajectory-step">
          <span class="step-label">2 · Generated screenshot</span>
          <figure class="figure-inline">
            <img src="${sample.screenshot}" alt="${escapeAttr(sample.screenshotAlt)}" loading="lazy">
          </figure>
        </div>
        <div class="trajectory-step ${outcomeClass}">
          <span class="step-label">${sample.finalStepLabel}</span>
          <p class="step-summary">${sample.summaryHtml}</p>
          <p class="step-answer"><strong>Selected:</strong> <code>"${sample.selected}"</code> &nbsp; <strong>Ground truth:</strong> <code>"${sample.groundTruth}"</code> &nbsp; ${mark}</p>
        </div>
      </div>
    </div>`;
}

function updatePagerUI() {
  const total = sampleData.samples.length;
  const current = sampleIndex + 1;
  const sample = sampleData.samples[sampleIndex];

  const counter = document.getElementById('sample-counter');
  const prev = document.getElementById('sample-prev');
  const next = document.getElementById('sample-next');
  const dots = document.getElementById('sample-dots');

  if (counter) counter.textContent = `${current} / ${total}`;
  if (prev) prev.disabled = sampleIndex === 0;
  if (next) next.disabled = sampleIndex === total - 1;

  if (dots) {
    dots.innerHTML = sampleData.samples.map((s, i) =>
      `<button type="button" class="sample-dot${i === sampleIndex ? ' active' : ''}" data-index="${i}" aria-label="Question ${s.badge.split(' ')[1]}${i === sampleIndex ? ' (current)' : ''}" aria-current="${i === sampleIndex ? 'true' : 'false'}"></button>`
    ).join('');
  }

  const root = document.getElementById('sample-trajectory-root');
  if (root) {
    root.innerHTML = renderSample(sample);
    root.setAttribute('aria-label', sample.badge);
  }
}

function goToSample(index) {
  const total = sampleData.samples.length;
  sampleIndex = Math.max(0, Math.min(index, total - 1));
  updatePagerUI();
}

function bindSamplePager() {
  const prev = document.getElementById('sample-prev');
  const next = document.getElementById('sample-next');
  const dots = document.getElementById('sample-dots');
  const showcase = document.getElementById('sample-showcase');

  prev?.addEventListener('click', () => goToSample(sampleIndex - 1));
  next?.addEventListener('click', () => goToSample(sampleIndex + 1));

  dots?.addEventListener('click', e => {
    const btn = e.target.closest('.sample-dot');
    if (!btn) return;
    goToSample(Number(btn.dataset.index));
  });

  showcase?.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') goToSample(sampleIndex - 1);
    if (e.key === 'ArrowRight') goToSample(sampleIndex + 1);
  });
}

async function initSamples() {
  const root = document.getElementById('sample-trajectory-root');
  if (!root) return;

  try {
    const res = await fetch('data/samples.json');
    sampleData = await res.json();
    bindSamplePager();
    updatePagerUI();
  } catch (err) {
    root.innerHTML = '<p class="sample-error">Unable to load question samples.</p>';
    console.error(err);
  }
}

document.addEventListener('DOMContentLoaded', initSamples);