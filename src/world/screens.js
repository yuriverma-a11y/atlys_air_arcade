/*
 * Start and result screens. Premium poster styling, brand navy and
 * cream and orange, no emojis, no dashes. The result card lands the
 * grade with a stamp, shows the run stats and a share line, with
 * instant restart.
 */

export function createScreens() {
  const root = document.createElement('div');
  root.id = 'screens';
  root.innerHTML = `
    <div class="sc start" id="sc-start">
      <div class="sc-panel">
        <img class="sc-logo" src="/assets/atlys-logo.png" alt="Atlys" />
        <h1 class="sc-title">A I R</h1>
        <p class="sc-tag">Beat the paperwork. Fly the gates. Clear the city.</p>
        <div class="sc-hints">
          <div><b>Steer</b> WASD or arrow keys</div>
          <div><b>Boost</b> hold Shift or Space</div>
          <div><b>Goal</b> thread the gates, dodge the red paperwork, build the combo</div>
        </div>
        <div class="sc-destlabel">DESTINATION</div>
        <div class="sc-cities" id="sc-cities"></div>
        <button class="sc-btn" id="sc-play">Take off</button>
        <div class="sc-fine">157 destinations from India. 72 e-visas. AtlysProtect on board.</div>
      </div>
    </div>
    <div class="sc result" id="sc-result">
      <div class="sc-panel">
        <img class="sc-logo small" src="/assets/atlys-logo.png" alt="Atlys" />
        <div class="sc-grade" id="sc-grade">A</div>
        <div class="sc-resulthead" id="sc-resulthead">Dubai cleared</div>
        <div class="sc-stats">
          <div class="sc-stat"><span id="sc-time">0.0s</span><label>Time</label></div>
          <div class="sc-stat"><span id="sc-gates">0/9</span><label>Gates</label></div>
          <div class="sc-stat"><span id="sc-score">0</span><label>Score</label></div>
          <div class="sc-stat"><span id="sc-combo">x1</span><label>Best combo</label></div>
        </div>
        <button class="sc-btn" id="sc-again">Fly again</button>
        <button class="sc-ghost" id="sc-change">Change destination</button>
        <button class="sc-ghost" id="sc-share">Share your run</button>
      </div>
    </div>
  `;
  document.body.appendChild(root);
  const q = (id) => root.querySelector('#' + id);

  let selected = 0;
  return {
    setCities(names, onPick) {
      const row = q('sc-cities');
      row.innerHTML = '';
      names.forEach((name, i) => {
        const chip = document.createElement('button');
        chip.className = 'sc-chip' + (i === selected ? ' on' : '');
        chip.textContent = name;
        chip.onclick = () => {
          selected = i;
          row.querySelectorAll('.sc-chip').forEach((el, j) => el.classList.toggle('on', j === i));
          onPick(i);
        };
        row.appendChild(chip);
      });
    },
    showStart(onPlay) {
      q('sc-start').classList.add('show');
      q('sc-play').onclick = () => { q('sc-start').classList.remove('show'); onPlay(); };
    },
    showResult(r, onAgain, onChange) {
      q('sc-grade').textContent = r.grade;
      q('sc-grade').className = 'sc-grade g-' + r.grade.toLowerCase();
      q('sc-resulthead').textContent = r.crashed ? r.reason : `${r.city} cleared`;
      q('sc-time').textContent = `${r.time.toFixed(1)}s`;
      q('sc-gates').textContent = `${r.gates}/${r.total}`;
      q('sc-score').textContent = r.score.toLocaleString('en-US');
      q('sc-combo').textContent = `x${r.bestCombo}`;
      q('sc-result').classList.add('show');
      q('sc-again').onclick = () => { q('sc-result').classList.remove('show'); onAgain(); };
      q('sc-change').onclick = () => { q('sc-result').classList.remove('show'); onChange(); };
      q('sc-share').onclick = async () => {
        const text = `I scored ${r.score.toLocaleString('en-US')} clearing ${r.city} in Atlys Air, grade ${r.grade}, best combo x${r.bestCombo}. Your move.`;
        try {
          if (navigator.share) await navigator.share({ text });
          else await navigator.clipboard.writeText(text);
        } catch (e) { /* dismissed */ }
      };
    },
  };
}
