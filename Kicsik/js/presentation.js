(function () {
  'use strict';

  const deck = document.getElementById('deck');
  const track = document.getElementById('slidesTrack');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const counterEl = document.getElementById('slideCounter');
  const progressFill = document.getElementById('progressFill');

  if (!deck || !track || slides.length === 0) return;

  let currentIndex = 0;
  let hudTimer = null;
  let touchStartX = null;
  let touchStartY = null;

  /* ========================================================================
     Dia-navigáció és állapotfrissítés
     ======================================================================== */
  function clampIndex(index) {
    return Math.max(0, Math.min(index, slides.length - 1));
  }

  function readInitialHash() {
    const match = window.location.hash.match(/^#slide-(\d+)$/);
    if (!match) return 0;
    const requested = parseInt(match[1], 10) - 1;
    return clampIndex(Number.isNaN(requested) ? 0 : requested);
  }

  function goToSlide(index, updateHash = true) {
    const targetIndex = clampIndex(index);
    currentIndex = targetIndex;

    track.style.transform = `translate3d(-${targetIndex * 100}vw, 0, 0)`;

    slides.forEach((slide, idx) => {
      const active = idx === targetIndex;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', String(!active));
    });

    if (counterEl) {
      counterEl.textContent = `${targetIndex + 1} / ${slides.length}`;
    }

    if (prevBtn) prevBtn.disabled = targetIndex === 0;
    if (nextBtn) nextBtn.disabled = targetIndex === slides.length - 1;

    if (progressFill) {
      const pct = ((targetIndex + 1) / slides.length) * 100;
      progressFill.style.width = `${pct}%`;
    }

    if (updateHash) {
      const nextHash = `#slide-${targetIndex + 1}`;
      if (window.location.hash !== nextHash) {
        history.replaceState(null, '', nextHash);
      }
    }

    window.dispatchEvent(new CustomEvent('slidechanged', { detail: { index: targetIndex } }));
  }

  function nextSlide() {
    if (currentIndex < slides.length - 1) goToSlide(currentIndex + 1);
  }

  function prevSlide() {
    if (currentIndex > 0) goToSlide(currentIndex - 1);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function showHudTemporarily() {
    deck.classList.add('hud-visible');
    if (hudTimer) clearTimeout(hudTimer);
    hudTimer = setTimeout(() => {
      deck.classList.remove('hud-visible');
    }, 2400);
  }

  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
      case 'PageDown':
      case ' ':
        event.preventDefault();
        nextSlide();
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'PageUp':
        event.preventDefault();
        prevSlide();
        break;
      case 'Home':
        event.preventDefault();
        goToSlide(0);
        break;
      case 'End':
        event.preventDefault();
        goToSlide(slides.length - 1);
        break;
      case 'f':
      case 'F':
        event.preventDefault();
        toggleFullscreen();
        break;
      default:
        break;
    }
  });

  prevBtn?.addEventListener('click', prevSlide);
  nextBtn?.addEventListener('click', nextSlide);
  fullscreenBtn?.addEventListener('click', toggleFullscreen);
  document.addEventListener('mousemove', showHudTemporarily, { passive: true });
  window.addEventListener('hashchange', () => goToSlide(readInitialHash(), false));

  deck.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true }
  );

  deck.addEventListener(
    'touchend',
    (event) => {
      if (touchStartX === null || touchStartY === null) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;

      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) nextSlide();
        else prevSlide();
      }
    },
    { passive: true }
  );

  /* ========================================================================
     1. & 17. DIA: Lebegő voxel részecskék (canvas)
     ======================================================================== */
  function initVoxelCanvases() {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvases = document.querySelectorAll('canvas[data-canvas="voxel"]');
    const palette = ['74, 222, 128', '56, 189, 248', '250, 204, 21', '248, 113, 113', '226, 232, 240'];

    canvases.forEach((canvas) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const parentSlide = canvas.closest('.slide');
      let width = 0;
      let height = 0;
      let dpr = 1;
      let blocks = [];
      let rafId = null;

      function createBlocks() {
        const count = Math.min(60, Math.max(28, Math.floor((width * height) / 26000)));
        blocks = Array.from({ length: count }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          size: Math.floor(Math.random() * 6) + 3,
          vy: -(Math.random() * 0.45 + 0.15),
          vx: (Math.random() - 0.5) * 0.22,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: Math.random() * 0.45 + 0.2
        }));
      }

      function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = canvas.clientWidth || window.innerWidth;
        height = canvas.clientHeight || window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        createBlocks();
      }

      function renderFrame() {
        const isSlideActive = !parentSlide || parentSlide.classList.contains('is-active');
        if (isSlideActive) {
          ctx.clearRect(0, 0, width, height);

          for (let i = 0; i < blocks.length; i++) {
            const b = blocks[i];
            if (!prefersReducedMotion) {
              b.x += b.vx;
              b.y += b.vy;
              if (b.y < -b.size) {
                b.y = height + b.size;
                b.x = Math.random() * width;
              }
              if (b.x > width + b.size) b.x = -b.size;
              if (b.x < -b.size) b.x = width + b.size;
            }

            ctx.fillStyle = `rgba(${b.color}, ${b.alpha.toFixed(2)})`;
            ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
          }
        }

        if (!prefersReducedMotion) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      }

      resize();
      renderFrame();

      window.addEventListener('resize', resize);
      window.addEventListener('beforeunload', () => {
        if (rafId) window.cancelAnimationFrame(rafId);
      });
    });
  }

  /* ========================================================================
     4. DIA: Interaktív Minecraft Redstone Neuronháló
     ======================================================================== */
  function initRedstoneNeuralNet() {
    const stage = document.getElementById('mcNeuralNet');
    const svg = document.getElementById('neuralWiresSvg');
    const pulseBtn = document.getElementById('pulseNetBtn');
    if (!stage || !svg) return;

    const layerSizes = [4, 5, 5, 4];
    const wireEls = [];

    function drawWires() {
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.width === 0 || stageRect.height === 0) return;

      svg.innerHTML = '';
      wireEls.length = 0;

      for (let l = 0; l < layerSizes.length - 1; l++) {
        for (let i = 0; i < layerSizes[l]; i++) {
          const fromEl = stage.querySelector(`[data-node="${l}-${i}"]`);
          if (!fromEl) continue;
          const r1 = fromEl.getBoundingClientRect();
          const x1 = r1.right - stageRect.left;
          const y1 = r1.top + r1.height / 2 - stageRect.top;

          for (let j = 0; j < layerSizes[l + 1]; j++) {
            const toEl = stage.querySelector(`[data-node="${l + 1}-${j}"]`);
            if (!toEl) continue;
            const r2 = toEl.getBoundingClientRect();
            const x2 = r2.left - stageRect.left;
            const y2 = r2.top + r2.height / 2 - stageRect.top;

            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', x1.toFixed(1));
            line.setAttribute('y1', y1.toFixed(1));
            line.setAttribute('x2', x2.toFixed(1));
            line.setAttribute('y2', y2.toFixed(1));
            line.setAttribute('class', 'neural-wire');
            line.dataset.from = `${l}-${i}`;
            line.dataset.to = `${l + 1}-${j}`;
            svg.appendChild(line);
            wireEls.push(line);
          }
        }
      }
    }

    function clearLit() {
      stage.querySelectorAll('.voxel-node.is-lit').forEach((n) => n.classList.remove('is-lit'));
      wireEls.forEach((w) => w.classList.remove('is-lit'));
    }

    function triggerSignal(startIdx) {
      clearLit();
      const inputNode = stage.querySelector(`[data-node="0-${startIdx}"]`);
      if (inputNode) inputNode.classList.add('is-lit');

      // Néhány kiválasztott rejtett és a megfelelő állat kimenetének felvillantása
      const h1 = [startIdx, (startIdx + 1) % 5];
      const h2 = [(startIdx + 1) % 5, (startIdx + 3) % 5];
      const out = startIdx % 4;

      h1.forEach((j) => {
        stage.querySelector(`[data-node="1-${j}"]`)?.classList.add('is-lit');
        wireEls.forEach((w) => {
          if (w.dataset.from === `0-${startIdx}` && w.dataset.to === `1-${j}`) w.classList.add('is-lit');
        });
      });

      setTimeout(() => {
        h2.forEach((k) => {
          stage.querySelector(`[data-node="2-${k}"]`)?.classList.add('is-lit');
          wireEls.forEach((w) => {
            if (h1.some((j) => w.dataset.from === `1-${j}`) && w.dataset.to === `2-${k}`) {
              w.classList.add('is-lit');
            }
          });
        });
      }, 140);

      setTimeout(() => {
        stage.querySelector(`[data-node="3-${out}"]`)?.classList.add('is-lit');
        wireEls.forEach((w) => {
          if (h2.some((k) => w.dataset.from === `2-${k}`) && w.dataset.to === `3-${out}`) {
            w.classList.add('is-lit');
          }
        });
      }, 280);
    }

    stage.querySelectorAll('button.voxel-node').forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => triggerSignal(idx));
      btn.addEventListener('click', () => triggerSignal(idx));
    });

    let autoIdx = 0;
    pulseBtn?.addEventListener('click', () => {
      triggerSignal(autoIdx % 4);
      autoIdx += 1;
    });

    drawWires();
    const mySlideIdx = slides.indexOf(stage.closest('.slide'));
    window.addEventListener('resize', drawWires);
    window.addEventListener('slidechanged', (e) => {
      if (e.detail.index === mySlideIdx) {
        setTimeout(drawWires, 60);
      }
    });
  }

  /* ========================================================================
     13. DIA: Interaktív Tic-Tac-Toe Minimax Döntési Fa
     ======================================================================== */
  function initTicTacToeTree() {
    const stage = document.getElementById('tttTreeStage');
    const wiresSvg = document.getElementById('tttWiresSvg');
    const turnPill = document.getElementById('tttTurnPill');
    const pathText = document.getElementById('tttPathText');
    if (!stage || !wiresSvg) return;

    const nodes = [
      // 0. szint (Gyökér — X kezdő lépése)
      {
        id: 'n0',
        parent: null,
        level: 0,
        playerNext: 'O',
        board: ['X', '', '', '', '', '', '', '', ''],
        newCell: 0,
        tag: 'X sarokba lép',
        desc: 'X játékos a bal felső sarokba tesz.'
      },
      // 1. szint (O játékos jelöl)
      {
        id: 'n1',
        parent: 'n0',
        level: 1,
        playerNext: 'X',
        board: ['X', 'O', '', '', '', '', '', '', ''],
        newCell: 1,
        tag: 'O szélre',
        desc: 'O játékos a felső középre lép.'
      },
      {
        id: 'n2',
        parent: 'n0',
        level: 1,
        playerNext: 'X',
        board: ['X', '', '', '', 'O', '', '', '', ''],
        newCell: 4,
        tag: 'O középre',
        desc: 'O játékos a legjobb védekező helyre, középre lép.'
      },
      {
        id: 'n3',
        parent: 'n0',
        level: 1,
        playerNext: 'X',
        board: ['X', '', '', '', '', '', '', '', 'O'],
        newCell: 8,
        tag: 'O sarokba',
        desc: 'O játékos az átellenes sarokba tesz.'
      },
      // 2. szint (X játékos jelöl)
      {
        id: 'n4',
        parent: 'n1',
        level: 2,
        playerNext: 'O',
        board: ['X', 'O', '', '', 'X', '', '', '', ''],
        newCell: 4,
        tag: 'X középre',
        desc: 'X elveszi a közepet, dupla fenyegetés!'
      },
      {
        id: 'n5',
        parent: 'n1',
        level: 2,
        playerNext: 'O',
        board: ['X', 'O', '', 'X', '', '', '', '', ''],
        newCell: 3,
        tag: 'X oldalra',
        desc: 'X a bal szélre lép.'
      },
      {
        id: 'n6',
        parent: 'n2',
        level: 2,
        playerNext: 'O',
        board: ['X', '', '', '', 'O', '', '', '', 'X'],
        newCell: 8,
        tag: 'X szemközti sarok',
        desc: 'X a szemközti sarokba lép.'
      },
      {
        id: 'n7',
        parent: 'n2',
        level: 2,
        playerNext: 'O',
        board: ['X', 'X', '', '', 'O', '', '', '', ''],
        newCell: 1,
        tag: 'X felső sor',
        desc: 'X támadja a felső sort.'
      },
      {
        id: 'n8',
        parent: 'n3',
        level: 2,
        playerNext: 'O',
        board: ['X', '', 'X', '', '', '', '', '', 'O'],
        newCell: 2,
        tag: 'X jobb felső',
        desc: 'X a jobb felső sarokba tesz.'
      },
      {
        id: 'n9',
        parent: 'n3',
        level: 2,
        playerNext: 'O',
        board: ['X', '', '', '', '', '', 'X', '', 'O'],
        newCell: 6,
        tag: 'X bal alsó',
        desc: 'X a bal alsó sarokba lép.'
      },
      // 3. szint (O játékos jelöl / reakció)
      {
        id: 'n10',
        parent: 'n4',
        level: 3,
        playerNext: 'X',
        board: ['X', 'O', '', '', 'X', '', '', '', 'O'],
        newCell: 8,
        tag: 'O blokkolja X-et',
        desc: 'O védi az átlót, de X nyerő helyzetben van!'
      },
      {
        id: 'n11',
        parent: 'n5',
        level: 3,
        playerNext: 'X',
        board: ['X', 'O', '', 'X', '', '', 'O', '', ''],
        newCell: 6,
        tag: 'O véd alul',
        desc: 'O megakadályozza X oszlopgyőzelmét.'
      },
      {
        id: 'n12',
        parent: 'n6',
        level: 3,
        playerNext: 'X',
        board: ['X', 'O', '', '', 'O', '', '', '', 'X'],
        newCell: 1,
        tag: 'O kiegyenlít',
        desc: 'O biztos döntetlen felé tereli a játékot.'
      },
      {
        id: 'n13',
        parent: 'n7',
        level: 3,
        playerNext: 'X',
        board: ['X', 'X', 'O', '', 'O', '', '', '', ''],
        newCell: 2,
        tag: 'O zárja a sort',
        desc: 'O kötelező védekezése a jobb felső sarokba.'
      },
      {
        id: 'n14',
        parent: 'n8',
        level: 3,
        playerNext: 'X',
        board: ['X', 'O', 'X', '', '', '', '', '', 'O'],
        newCell: 1,
        tag: 'O közbeáll',
        desc: 'O védekezik, de X a bal alsó sarokkal nyerhet!'
      },
      {
        id: 'n15',
        parent: 'n9',
        level: 3,
        playerNext: 'X',
        board: ['X', '', '', 'O', '', '', 'X', '', 'O'],
        newCell: 3,
        tag: 'O blokkol',
        desc: 'O lezárja a bal oszlopot.'
      }
    ];

    const levelMeta = [
      { label: 'X játékos jelölt', isO: false },
      { label: 'O játékos jelöl', isO: true },
      { label: 'X játékos jelöl', isO: false },
      { label: 'O játékos jelöl', isO: true }
    ];

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const levelRows = [];

    levelMeta.forEach((meta, levelIdx) => {
      const row = document.createElement('div');
      row.className = 'ttt-level-row';

      const labelEl = document.createElement('div');
      labelEl.className = `ttt-level-label${meta.isO ? ' is-o' : ''}`;
      labelEl.textContent = meta.label;
      row.appendChild(labelEl);

      const nodesRow = document.createElement('div');
      nodesRow.className = 'ttt-nodes-row';

      nodes
        .filter((n) => n.level === levelIdx)
        .forEach((node) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ttt-node-btn';
          btn.dataset.nodeId = node.id;
          if (node.col) btn.dataset.col = node.col;

          const grid = document.createElement('div');
          grid.className = 'ttt-mini-grid';

          node.board.forEach((cellVal, cellIdx) => {
            const cell = document.createElement('span');
            cell.className = 'ttt-cell';
            if (cellVal === 'X') cell.classList.add('cell-x');
            if (cellVal === 'O') cell.classList.add('cell-o');
            if (cellIdx === node.newCell) cell.classList.add('cell-new');
            cell.textContent = cellVal;
            grid.appendChild(cell);
          });

          const tag = document.createElement('span');
          tag.className = 'ttt-node-tag';
          tag.textContent = node.tag;

          btn.appendChild(grid);
          btn.appendChild(tag);

          btn.addEventListener('mouseenter', () => highlightPath(node.id));
          btn.addEventListener('click', () => highlightPath(node.id));
          nodesRow.appendChild(btn);
        });

      row.appendChild(nodesRow);
      stage.appendChild(row);
      levelRows.push(labelEl);
    });

    const wireEls = [];

    function drawTreeWires() {
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.width === 0 || stageRect.height === 0) return;

      wiresSvg.innerHTML = '';
      wireEls.length = 0;

      nodes.forEach((node) => {
        if (!node.parent) return;
        const parentBtn = stage.querySelector(`[data-node-id="${node.parent}"]`);
        const childBtn = stage.querySelector(`[data-node-id="${node.id}"]`);
        if (!parentBtn || !childBtn) return;

        const r1 = parentBtn.getBoundingClientRect();
        const r2 = childBtn.getBoundingClientRect();

        const x1 = r1.left + r1.width / 2 - stageRect.left;
        const y1 = r1.bottom - stageRect.top;
        const x2 = r2.left + r2.width / 2 - stageRect.left;
        const y2 = r2.top - stageRect.top;
        const midY = (y1 + y2) / 2;

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`);
        path.setAttribute('class', 'ttt-wire');
        path.dataset.from = node.parent;
        path.dataset.to = node.id;
        wiresSvg.appendChild(path);
        wireEls.push(path);
      });
    }

    function highlightPath(nodeId) {
      const chain = [];
      let curr = nodeMap.get(nodeId);
      while (curr) {
        chain.unshift(curr);
        curr = curr.parent ? nodeMap.get(curr.parent) : null;
      }

      const activeIds = new Set(chain.map((n) => n.id));
      const activePairs = new Set();
      for (let i = 1; i < chain.length; i++) {
        activePairs.add(`${chain[i - 1].id}->${chain[i].id}`);
      }

      stage.querySelectorAll('.ttt-node-btn').forEach((btn) => {
        const isHit = activeIds.has(btn.dataset.nodeId);
        btn.classList.toggle('is-highlighted', isHit);
        btn.classList.toggle('is-dimmed', !isHit);
      });

      wireEls.forEach((w) => {
        const isHit = activePairs.has(`${w.dataset.from}->${w.dataset.to}`);
        w.classList.toggle('is-highlighted', isHit);
        w.classList.toggle('is-dimmed', !isHit);
      });

      const target = chain[chain.length - 1];
      levelRows.forEach((lbl, idx) => {
        lbl.classList.toggle('is-active-turn', idx === target.level);
      });

      if (turnPill && pathText) {
        if (target.level === 0) {
          turnPill.textContent = 'Kezdés: X játékos jelölt (következik O)';
          turnPill.classList.remove('turn-o');
        } else {
          const isO = target.level % 2 === 1;
          turnPill.textContent = isO ? 'O játékos jelölt itt' : 'X játékos jelölt itt';
          turnPill.classList.toggle('turn-o', isO);
        }
        pathText.textContent = chain.map((n) => n.tag).join(' → ') + ' — ' + target.desc;
      }
    }

    drawTreeWires();
    const mySlideIdx = slides.indexOf(stage.closest('.slide'));
    window.addEventListener('resize', drawTreeWires);
    window.addEventListener('slidechanged', (e) => {
      if (e.detail.index === mySlideIdx) {
        setTimeout(drawTreeWires, 60);
      }
    });
  }

  /* ========================================================================
     14. DIA: Teljes győztes Tic-Tac-Toe ág (görgethető, alapból kiemelt)
     ======================================================================== */
  function initTicTacToeWinTree() {
    const stage = document.getElementById('tttWinStage');
    const wiresSvg = document.getElementById('tttWinWiresSvg');
    const turnPill = document.getElementById('tttWinTurnPill');
    const pathText = document.getElementById('tttWinPathText');
    const resetBtn = document.getElementById('tttWinResetBtn');
    if (!stage || !wiresSvg) return;

    const nodes = [
      // 1. lépés (X) — középen
      {
        id: 'w0',
        parent: null,
        level: 0,
        col: 'center',
        board: ['X', '', '', '', '', '', '', '', ''],
        newCell: 0,
        tag: 'X sarokba lép',
        desc: '1. lépés: X a bal felső sarokba tesz.'
      },
      // 2. lépés (O) — középen a főág, jobbra-balra mellékágak
      {
        id: 's1a',
        parent: 'w0',
        level: 1,
        col: 'left',
        board: ['X', '', '', '', 'O', '', '', '', ''],
        newCell: 4,
        tag: 'Mellékág: O középre',
        desc: 'Mellékág: ha O középre lép, könnyebben kivédi a csapdát.'
      },
      {
        id: 'w1',
        parent: 'w0',
        level: 1,
        col: 'center',
        board: ['X', 'O', '', '', '', '', '', '', ''],
        newCell: 1,
        tag: 'O szélre lép',
        desc: '2. lépés: O a felső középső mezőt választja (hiba!).'
      },
      {
        id: 's1b',
        parent: 'w0',
        level: 1,
        col: 'right',
        board: ['X', '', '', '', '', '', '', '', 'O'],
        newCell: 8,
        tag: 'Mellékág: O sarokba',
        desc: 'Mellékág: O a jobb alsó sarokba válaszol.'
      },
      // 3. lépés (X)
      {
        id: 'w2',
        parent: 'w1',
        level: 2,
        col: 'center',
        board: ['X', 'O', '', '', 'X', '', '', '', ''],
        newCell: 4,
        tag: 'X középre lép',
        desc: '3. lépés: X elfoglalja a közepet, máris átlóval fenyeget!'
      },
      {
        id: 's2a',
        parent: 'w1',
        level: 2,
        col: 'right',
        board: ['X', 'O', '', 'X', '', '', '', '', ''],
        newCell: 3,
        tag: 'Mellékág: X oldalra',
        desc: 'Mellékág: X bal oldalra tesz.'
      },
      // 4. lépés (O)
      {
        id: 's3a',
        parent: 'w2',
        level: 3,
        col: 'left',
        board: ['X', 'O', '', 'O', 'X', '', '', '', ''],
        newCell: 3,
        tag: 'Mellékág: O nem véd',
        desc: 'Mellékág: ha O nem védi az átlót, X azonnal nyerne!'
      },
      {
        id: 'w3',
        parent: 'w2',
        level: 3,
        col: 'center',
        board: ['X', 'O', '', '', 'X', '', '', '', 'O'],
        newCell: 8,
        tag: 'O védi az átlót',
        desc: '4. lépés: O blokkolja a főátlót a jobb alsó sarokban.'
      },
      // 5. lépés (X dupla csapda)
      {
        id: 'w4',
        parent: 'w3',
        level: 4,
        col: 'center',
        board: ['X', 'O', '', '', 'X', '', 'X', '', 'O'],
        newCell: 6,
        tag: 'X dupla csapda!',
        desc: '5. lépés: X a bal alsó sarokba lép — két irányban is nyerésre áll!'
      },
      {
        id: 's4a',
        parent: 'w3',
        level: 4,
        col: 'right',
        board: ['X', 'O', 'X', '', 'X', '', '', '', 'O'],
        newCell: 2,
        tag: 'Mellékág: X jobb felül',
        desc: 'Mellékág: X jobb felső sarokkal próbálkozik.'
      },
      // 6. lépés (O csak egyet tud védeni)
      {
        id: 's5a',
        parent: 'w4',
        level: 5,
        col: 'left',
        board: ['X', 'O', 'O', '', 'X', '', 'X', '', 'O'],
        newCell: 2,
        tag: 'Mellékág: O átlót véd',
        desc: 'Mellékág: ha O a jobb felsőbe tesz, X bal középen nyer!'
      },
      {
        id: 'w5',
        parent: 'w4',
        level: 5,
        col: 'center',
        board: ['X', 'O', '', 'O', 'X', '', 'X', '', 'O'],
        newCell: 3,
        tag: 'O bal oszlopot véd',
        desc: '6. lépés: O védi a bal oszlopot, de a másik fenyegetés szabadon marad!'
      },
      // 7. lépés (X NYERT!)
      {
        id: 'w6',
        parent: 'w5',
        level: 6,
        col: 'center',
        board: ['X', 'O', 'X', 'O', 'X', '', 'X', '', 'O'],
        newCell: 2,
        winCells: [2, 4, 6],
        tag: 'X NYERT! 🏆',
        desc: '7. lépés: X beteszi a jobb felső sarokba — 3 az átlóban, győzelem!'
      }
    ];

    const levelMeta = [
      { label: '1. X játékos jelöl', isO: false },
      { label: '2. O játékos jelöl', isO: true },
      { label: '3. X játékos jelöl', isO: false },
      { label: '4. O játékos jelöl', isO: true },
      { label: '5. X játékos jelöl', isO: false },
      { label: '6. O játékos jelöl', isO: true },
      { label: '7. X játékos nyert! 🏆', isO: false }
    ];

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const levelRows = [];

    levelMeta.forEach((meta, levelIdx) => {
      const row = document.createElement('div');
      row.className = 'ttt-level-row';

      const labelEl = document.createElement('div');
      labelEl.className = `ttt-level-label${meta.isO ? ' is-o' : ''}`;
      labelEl.textContent = meta.label;
      row.appendChild(labelEl);

      const nodesRow = document.createElement('div');
      nodesRow.className = 'ttt-nodes-row';

      nodes
        .filter((n) => n.level === levelIdx)
        .forEach((node) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ttt-node-btn';
          btn.dataset.nodeId = node.id;
          if (node.col) btn.dataset.col = node.col;

          const grid = document.createElement('div');
          grid.className = 'ttt-mini-grid';

          node.board.forEach((cellVal, cellIdx) => {
            const cell = document.createElement('span');
            cell.className = 'ttt-cell';
            if (cellVal === 'X') cell.classList.add('cell-x');
            if (cellVal === 'O') cell.classList.add('cell-o');
            if (cellIdx === node.newCell) cell.classList.add('cell-new');
            if (node.winCells && node.winCells.includes(cellIdx)) cell.classList.add('cell-win');
            cell.textContent = cellVal;
            grid.appendChild(cell);
          });

          const tag = document.createElement('span');
          tag.className = 'ttt-node-tag';
          tag.textContent = node.tag;

          btn.appendChild(grid);
          btn.appendChild(tag);

          btn.addEventListener('mouseenter', () => highlightWinPath(node.id));
          btn.addEventListener('click', () => highlightWinPath(node.id));
          nodesRow.appendChild(btn);
        });

      row.appendChild(nodesRow);
      stage.appendChild(row);
      levelRows.push(labelEl);
    });

    const wireEls = [];

    function drawWinWires() {
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.width === 0 || stageRect.height === 0) return;

      wiresSvg.setAttribute('width', Math.ceil(stage.scrollWidth));
      wiresSvg.setAttribute('height', Math.ceil(stage.scrollHeight));
      wiresSvg.innerHTML = '';
      wireEls.length = 0;

      nodes.forEach((node) => {
        if (!node.parent) return;
        const parentBtn = stage.querySelector(`[data-node-id="${node.parent}"]`);
        const childBtn = stage.querySelector(`[data-node-id="${node.id}"]`);
        if (!parentBtn || !childBtn) return;

        const r1 = parentBtn.getBoundingClientRect();
        const r2 = childBtn.getBoundingClientRect();

        const x1 = r1.left + r1.width / 2 - stageRect.left;
        const y1 = r1.bottom - stageRect.top;
        const x2 = r2.left + r2.width / 2 - stageRect.left;
        const y2 = r2.top - stageRect.top;
        const midY = (y1 + y2) / 2;

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`);
        path.setAttribute('class', 'ttt-wire');
        path.dataset.from = node.parent;
        path.dataset.to = node.id;
        wiresSvg.appendChild(path);
        wireEls.push(path);
      });

      highlightWinPath(currentHighlightedId);
    }

    let currentHighlightedId = 'w6';

    function highlightWinPath(nodeId) {
      currentHighlightedId = nodeId;
      const chain = [];
      let curr = nodeMap.get(nodeId);
      while (curr) {
        chain.unshift(curr);
        curr = curr.parent ? nodeMap.get(curr.parent) : null;
      }

      const activeIds = new Set(chain.map((n) => n.id));
      const activePairs = new Set();
      for (let i = 1; i < chain.length; i++) {
        activePairs.add(`${chain[i - 1].id}->${chain[i].id}`);
      }

      stage.querySelectorAll('.ttt-node-btn').forEach((btn) => {
        const isHit = activeIds.has(btn.dataset.nodeId);
        btn.classList.toggle('is-highlighted', isHit);
        btn.classList.toggle('is-dimmed', !isHit);
      });

      wireEls.forEach((w) => {
        const isHit = activePairs.has(`${w.dataset.from}->${w.dataset.to}`);
        w.classList.toggle('is-highlighted', isHit);
        w.classList.toggle('is-dimmed', !isHit);
      });

      const target = chain[chain.length - 1];
      levelRows.forEach((lbl, idx) => {
        lbl.classList.toggle('is-active-turn', idx === target.level);
      });

      if (turnPill && pathText) {
        if (target.id === 'w6') {
          turnPill.textContent = 'X nyert! (átló) 🏆';
          turnPill.classList.remove('turn-o');
        } else {
          const isO = target.level % 2 === 1;
          turnPill.textContent = isO ? 'O játékos jelölt itt' : 'X játékos jelölt itt';
          turnPill.classList.toggle('turn-o', isO);
        }
        pathText.textContent = target.desc;
      }
    }

    stage.addEventListener('mouseleave', () => highlightWinPath('w6'));
    resetBtn?.addEventListener('click', () => highlightWinPath('w6'));

    drawWinWires();
    const mySlideIdx = slides.indexOf(stage.closest('.slide'));
    window.addEventListener('resize', drawWinWires);
    window.addEventListener('slidechanged', (e) => {
      if (e.detail.index === mySlideIdx) {
        setTimeout(drawWinWires, 60);
      }
    });
  }

  /* ========================================================================
     11. & 16. DIA: YouTube videók kezelése (file:// alatt biztonságos előnézet)
     ======================================================================== */
  function initVideoEmbeds() {
    if (window.location.protocol !== 'file:' && window.location.protocol !== 'content:') return;

    const wraps = document.querySelectorAll('.mc-video-wrap[data-yt-id]');
    wraps.forEach((wrap) => {
      const id = wrap.dataset.ytId;
      const start = wrap.dataset.ytStart || '0';
      const title = wrap.dataset.ytTitle || 'YouTube videó';
      const watchUrl = `https://youtu.be/${id}?t=${start}`;
      const thumbUrl = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

      const link = document.createElement('a');
      link.className = 'mc-video-fallback';
      link.href = watchUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.style.backgroundImage = `url("${thumbUrl}")`;

      const inner = document.createElement('div');
      inner.className = 'mc-video-fallback-inner';

      const playBadge = document.createElement('span');
      playBadge.className = 'mc-play-badge';
      playBadge.textContent = '▶ Videó indítása YouTube-on';

      const titleEl = document.createElement('span');
      titleEl.className = 'mc-video-fallback-title';
      titleEl.textContent = title;

      inner.appendChild(playBadge);
      inner.appendChild(titleEl);
      link.appendChild(inner);

      wrap.innerHTML = '';
      wrap.appendChild(link);
    });
  }

  /* ========================================================================
     19. DIA: Interaktív n8n munkafolyamat animáció
     ======================================================================== */
  function initN8nWorkflow() {
    const stage = document.getElementById('n8nStage');
    const runBtn = document.getElementById('n8nRunBtn');
    const msgEl = document.getElementById('n8nOutputMsg');
    if (!stage || !runBtn || !msgEl) return;

    const steps = Array.from(stage.querySelectorAll('[data-n8n-step]'));
    const wires = Array.from(stage.querySelectorAll('[data-n8n-wire]'));
    let timers = [];

    function resetFlow() {
      timers.forEach((t) => clearTimeout(t));
      timers = [];
      steps.forEach((s) => s.classList.remove('is-active-step'));
      wires.forEach((w) => w.classList.remove('is-active-wire'));
    }

    function runFlow() {
      resetFlow();
      msgEl.textContent = 'Folyamat indul...';

      steps.forEach((stepEl, idx) => {
        const t = setTimeout(() => {
          stepEl.classList.add('is-active-step');
          if (idx > 0 && wires[idx - 1]) {
            wires[idx - 1].classList.add('is-active-wire');
          }
          if (idx === 1) msgEl.textContent = 'Időjárás és órarend lekérve...';
          if (idx === 2) msgEl.textContent = 'AI fogalmazza az üzenetet...';
          if (idx === 3) {
            msgEl.textContent =
              '„Jó reggelt! Ma délután esni fog, és az első óra tesi — vigyél esernyőt és tornacipőt! ☔👟”';
          }
        }, idx * 450);
        timers.push(t);
      });
    }

    runBtn.addEventListener('click', runFlow);
  }

  /* ========================================================================
     22. DIA: Igazi vagy AI? Kvízkártyák felfedése
     ======================================================================== */
  function initQuizCards() {
    const grid = document.getElementById('quizGrid');
    const revealAllBtn = document.getElementById('quizRevealAllBtn');
    if (!grid) return;

    const cards = Array.from(grid.querySelectorAll('.quiz-card'));
    cards.forEach((card) => {
      card.addEventListener('click', () => {
        const next = !card.classList.contains('is-revealed');
        card.classList.toggle('is-revealed', next);
        card.setAttribute('aria-pressed', String(next));
      });
    });

    revealAllBtn?.addEventListener('click', () => {
      const allOpen = cards.every((c) => c.classList.contains('is-revealed'));
      cards.forEach((c) => {
        c.classList.toggle('is-revealed', !allOpen);
        c.setAttribute('aria-pressed', String(!allOpen));
      });
    });
  }

  /* ========================================================================
     Indítás
     ======================================================================== */
  goToSlide(readInitialHash(), false);
  initVoxelCanvases();
  initRedstoneNeuralNet();
  initTicTacToeTree();
  initTicTacToeWinTree();
  initN8nWorkflow();
  initQuizCards();
  initVideoEmbeds();
})();
